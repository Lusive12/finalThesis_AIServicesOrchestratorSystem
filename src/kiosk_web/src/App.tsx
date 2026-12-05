import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SpaceScene } from "@/three/SpaceScene";
import { TopBar } from "@/components/TopBar";
import { StandbyScreen } from "@/components/StandbyScreen";
import { HubScreen } from "@/components/HubScreen";
import { DockingScreen } from "@/components/DockingScreen";
import { BottomNav } from "@/components/BottomNav";
import { OpsDrawer } from "@/components/OpsDrawer";
import { ConversationScreen } from "@/screens/ConversationScreen";
import { FashionScreen } from "@/screens/FashionScreen";
import { TryOnScreen } from "@/screens/TryOnScreen";
import { PhotoboothScreen } from "@/screens/PhotoboothScreen";
import { useIdleTimeout, useOrchestratorEvents } from "@/lib/hooks";
import { useKiosk } from "@/lib/store";

export default function App() {
  const screen = useKiosk((s) => s.screen);
  const active = useKiosk((s) => s.active);
  const toast = useKiosk((s) => s.toast);
  const boot = useKiosk((s) => s.boot);

  useEffect(() => {
    void boot();
  }, [boot]);

  useOrchestratorEvents();
  useIdleTimeout();

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="flex h-full w-full items-center justify-center bg-black"
    >
      <main
        aria-label="Smart Kiosk Stasiun Orbit"
        className="relative flex h-[var(--frame-h)] w-[var(--frame-w)] flex-col overflow-hidden bg-void shadow-[0_0_6rem_rgba(14,16,48,0.85)]"
      >
        <SpaceScene />

        {/* Subtle vertical vignette for text legibility over the 3D scene */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-void/55 via-transparent to-void/75"
        />

        <TopBar />

        <AnimatePresence mode="wait">
          {screen === "standby" && <StandbyScreen key="standby" />}
          {screen === "hub" && <HubScreen key="hub" />}
          {screen === "docking" && <DockingScreen key="docking" />}
          {screen === "service" && active === "speech_llm" && <ConversationScreen key="speech_llm" />}
          {screen === "service" && active === "fashion_recommender" && <FashionScreen key="fashion_recommender" />}
          {screen === "service" && active === "virtual_tryon" && <TryOnScreen key="virtual_tryon" />}
          {screen === "service" && active === "ai_photobooth" && <PhotoboothScreen key="ai_photobooth" />}
        </AnimatePresence>

        {screen === "service" && <BottomNav />}

        <OpsDrawer />

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute right-[1.8rem] bottom-[6.8rem] left-[1.8rem] z-50 mx-auto max-w-[34rem] rounded-full border border-starlight/18 bg-orbit-2/95 px-[1.4rem] py-[0.8rem] text-center text-[0.88rem] font-medium text-starlight shadow-2xl backdrop-blur-xl"
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
