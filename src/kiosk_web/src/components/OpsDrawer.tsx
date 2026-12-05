import { AnimatePresence, motion } from "motion/react";
import { Cpu, RefreshCw, Square, X } from "lucide-react";
import { api } from "@/lib/api";
import { SERVICE_BY_ID, STATE_LABEL } from "@/lib/services";
import { useKiosk } from "@/lib/store";

export function OpsDrawer() {
  const open = useKiosk((s) => s.opsOpen);
  const setOpsOpen = useKiosk((s) => s.setOpsOpen);
  const connection = useKiosk((s) => s.connection);
  const mockMode = useKiosk((s) => s.mockMode);
  const registry = useKiosk((s) => s.registry);
  const states = useKiosk((s) => s.states);
  const telemetry = useKiosk((s) => s.telemetry);
  const dockHistory = useKiosk((s) => s.dockHistory);
  const active = useKiosk((s) => s.active);
  const refreshStates = useKiosk((s) => s.refreshStates);
  const showToast = useKiosk((s) => s.showToast);

  const registryList = Object.values(registry);

  const handleStopActive = async () => {
    if (!active) return;
    try {
      await api.stop(active);
      showToast(`Layanan ${SERVICE_BY_ID[active].short} dihentikan.`);
      await refreshStates();
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 flex flex-col justify-end bg-void/75 backdrop-blur-sm"
          onClick={() => setOpsOpen(false)}
        >
          <motion.aside
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78%] overflow-y-auto rounded-t-[2.2rem] border-t border-starlight/15 bg-orbit px-[2rem] pt-[1.6rem] pb-[2.4rem] scrollbar-none"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-[0.75rem]">
                <Cpu className="h-[1.4rem] w-[1.4rem] text-solar" />
                <div>
                  <h2 className="font-display text-[1.25rem] font-semibold text-starlight">
                    Diagnostik Orkestrator
                  </h2>
                  <p className="text-[0.82rem] text-dust">
                    Status gateway: {connection} {mockMode ? "(mode simulasi)" : "(adapter real)"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-[0.6rem]">
                <button
                  type="button"
                  onClick={() => void refreshStates()}
                  className="flex h-[2.6rem] w-[2.6rem] items-center justify-center rounded-full border border-starlight/15 bg-starlight/5 text-starlight"
                  aria-label="Segarkan status"
                >
                  <RefreshCw className="h-[1.05rem] w-[1.05rem]" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpsOpen(false)}
                  className="flex h-[2.6rem] w-[2.6rem] items-center justify-center rounded-full border border-starlight/15 bg-starlight/5 text-starlight"
                  aria-label="Tutup panel"
                >
                  <X className="h-[1.1rem] w-[1.1rem]" />
                </button>
              </div>
            </div>

            {/* GPU Telemetry */}
            <div className="mt-[1.4rem] rounded-[1.4rem] border border-starlight/10 bg-void/55 p-[1.2rem]">
              <div className="flex items-center justify-between text-[0.85rem]">
                <span className="text-dust">Telemetri VRAM WebSocket</span>
                {telemetry ? (
                  <span className="tabular font-semibold text-starlight">
                    {telemetry.vramUsedMb.toFixed(0)} / {telemetry.vramTotalMb.toFixed(0)} MB
                  </span>
                ) : (
                  <span className="text-dust">Menunggu stream /ws/events</span>
                )}
              </div>
              {telemetry && telemetry.vramTotalMb > 0 && (
                <div className="mt-[0.7rem] h-[0.55rem] overflow-hidden rounded-full bg-starlight/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-lagoon via-solar to-quartz transition-all"
                    style={{ width: `${Math.min(100, (telemetry.vramUsedMb / telemetry.vramTotalMb) * 100)}%` }}
                  />
                </div>
              )}
              {active && (
                <div className="mt-[0.9rem] flex items-center justify-between border-t border-starlight/10 pt-[0.85rem]">
                  <span className="text-[0.85rem] text-starlight">
                    Aktif: <strong>{SERVICE_BY_ID[active].title}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleStopActive()}
                    className="flex items-center gap-[0.4rem] rounded-full border border-quartz/35 bg-quartz/15 px-[0.95rem] py-[0.4rem] text-[0.8rem] font-medium text-quartz"
                  >
                    <Square className="h-[0.8rem] w-[0.8rem]" />
                    Unload GPU
                  </button>
                </div>
              )}
            </div>

            {/* Service Registry */}
            <div className="mt-[1.4rem]">
              <h3 className="text-[0.9rem] font-semibold text-starlight">Registry Layanan ({registryList.length})</h3>
              <div className="mt-[0.7rem] space-y-[0.55rem]">
                {registryList.map((svc) => {
                  const liveState = (svc.id in states ? states[svc.id as keyof typeof states] : svc.state) ?? svc.state;
                  return (
                    <div
                      key={svc.id}
                      className="flex items-center justify-between rounded-[1.1rem] border border-starlight/8 bg-void/45 px-[1.1rem] py-[0.75rem] text-[0.84rem]"
                    >
                      <div>
                        <div className="font-medium text-starlight">{svc.name}</div>
                        <div className="text-[0.76rem] text-dust">
                          {svc.id} · ~{svc.estimated_vram_mb} MB · {svc.exclusive_gpu ? "Eksklusif" : "Shared"}
                        </div>
                      </div>
                      <span className="rounded-full bg-starlight/8 px-[0.7rem] py-[0.25rem] text-[0.76rem] font-medium text-starlight/90">
                        {STATE_LABEL[liveState] ?? liveState}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Transition History */}
            <div className="mt-[1.4rem]">
              <h3 className="text-[0.9rem] font-semibold text-starlight">Riwayat Transisi Mode</h3>
              {dockHistory.length === 0 ? (
                <p className="mt-[0.5rem] text-[0.84rem] text-dust">Belum ada perpindahan layanan pada sesi ini.</p>
              ) : (
                <div className="mt-[0.7rem] space-y-[0.5rem]">
                  {dockHistory.map((item) => (
                    <div
                      key={item.at}
                      className="flex items-center justify-between rounded-[1rem] border border-starlight/8 bg-void/45 px-[1rem] py-[0.65rem] text-[0.82rem]"
                    >
                      <span className="text-starlight">
                        {item.from ? SERVICE_BY_ID[item.from].short : "Orbit"} →{" "}
                        <strong>{SERVICE_BY_ID[item.service].short}</strong>
                      </span>
                      <span className="tabular text-dust">
                        {(item.durationMs / 1000).toFixed(2)} dtk {item.warm ? "(warm)" : "(cold)"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
