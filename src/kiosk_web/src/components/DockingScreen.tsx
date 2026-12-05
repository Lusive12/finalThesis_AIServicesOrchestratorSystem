import { motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, X } from "lucide-react";
import { SERVICE_BY_ID } from "@/lib/services";
import { useKiosk } from "@/lib/store";
import { useElapsed } from "@/lib/hooks";

export function DockingScreen() {
  const target = useKiosk((s) => s.target);
  const dockPhase = useKiosk((s) => s.dockPhase);
  const dockStartedAt = useKiosk((s) => s.dockStartedAt);
  const dockError = useKiosk((s) => s.dockError);
  const releasing = useKiosk((s) => s.releasing);
  const dock = useKiosk((s) => s.dock);
  const cancelDock = useKiosk((s) => s.cancelDock);
  const goHub = useKiosk((s) => s.goHub);

  const running = dockPhase !== "ready" && dockPhase !== "error";
  const elapsed = useElapsed(dockStartedAt, running);

  if (!target) return null;
  const service = SERVICE_BY_ID[target];

  const steps = [
    {
      label: "Menghubungi orkestrator",
      done: dockPhase !== "request",
      active: dockPhase === "request",
    },
    {
      label:
        releasing.length > 0
          ? `Melepas GPU dari ${releasing.map((id) => SERVICE_BY_ID[id].short).join(", ")}`
          : "Memeriksa ruang VRAM GPU",
      done: dockPhase === "loading" || dockPhase === "ready",
      active: dockPhase === "release",
    },
    {
      label: service.loadingLine,
      done: dockPhase === "ready",
      active: dockPhase === "loading",
    },
  ];

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ ["--hue" as string]: service.hue }}
      className="relative z-20 flex flex-1 flex-col justify-between px-[2.2rem] pt-[1.2rem] pb-[2.8rem]"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[0.95rem] font-medium" style={{ color: service.hue }}>
            Menuju orbit layanan
          </p>
          <h1 className="font-display mt-[0.35rem] text-[2.3rem] leading-tight font-semibold text-starlight">
            {service.title}
          </h1>
        </div>
        <div className="tabular rounded-[1.2rem] border border-starlight/12 bg-orbit/75 px-[1.1rem] py-[0.7rem] text-right backdrop-blur-md">
          <div className="text-[0.72rem] text-dust">Waktu muat</div>
          <div className="font-display text-[1.2rem] font-semibold text-starlight">
            {(elapsed / 1000).toFixed(2)} dtk
          </div>
        </div>
      </div>

      {/* Bottom docking telemetry card so the 3D planet fly-in remains visible in the center */}
      <div className="orbit-ring rounded-[2rem] bg-orbit/82 p-[1.8rem] backdrop-blur-xl">
        {dockPhase === "error" ? (
          <div className="space-y-[1.2rem]">
            <div className="flex items-start gap-[0.9rem]">
              <AlertTriangle className="mt-[0.15rem] h-[1.6rem] w-[1.6rem] shrink-0 text-quartz" />
              <div>
                <h2 className="font-display text-[1.2rem] font-semibold text-starlight">
                  Layanan belum dapat disiapkan
                </h2>
                <p className="mt-[0.35rem] text-[0.92rem] text-dust">
                  {dockError || "Terjadi kendala saat orkestrator memuat layanan."}
                </p>
              </div>
            </div>
            <div className="flex gap-[0.9rem]">
              <button
                type="button"
                onClick={() => void dock(target)}
                className="flex flex-1 items-center justify-center gap-[0.55rem] rounded-[1.2rem] bg-solar px-[1.4rem] py-[1rem] text-[0.95rem] font-semibold text-void transition active:scale-[0.98]"
              >
                <RotateCcw className="h-[1.1rem] w-[1.1rem]" />
                Coba lagi
              </button>
              <button
                type="button"
                onClick={goHub}
                className="flex items-center justify-center gap-[0.5rem] rounded-[1.2rem] border border-starlight/15 bg-starlight/5 px-[1.4rem] py-[1rem] text-[0.95rem] font-medium text-starlight transition active:scale-[0.98]"
              >
                Kembali ke orbit
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-[1.4rem]">
            <ol className="space-y-[0.95rem]">
              {steps.map((step, index) => (
                <li key={step.label} className="flex items-center gap-[0.9rem]">
                  <span
                    className={`flex h-[2rem] w-[2rem] shrink-0 items-center justify-center rounded-full text-[0.82rem] font-semibold ${
                      step.done
                        ? "bg-lagoon/20 text-lagoon"
                        : step.active
                          ? "bg-starlight/12 text-starlight"
                          : "bg-starlight/5 text-dust"
                    }`}
                  >
                    {step.done ? (
                      <CheckCircle2 className="h-[1.15rem] w-[1.15rem]" />
                    ) : step.active ? (
                      <Loader2 className="h-[1.15rem] w-[1.15rem] animate-spin" style={{ color: service.hue }} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span
                    className={`text-[0.95rem] ${
                      step.done || step.active ? "font-medium text-starlight" : "text-dust"
                    }`}
                  >
                    {step.label}
                  </span>
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-between border-t border-starlight/10 pt-[1.1rem]">
              <span className="text-[0.85rem] text-dust">
                {dockPhase === "ready" ? "Layanan siap, membuka antarmuka…" : "Menunggu konfirmasi kesiapan…"}
              </span>
              {running && (
                <button
                  type="button"
                  onClick={() => void cancelDock()}
                  className="flex items-center gap-[0.4rem] rounded-full border border-starlight/15 px-[1rem] py-[0.45rem] text-[0.85rem] font-medium text-starlight/85 transition hover:border-quartz/50 hover:text-quartz"
                >
                  <X className="h-[0.95rem] w-[0.95rem]" />
                  Batalkan
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}
