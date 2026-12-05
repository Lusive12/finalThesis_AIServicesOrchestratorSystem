/**
 * Service catalogue shown on the kiosk.
 *
 * IDs match the orchestrator's kiosk facade (`src/orchestrator/kiosk_services.py`)
 * and `configs/services.yaml`. Visual properties (hue, orbit) are UI-only.
 */

export type ServiceId = "speech_llm" | "fashion_recommender" | "virtual_tryon" | "ai_photobooth";

export type ServiceState = "STOPPED" | "STARTING" | "READY" | "BUSY" | "STOPPING" | "ERROR";

export interface ServiceInfo {
  id: ServiceId;
  /** Key in configs/modes.yaml */
  mode: string;
  title: string;
  short: string;
  lead: string;
  /** Planet hue, also used as the accent of the service's screens. */
  hue: string;
  hueDeep: string;
  /** Orbit radius in scene units and angular speed (rad/s). */
  orbit: number;
  speed: number;
  phase: number;
  size: number;
  surface: "bands" | "crystal" | "ocean" | "ringed";
  /** Copy for the docking sequence. */
  loadingLine: string;
}

export const SERVICES: ServiceInfo[] = [
  {
    id: "speech_llm",
    mode: "conversation",
    title: "Asisten percakapan",
    short: "Percakapan",
    lead: "Tanya apa saja dengan suara, asisten menjawab dan membacakannya.",
    hue: "#6E9BFF",
    hueDeep: "#1E2D7A",
    orbit: 1.55,
    speed: 0.32,
    phase: 0.4,
    size: 0.36,
    surface: "bands",
    loadingLine: "Memuat model suara dan bahasa",
  },
  {
    id: "fashion_recommender",
    mode: "fashion_recommendation",
    title: "Rekomendasi busana",
    short: "Busana",
    lead: "Foto diri Anda, pilih acara, dan dapatkan ide padu padan.",
    hue: "#FF7AA8",
    hueDeep: "#6A1D45",
    orbit: 2.15,
    speed: 0.24,
    phase: 2.1,
    size: 0.3,
    surface: "crystal",
    loadingLine: "Memuat model analisis busana",
  },
  {
    id: "virtual_tryon",
    mode: "virtual_tryon",
    title: "Cermin virtual",
    short: "Try-on",
    lead: "Lihat pakaian pilihan langsung di tubuh Anda lewat kamera.",
    hue: "#3FD9C2",
    hueDeep: "#0B4F55",
    orbit: 2.7,
    speed: 0.18,
    phase: 3.9,
    size: 0.34,
    surface: "ocean",
    loadingLine: "Memuat model try-on video",
  },
  {
    id: "ai_photobooth",
    mode: "ai_photobooth",
    title: "Photobooth AI",
    short: "Photobooth",
    lead: "Berfoto, pilih gaya, dan bawa pulang potret versi luar angkasa.",
    hue: "#B58CFF",
    hueDeep: "#3B1F7A",
    orbit: 3.2,
    speed: 0.14,
    phase: 5.4,
    size: 0.3,
    surface: "ringed",
    loadingLine: "Memuat model potret AI",
  },
];

export const SERVICE_BY_ID: Record<ServiceId, ServiceInfo> = Object.fromEntries(
  SERVICES.map((service) => [service.id, service]),
) as Record<ServiceId, ServiceInfo>;

export function isServiceId(value: string): value is ServiceId {
  return value in SERVICE_BY_ID;
}

export const STATE_LABEL: Record<ServiceState, string> = {
  STOPPED: "Tidur",
  STARTING: "Memuat",
  READY: "Siap",
  BUSY: "Memproses",
  STOPPING: "Melepas GPU",
  ERROR: "Kendala",
};
