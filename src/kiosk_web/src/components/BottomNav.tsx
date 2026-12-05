import { Orbit, MessageSquare, Shirt, ScanFace, Camera } from "lucide-react";
import { SERVICES, type ServiceId } from "@/lib/services";
import { useKiosk } from "@/lib/store";

const ICONS: Record<ServiceId, typeof MessageSquare> = {
  speech_llm: MessageSquare,
  fashion_recommender: Shirt,
  virtual_tryon: ScanFace,
  ai_photobooth: Camera,
};

export function BottomNav() {
  const active = useKiosk((s) => s.active);
  const goHub = useKiosk((s) => s.goHub);
  const dock = useKiosk((s) => s.dock);

  return (
    <nav
      aria-label="Navigasi layanan"
      className="relative z-30 px-[1.4rem] pt-[0.6rem] pb-[1.5rem]"
    >
      <div className="flex items-center justify-between gap-[0.45rem] rounded-[1.8rem] border border-starlight/12 bg-orbit/85 p-[0.45rem] backdrop-blur-xl">
        <button
          type="button"
          onClick={goHub}
          className="flex flex-1 flex-col items-center justify-center gap-[0.25rem] rounded-[1.35rem] py-[0.7rem] text-[0.76rem] font-medium text-dust transition hover:bg-starlight/8 hover:text-starlight active:scale-[0.96]"
        >
          <Orbit className="h-[1.25rem] w-[1.25rem] text-solar" />
          <span>Orbit</span>
        </button>

        {SERVICES.map((service) => {
          const Icon = ICONS[service.id];
          const isActive = active === service.id;
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => {
                if (!isActive) void dock(service.id);
              }}
              aria-current={isActive ? "page" : undefined}
              style={{ ["--hue" as string]: service.hue }}
              className={`flex flex-1 flex-col items-center justify-center gap-[0.25rem] rounded-[1.35rem] py-[0.7rem] text-[0.76rem] font-medium transition active:scale-[0.96] ${
                isActive ? "bg-starlight/12 text-starlight" : "text-dust hover:bg-starlight/6 hover:text-starlight"
              }`}
            >
              <Icon className="h-[1.25rem] w-[1.25rem]" style={{ color: isActive ? service.hue : undefined }} />
              <span>{service.short}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
