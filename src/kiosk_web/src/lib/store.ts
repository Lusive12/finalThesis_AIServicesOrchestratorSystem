/**
 * Global kiosk state (zustand).
 *
 * Screens follow the kiosk flow:
 *   standby → hub (orbit) → docking (orchestrator loads the service) → service
 * The docking step is driven by real orchestrator state polled from the gateway;
 * the only number the UI measures itself is the client-side docking duration.
 */
import { create } from "zustand";
import { api, type RegistryService } from "./api";
import { SERVICES, type ServiceId, type ServiceState } from "./services";

export type Screen = "standby" | "hub" | "docking" | "service";
export type Connection = "checking" | "online" | "mock" | "offline";
export type DockPhase = "request" | "release" | "loading" | "ready" | "error";

export interface Telemetry {
  vramUsedMb: number;
  vramTotalMb: number;
  gpuUtilPct: number | null;
  at: number;
}

export interface DockRecord {
  service: ServiceId;
  from: ServiceId | null;
  durationMs: number;
  warm: boolean;
  at: number;
}

export interface Handoff {
  outfit: string;
  image: string | null;
}

interface Toast {
  id: number;
  text: string;
}

interface KioskState {
  screen: Screen;
  target: ServiceId | null;
  active: ServiceId | null;
  connection: Connection;
  mockMode: boolean;
  states: Record<ServiceId, ServiceState>;
  registry: Record<string, RegistryService>;
  telemetry: Telemetry | null;
  idleTimeoutMs: number;
  readyTimeoutMs: number;

  dockPhase: DockPhase;
  dockStartedAt: number;
  dockError: string | null;
  releasing: ServiceId[];
  dockHistory: DockRecord[];

  /** Number of in-flight inference requests; idle timeout waits for these. */
  inflight: number;
  /** A camera is live: the 3D scene pauses so the GPU stays with the AI service. */
  cameraLive: boolean;
  /** Conversation avatar activity, drives the planet's pulse. */
  voice: "idle" | "listening" | "thinking" | "speaking";
  handoff: Handoff | null;
  toast: Toast | null;
  opsOpen: boolean;

  boot: () => Promise<void>;
  refreshStates: () => Promise<void>;
  wake: () => void;
  goHub: () => void;
  dock: (id: ServiceId) => Promise<void>;
  cancelDock: () => Promise<void>;
  sleep: (reason?: string) => Promise<void>;
  track: <T>(promise: Promise<T>) => Promise<T>;
  showToast: (text: string) => void;
  setTelemetry: (t: Telemetry) => void;
  setCameraLive: (live: boolean) => void;
  setVoice: (voice: KioskState["voice"]) => void;
  setHandoff: (handoff: Handoff | null) => void;
  setOpsOpen: (open: boolean) => void;
}

const initialStates = Object.fromEntries(SERVICES.map((s) => [s.id, "STOPPED"])) as Record<ServiceId, ServiceState>;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
/** The docking flight needs a moment on screen even when the service is already warm. */
const MIN_FLIGHT_MS = 1700;

let dockToken = 0;
let toastTimer = 0;

