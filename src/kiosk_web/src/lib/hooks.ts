import { useEffect, useRef, useState, useCallback } from "react";
import { useKiosk } from "./store";

/**
 * Subscribes to the orchestrator WebSocket (/ws/events) with auto-reconnect.
 * Handles TELEMETRY_UPDATE (GPU/VRAM samples) and MODE_CHANGED events.
 */
export function useOrchestratorEvents() {
  useEffect(() => {
    let socket: WebSocket | null = null;
    let retry = 0;
    let closed = false;

    const connect = () => {
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${location.host}/ws/events`);
      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as Record<string, unknown>;
          if (data.event_type === "TELEMETRY_UPDATE" && typeof data.vram_used_mb === "number") {
            useKiosk.getState().setTelemetry({
              vramUsedMb: data.vram_used_mb,
              vramTotalMb: Number(data.vram_total_mb) || 0,
              gpuUtilPct: typeof data.gpu_utilization_pct === "number" ? data.gpu_utilization_pct : null,
              at: Date.now(),
            });
          }
          if (data.event_type === "MODE_CHANGED") void useKiosk.getState().refreshStates();
        } catch {
          /* ignore malformed frames */
        }
      };
      socket.onclose = () => {
        if (closed) return;
        retry = window.setTimeout(connect, 3000);
      };
      socket.onerror = () => socket?.close();
    };

    connect();
    return () => {
      closed = true;
      window.clearTimeout(retry);
      socket?.close();
    };
  }, []);
}

/** Returns to standby after inactivity, but never while a request is in flight. */
export function useIdleTimeout() {
  const last = useRef(Date.now());
  useEffect(() => {
    const bump = () => (last.current = Date.now());
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump);
    const timer = window.setInterval(() => {
      const { screen, inflight, idleTimeoutMs, sleep } = useKiosk.getState();
      if (screen === "standby" || screen === "docking" || inflight > 0) return;
      if (Date.now() - last.current > idleTimeoutMs) {
        last.current = Date.now();
        void sleep(screen === "service" ? "Sesi berakhir karena tidak ada aktivitas." : undefined);
      }
    }, 4000);
    return () => {
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.clearInterval(timer);
    };
  }, []);
}

export function useClock() {
  const format = () =>
    new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const [time, setTime] = useState(format);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(format()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  return time;
}

/** Ticking elapsed milliseconds since `start` (performance.now() based). */
export function useElapsed(start: number, running: boolean) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setElapsed(performance.now() - start);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [start, running]);
  return elapsed;
}

/**
 * Front camera with mirrored capture. Marks the store as camera-live so the
 * 3D scene stops rendering while the AI service needs the GPU.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setCameraLive = useKiosk((s) => s.setCameraLive);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setLive(false);
    setCameraLive(false);
  }, [setCameraLive]);

  const start = useCallback(async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Kamera tidak tersedia di perangkat ini.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setLive(true);
      setCameraLive(true);
      return true;
    } catch (err) {
      const message = (err as Error).name === "NotAllowedError" ? "Izin kamera ditolak." : (err as Error).message;
      setError(message || "Kamera tidak dapat dibuka.");
      return false;
    }
  }, [setCameraLive]);

  useEffect(() => {
    if (live && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [live]);

  useEffect(() => stop, [stop]);

  const capture = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.88);
  }, []);

  return { videoRef, live, error, start, stop, capture };
}

export function readImageFile(file: File | undefined): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("Tidak ada berkas."));
    if (!file.type.startsWith("image/")) return reject(new Error("Pilih berkas gambar."));
    if (file.size > 8 * 1024 * 1024) return reject(new Error("Ukuran foto maksimal 8 MB."));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
    reader.readAsDataURL(file);
  });
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `?lite` disables WebGL; it is also disabled automatically when unavailable. */
export function shouldUseLiteMode() {
  if (new URLSearchParams(location.search).has("lite")) return true;
  try {
    const canvas = document.createElement("canvas");
    return !(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return true;
  }
}
