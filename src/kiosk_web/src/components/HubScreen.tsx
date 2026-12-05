import { motion } from "motion/react";
import { ArrowUpRight, Moon, MessageSquare, Shirt, ScanFace, Camera } from "lucide-react";
import { SERVICES, STATE_LABEL, type ServiceId } from "@/lib/services";
import { useKiosk } from "@/lib/store";

const ICONS: Record<ServiceId, typeof MessageSquare> = {
  speech_llm: MessageSquare,
  fashion_recommender: Shirt,
  virtual_tryon: ScanFace,
  ai_photobooth: Camera,
};

export function HubScreen() {
  const states = useKiosk((s) => s.states);
  const registry = useKiosk((s) => s.registry);
  const dock = useKiosk((s) => s.dock);
  const sleep = useKiosk((s) => s.sleep);

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35 }}
      className="relative z-20 flex flex-1 flex-col justify-between px-[2rem] pt-[0.6rem] pb-[2.2rem]"
    >
      {/* Upper zone stays transparent so users can see & tap the 3D orbiting planets */}
      <div className="pointer-events-none flex items-start justify-between">
        <div className="max-w-[30rem]">
          <h1 className="font-display text-[2.2rem] leading-[1.12] font-semibold tracking-tight text-starlight">
            Pilih layanan
          </h1>
          <p className="mt-[0.45rem] text-[0.98rem] text-dust">
            Sentuh planet di orbit atau pilih kartu di bawah.
          </p>
        </div>
      </div>

      {/* Bottom service deck */}
      <div className="space-y-[1.2rem]">
        <div className="grid grid-cols-2 gap-[1.1rem]">
          {SERVICES.map((service) => {
            const Icon = ICONS[service.id];
            const state = states[service.id];
            const meta = registry[service.id];
            const ready = state === "READY" || state === "BUSY";

            return (
              <button
                key={service.id}
                type="button"
                onClick={() => void dock(service.id)}
                style={{ ["--hue" as string]: service.hue }}
                className="orbit-ring group relative flex min-h-[15.5rem] flex-col justify-between overflow-hidden rounded-[1.8rem] bg-orbit/78 p-[1.5rem] text-left backdrop-blur-xl transition duration-200 hover:bg-orbit-2/85 active:scale-[0.98]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-[3rem] -right-[3rem] h-[9rem] w-[9rem] rounded-full opacity-25 blur-2xl transition group-hover:opacity-45"
                  style={{ backgroundColor: service.hue }}
                />

                <div className="flex items-start justify-between gap-[0.6rem]">
                  <span
                    className="flex h-[3.2rem] w-[3.2rem] items-center justify-center rounded-[1rem] border border-starlight/12"
                    style={{ backgroundColor: `color-mix(in oklab, ${service.hue} 18%, #0e1030)`, color: service.hue }}
                  >
                    <Icon className="h-[1.6rem] w-[1.6rem]" strokeWidth={2} />
                  </span>
                  <span
                    className={`rounded-full px-[0.75rem] py-[0.28rem] text-[0.76rem] font-medium ${
                      ready
                        ? "bg-lagoon/20 text-lagoon"
                        : state === "ERROR"
                          ? "bg-quartz/20 text-quartz"
                          : "bg-starlight/8 text-dust"
                    }`}
                  >
                    {STATE_LABEL[state]}
                  </span>
                </div>

                <div className="mt-[1.1rem]">
                  <h2 className="font-display text-[1.22rem] leading-snug font-semibold text-starlight">
                    {service.title}
                  </h2>
                  <p className="mt-[0.4rem] text-[0.88rem] leading-relaxed text-dust">{service.lead}</p>
                </div>

                <div className="mt-[1rem] flex items-center justify-between border-t border-starlight/8 pt-[0.8rem] text-[0.8rem] text-dust">
                  <span className="tabular">
                    {meta ? `~${(meta.estimated_vram_mb / 1024).toFixed(1)} GB VRAM` : service.short}
                  </span>
                  <span className="flex items-center gap-[0.25rem] font-medium" style={{ color: service.hue }}>
                    Buka <ArrowUpRight className="h-[0.95rem] w-[0.95rem]" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-[1.3rem] border border-starlight/10 bg-orbit/65 px-[1.3rem] py-[0.85rem] backdrop-blur-md">
          <p className="text-[0.85rem] text-dust">
            Hanya satu layanan GPU eksklusif aktif pada satu waktu.
          </p>
          <button
            type="button"
            onClick={() => void sleep()}
            className="flex shrink-0 items-center gap-[0.45rem] rounded-full border border-starlight/15 bg-starlight/5 px-[1rem] py-[0.45rem] text-[0.82rem] font-medium text-starlight/90 transition hover:border-solar/40 active:scale-[0.97]"
          >
            <Moon className="h-[0.9rem] w-[0.9rem] text-solar" />
            Siaga
          </button>
        </div>
      </div>
    </motion.section>
  );
}