export const useKiosk = create<KioskState>((set, get) => ({
  screen: "standby",
  target: null,
  active: null,
  connection: "checking",
  mockMode: false,
  states: initialStates,
  registry: {},
  telemetry: null,
  idleTimeoutMs: 180_000,
  readyTimeoutMs: 90_000,

  dockPhase: "request",
  dockStartedAt: 0,
  dockError: null,
  releasing: [],
  dockHistory: [],

  inflight: 0,
  cameraLive: false,
  voice: "idle",
  handoff: null,
  toast: null,
  opsOpen: false,

  async boot() {
    const [config, registry] = await Promise.allSettled([api.config(), api.registry()]);
    if (config.status === "fulfilled") {
      set({ idleTimeoutMs: config.value.idle_timeout_ms, readyTimeoutMs: config.value.ready_timeout_ms });
    }
    if (registry.status === "fulfilled") {
      set({ registry: Object.fromEntries(registry.value.services.map((s) => [s.id, s])) });
    }
    await get().refreshStates();
  },

  async refreshStates() {
    try {
      const data = await api.kioskServices();
      const states = { ...get().states };
      for (const service of data.services) {
        if (service.id in states) states[service.id] = service.state;
      }
      set({ states, mockMode: data.mock_mode, connection: data.mock_mode ? "mock" : "online" });
    } catch {
      set({ connection: "offline" });
    }
  },

  wake() {
    if (get().screen === "standby") set({ screen: "hub" });
    void get().refreshStates();
  },

  goHub() {
    dockToken++;
    set({ screen: "hub", target: null, dockError: null, cameraLive: false, voice: "idle" });
    void get().refreshStates();
  },

  async dock(id) {
    const token = ++dockToken;
    const from = get().active;
    const startedAt = performance.now();
    const before = { ...get().states };
    set({ screen: "docking", target: id, dockPhase: "request", dockStartedAt: startedAt, dockError: null, releasing: [] });

    try {
      let status = await api.status(id);
      const warm = status.state === "READY";
      if (!warm) {
        await api.start(id);
        const deadline = performance.now() + get().readyTimeoutMs;
        for (;;) {
          await wait(450);
          if (token !== dockToken) return;
          const data = await api.kioskServices();
          const states = { ...get().states };
          for (const service of data.services) if (service.id in states) states[service.id] = service.state;
          const releasing = SERVICES.filter(
            (s) => s.id !== id && (states[s.id] === "STOPPING" || (["READY", "BUSY"].includes(before[s.id]) && states[s.id] === "STOPPED")),
          ).map((s) => s.id);
          status = data.services.find((s) => s.id === id) ?? status;
          const stillReleasing = SERVICES.some((s) => s.id !== id && states[s.id] === "STOPPING");
          set({
            states,
            mockMode: data.mock_mode,
            connection: data.mock_mode ? "mock" : "online",
            releasing: Array.from(new Set([...get().releasing, ...releasing])),
            dockPhase: status.state === "READY" ? "ready" : stillReleasing ? "release" : "loading",
          });
          if (status.state === "ERROR") throw new Error("Layanan gagal disiapkan oleh orkestrator.");
          if (status.state === "READY") break;
          if (performance.now() > deadline) throw new Error("Layanan belum siap dalam batas waktu.");
        }
      }
      const durationMs = performance.now() - startedAt;
      if (token !== dockToken) return;
      set((s) => ({
        dockPhase: "ready",
        dockHistory: [{ service: id, from, durationMs, warm, at: Date.now() }, ...s.dockHistory].slice(0, 12),
      }));
      const remaining = MIN_FLIGHT_MS - (performance.now() - startedAt);
      await wait(Math.max(remaining, 550));
      if (token !== dockToken) return;
      set({ screen: "service", active: id });
    } catch (error) {
      if (token !== dockToken) return;
      set({ dockPhase: "error", dockError: (error as Error).message });
      void get().refreshStates();
    }
  },

  async cancelDock() {
    const target = get().target;
    dockToken++;
    set({ screen: "hub", target: null, dockError: null });
    if (target) {
      try {
        await api.stop(target);
      } catch {
        /* the orchestrator reports the state on the next refresh */
      }
    }
    void get().refreshStates();
  },

  async sleep(reason) {
    const active = get().active;
    dockToken++;
    set({ screen: "standby", target: null, active: null, cameraLive: false, voice: "idle", handoff: null, opsOpen: false });
    if (reason) get().showToast(reason);
    // Standby mode has no active services (configs/modes.yaml) — release the GPU.
    if (active) {
      try {
        await api.stop(active);
      } catch {
        /* ignore */
      }
    }
    void get().refreshStates();
  },

  async track(promise) {
    set((s) => ({ inflight: s.inflight + 1 }));
    try {
      return await promise;
    } finally {
      set((s) => ({ inflight: Math.max(0, s.inflight - 1) }));
    }
  },

  showToast(text) {
    window.clearTimeout(toastTimer);
    set({ toast: { id: Date.now(), text } });
    toastTimer = window.setTimeout(() => set({ toast: null }), 3400);
  },

  setTelemetry: (telemetry) => set({ telemetry }),
  setCameraLive: (cameraLive) => set({ cameraLive }),
  setVoice: (voice) => set({ voice }),
  setHandoff: (handoff) => set({ handoff }),
  setOpsOpen: (opsOpen) => set({ opsOpen }),
}));
