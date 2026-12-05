import { Activity, Orbit, Wifi, WifiOff } from "lucide-react";
import { useClock } from "@/lib/hooks";
import { useKiosk } from "@/lib/store";
import { SERVICE_BY_ID } from "@/lib/services";

export function TopBar() {
  const clock = useClock();
  const screen = useKiosk((s) => s.screen);
  const active = useKiosk((s) => s.active);
  const connection = useKiosk((s) => s.connection);
  const telemetry = useKiosk((s) => s.telemetry);
  const opsOpen = useKiosk((s) => s.opsOpen);
  const goHub = useKiosk((s) => s.goHub);
  const setOpsOpen = useKiosk((s) => s.setOpsOpen);

  const activeInfo = active ? SERVICE_BY_ID[active] : null;
  const connLabel =
    connection === "online"
      ? "Terhubung"
      : connection === "mock"
        ? "Simulasi"
        : connection === "checking"
          ? "Memeriksa"
          : "Offline";

  const connDot =
    connection === "online"
      ? "bg-lagoon"
      : connection === "mock"
        ? "bg-solar"
        : connection === "checking"
          ? "bg-dust"
          : "bg-quartz";

  return (
    <header className="relative z-30 flex items-center justify-between px-[1.6rem] pt-[1.4rem] pb-[0.9rem]">
      <button
        type="button"
        onClick={() => {
          if (screen !== "standby") goHub();
        }}
        className="flex items-center gap-[0.75rem] rounded-full border border-starlight/12 bg-orbit/70 px-[1.1rem] py-[0.55rem] backdrop-blur-md transition hover:border-solar/40 active:scale-[0.98]"
      >
        <span
          className="flex h-[1.5rem] w-[1.5rem] items-center justify-center rounded-full"
          style={{
            background: activeInfo
              ? `radial-gradient(circle, ${activeInfo.hue}, ${activeInfo.hueDeep})`
              : "radial-gradient(circle, #ffe3a8, #ffb547 55%, #b85814)",
          }}
        >
          <Orbit className="h-[0.95rem] w-[0.95rem] text-void" strokeWidth={2.4} />
        </span>
        <span className="font-display text-[0.95rem] font-semibold tracking-tight text-starlight">
          Stasiun Orbit
        </span>
      </button>

      <div className="flex items-center gap-[0.65rem]">
        {telemetry && telemetry.vramTotalMb > 0 && (
          <div className="hidden items-center gap-[0.4rem] rounded-full border border-starlight/10 bg-orbit/70 px-[0.9rem] py-[0.45rem] text-[0.8rem] text-dust backdrop-blur-md sm:flex">
            <span className="tabular font-medium text-starlight">
              {(telemetry.vramUsedMb / 1024).toFixed(1)}
            </span>
            <span>/ {(telemetry.vramTotalMb / 1024).toFixed(0)} GB</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpsOpen(!opsOpen)}
          aria-label="Panel diagnostik orkestrator"
          className="flex items-center gap-[0.5rem] rounded-full border border-starlight/12 bg-orbit/70 px-[0.95rem] py-[0.5rem] text-[0.82rem] font-medium text-starlight/90 backdrop-blur-md transition hover:border-starlight/30 active:scale-[0.97]"
        >
          <span className={`h-[0.55rem] w-[0.55rem] rounded-full ${connDot}`} />
          <span>{connLabel}</span>
          {connection === "offline" ? (
            <WifiOff className="h-[0.95rem] w-[0.95rem] text-quartz" />
          ) : opsOpen ? (
            <Activity className="h-[0.95rem] w-[0.95rem] text-solar" />
          ) : (
            <Wifi className="h-[0.95rem] w-[0.95rem] text-dust" />
          )}
        </button>

        <time className="tabular rounded-full border border-starlight/10 bg-orbit/60 px-[0.85rem] py-[0.5rem] text-[0.85rem] font-medium text-starlight/85 backdrop-blur-md">
          {clock}
        </time>
      </div>
    </header>
  );
}
