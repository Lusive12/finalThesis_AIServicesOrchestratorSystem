import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { SERVICES } from "@/lib/services";
import { useKiosk } from "@/lib/store";

export function StandbyScreen() {
  const wake = useKiosk((s) => s.wake);
  const mockMode = useKiosk((s) => s.mockMode);

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      onClick={wake}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          wake();
        }
      }}
      className="relative z-20 flex flex-1 cursor-pointer flex-col justify-between px-[2.4rem] pt-[1.2rem] pb-[3.2rem]"
    >
      <div className="max-w-[36rem]">
        <p className="text-[1rem] font-medium text-dust">Kiosk AI Interaktif · Teknik Komputer ITS</p>
        <h1 className="font-display mt-[0.85rem] text-[3.1rem] leading-[1.08] font-semibold tracking-tight text-starlight">
          Empat layanan AI dalam satu orbit.
        </h1>
      </div>

      <div className="space-y-[1.8rem]">
        <div className="grid grid-cols-2 gap-[0.85rem]">
          {SERVICES.map((service) => (
            <div
              key={service.id}
              className="flex items-center gap-[0.75rem] rounded-[1.2rem] border border-starlight/10 bg-orbit/55 px-[1.1rem] py-[0.85rem] backdrop-blur-md"
            >
              <span
                className="h-[0.75rem] w-[0.75rem] shrink-0 rounded-full"
                style={{ backgroundColor: service.hue, boxShadow: `0 0 1rem ${service.hue}` }}
              />
              <span className="text-[0.95rem] font-medium text-starlight/90">{service.short}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-[1.2rem] rounded-[1.8rem] border border-solar/35 bg-gradient-to-r from-solar/20 via-orbit/80 to-orbit/80 px-[1.8rem] py-[1.4rem] backdrop-blur-xl">
          <div>
            <p className="font-display text-[1.25rem] font-semibold text-starlight">Sentuh layar untuk mulai</p>
            <p className="mt-[0.25rem] text-[0.92rem] text-dust">
              {mockMode
                ? "Mode simulasi aktif — semua alur dapat langsung dicoba."
                : "Pilih planet layanan untuk memuat model AI secara otomatis."}
            </p>
          </div>
          <span className="flex h-[3.6rem] w-[3.6rem] shrink-0 items-center justify-center rounded-full bg-solar text-void shadow-[0_0_2.2rem_rgba(255,181,71,0.5)]">
            <ArrowUpRight className="h-[1.8rem] w-[1.8rem]" strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </motion.section>
  );
}
