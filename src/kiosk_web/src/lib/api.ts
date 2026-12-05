/**
 * Typed client for the orchestrator gateway (src/orchestrator/gateway.py).
 * All paths are same-origin: Vite proxies them in dev, FastAPI serves them in prod.
 */
import type { ServiceId, ServiceState } from "./services";

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

async function request<T>(path: string, { timeoutMs = 12_000, ...init }: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const detail = typeof data.detail === "string" ? data.detail : `Permintaan gagal (${response.status})`;
      throw new ApiError(detail, response.status);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error).name === "AbortError") {
      throw new ApiError("Layanan terlalu lama merespons.");
    }
    throw new ApiError("Orkestrator tidak dapat dihubungi.");
  } finally {
    window.clearTimeout(timer);
  }
}

export interface KioskServiceStatus {
  id: ServiceId;
  state: ServiceState;
  mock_mode?: boolean;
  name?: string;
  available?: boolean;
  error?: string;
}

export interface KioskServicesResponse {
  services: KioskServiceStatus[];
  mock_mode: boolean;
}

export interface RegistryService {
  id: string;
  name: string;
  owner: string;
  estimated_vram_mb: number;
  load_time_estimate_ms: number;
  exclusive_gpu: boolean;
  can_resident: boolean;
  models: Record<string, unknown>;
  state: ServiceState;
}

export interface KioskConfig {
  idle_timeout_ms: number;
  ready_timeout_ms: number;
}

/** Inference responses vary per adapter; the UI reads known fields defensively. */
export interface InferResult {
  mock?: boolean;
  message?: string;
  response?: string;
  result?: string;
  image_url?: string;
  video_url?: string;
  qr_code_url?: string;
  outfits?: unknown[];
  recommendations?: unknown[];
  [key: string]: unknown;
}

const json = (body: unknown) => JSON.stringify(body);
const enc = encodeURIComponent;

export const api = {
  config: () => request<KioskConfig>("/api/kiosk-config"),
  kioskServices: () => request<KioskServicesResponse>("/api/services"),
  registry: () => request<{ services: RegistryService[] }>("/services"),
  status: (id: ServiceId) => request<KioskServiceStatus>(`/api/services/${enc(id)}/status`),
  start: (id: ServiceId) => request<KioskServiceStatus>(`/api/services/${enc(id)}/start`, { method: "POST", body: "{}" }),
  stop: (id: ServiceId) =>
    request<KioskServiceStatus>(`/api/services/${enc(id)}/stop`, { method: "POST", body: "{}", timeoutMs: 25_000 }),
  infer: (id: ServiceId, payload: Record<string, unknown>) =>
    request<InferResult>(`/api/services/${enc(id)}/infer`, { method: "POST", body: json(payload), timeoutMs: 90_000 }),
};
