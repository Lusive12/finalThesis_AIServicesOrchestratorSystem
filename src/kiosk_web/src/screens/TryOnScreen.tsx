import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Camera, CameraOff, Loader2, Mic, ScanFace, Upload } from "lucide-react";
import { api, type InferResult } from "@/lib/api";
import { readImageFile, useCamera } from "@/lib/hooks";
import { SERVICE_BY_ID } from "@/lib/services";
import { listenOnce } from "@/lib/speech";
import { useKiosk } from "@/lib/store";

const SWATCHES = [
  { name: "Lagoon", hex: "#3FD9C2" },
  { name: "Ion Blue", hex: "#6E9BFF" },
  { name: "Quartz", hex: "#FF7AA8" },
  { name: "Nebula", hex: "#B58CFF" },
  { name: "Solar", hex: "#FFB547" },
];

export function TryOnScreen() {
  const service = SERVICE_BY_ID.virtual_tryon;
  const mockMode = useKiosk((s) => s.mockMode);
  const handoff = useKiosk((s) => s.handoff);
  const setHandoff = useKiosk((s) => s.setHandoff);
  const track = useKiosk((s) => s.track);
  const showToast = useKiosk((s) => s.showToast);

  const camera = useCamera();
  const [image, setImage] = useState<string | null>(handoff?.image ?? null);
  const [outfit, setOutfit] = useState<string>(handoff?.outfit ?? "Jaket Orbit");
  const [color, setColor] = useState(SWATCHES[0].hex);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InferResult | null>(null);

  useEffect(() => {
    if (handoff) {
      if (handoff.image) setImage(handoff.image);
      if (handoff.outfit) setOutfit(handoff.outfit);
      setHandoff(null);
    }
  }, [handoff, setHandoff]);

  const onFile = async (file: File | undefined) => {
    try {
      const dataUrl = await readImageFile(file);
      camera.stop();
      setImage(dataUrl);
      setResult(null);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleVoiceNext = () => {
    listenOnce("id-ID", {
      onText: (transcript) => {
        if (transcript.toLowerCase().includes("berikutnya") || transcript.toLowerCase().includes("next")) {
          const idx = SWATCHES.findIndex((s) => s.hex === color);
          const next = SWATCHES[(idx + 1) % SWATCHES.length];
          setColor(next.hex);
          showToast(`Warna diganti ke ${next.name}.`);
        } else {
          showToast("Ucapkan “berikutnya” untuk mengganti warna busana.");
        }
      },
      onError: (msg) => showToast(msg),
      onEnd: () => undefined,
    });
  };

  const submitTryOn = async () => {
    if (!image || loading) {
      if (!image) showToast("Ambil atau unggah foto terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await track(api.infer("virtual_tryon", { image, color, outfit }));
      setResult(res);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      style={{ ["--hue" as string]: service.hue }}
      className="relative z-20 flex flex-1 flex-col gap-[1rem] overflow-y-auto px-[1.8rem] pt-[0.4rem] pb-[0.8rem] scrollbar-none"
    >
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[1.85rem] leading-tight font-semibold text-starlight">
            {service.title}
          </h1>
          <p className="mt-[0.25rem] text-[0.88rem] text-dust">
            Busana: <span className="text-starlight">{outfit}</span> {mockMode ? "· Mode simulasi" : ""}
          </p>
        </div>
        <span className="rounded-full border border-lagoon/35 bg-lagoon/15 px-[0.85rem] py-[0.35rem] text-[0.78rem] font-semibold text-lagoon">
          {camera.live ? "LIVE" : "PRATINJAU"}
        </span>
      </div>

      {/* Mirror stage */}
      <div className="orbit-ring relative flex aspect-[3/4] max-h-[34rem] w-full items-center justify-center overflow-hidden rounded-[2rem] bg-void/80">
        {camera.live ? (
          <>
            <video ref={camera.videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
            <div
              aria-hidden="true"
              className="animate-scan pointer-events-none absolute inset-x-0 h-[35%] opacity-35"
              style={{ background: `linear-gradient(to bottom, transparent, ${color}, transparent)` }}
            />
          </>
        ) : image ? (
          <img src={image} alt="Foto sumber untuk try-on" className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-[0.8rem] px-[2rem] text-center">
            <ScanFace className="h-[3.5rem] w-[3.5rem] text-lagoon/70" strokeWidth={1.5} />
            <p className="text-[0.95rem] text-dust">
              Nyalakan kamera atau unggah foto tubuh bagian atas untuk mencoba busana secara virtual.
            </p>
          </div>
        )}

        {/* Color tint overlay edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2rem]"
          style={{ boxShadow: `inset 0 0 0 2px color-mix(in oklab, ${color} 55%, transparent)` }}
        />
      </div>

      {/* Controls */}
      <div className="rounded-[1.8rem] border border-starlight/12 bg-orbit/82 p-[1.3rem] backdrop-blur-xl space-y-[1rem]">
        <div className="flex items-center justify-between gap-[1rem]">
          <div className="flex items-center gap-[0.65rem]" role="group" aria-label="Pilih warna busana">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.name}
                aria-pressed={color === swatch.hex}
                onClick={() => setColor(swatch.hex)}
                className={`h-[2.4rem] w-[2.4rem] rounded-full transition active:scale-90 ${
                  color === swatch.hex ? "ring-2 ring-starlight ring-offset-2 ring-offset-orbit" : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleVoiceNext}
            className="flex items-center gap-[0.4rem] rounded-full border border-starlight/15 bg-void/50 px-[0.9rem] py-[0.5rem] text-[0.8rem] font-medium text-starlight/90 hover:border-lagoon/50"
          >
            <Mic className="h-[0.9rem] w-[0.9rem] text-lagoon" />
            “Berikutnya”
          </button>
        </div>

        <div className="flex flex-wrap gap-[0.6rem]">
          <button
            type="button"
            onClick={() => (camera.live ? camera.stop() : void camera.start())}
            className="flex flex-1 items-center justify-center gap-[0.45rem] rounded-[1.1rem] border border-starlight/15 bg-starlight/6 px-[1rem] py-[0.85rem] text-[0.88rem] font-medium text-starlight"
          >
            {camera.live ? <CameraOff className="h-[1rem] w-[1rem]" /> : <Camera className="h-[1rem] w-[1rem]" />}
            {camera.live ? "Matikan kamera" : "Nyalakan kamera"}
          </button>

          {camera.live ? (
            <button
              type="button"
              onClick={() => {
                const shot = camera.capture();
                if (shot) {
                  setImage(shot);
                  setResult(null);
                  camera.stop();
                }
              }}
              className="flex flex-1 items-center justify-center gap-[0.45rem] rounded-[1.1rem] bg-lagoon px-[1rem] py-[0.85rem] text-[0.88rem] font-semibold text-void"
            >
              Ambil foto
            </button>
          ) : (
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[1.1rem] border border-starlight/15 bg-starlight/6 px-[1rem] py-[0.85rem] text-[0.88rem] font-medium text-starlight">
              <Upload className="h-[1rem] w-[1rem]" />
              Unggah foto
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
          )}
        </div>

        {camera.error && <p className="text-[0.8rem] text-quartz">{camera.error}</p>}

        <button
          type="button"
          disabled={!image || loading}
          onClick={() => void submitTryOn()}
          className="flex w-full items-center justify-center gap-[0.55rem] rounded-[1.25rem] bg-lagoon px-[1.4rem] py-[1rem] text-[0.98rem] font-semibold text-void shadow-[0_0_2rem_rgba(63,217,194,0.3)] transition active:scale-[0.99] disabled:opacity-35"
        >
          {loading ? (
            <>
              <Loader2 className="h-[1.15rem] w-[1.15rem] animate-spin" />
              Memproses pratinjau try-on…
            </>
          ) : (
            "Proses pratinjau try-on"
          )}
        </button>

        {result && (
          <div className="rounded-[1.2rem] border border-lagoon/25 bg-void/70 p-[1rem] text-[0.88rem]">
            {result.mock && <div className="mb-[0.4rem] text-[0.76rem] font-semibold text-solar">HASIL SIMULASI</div>}
            {result.video_url ? (
              <video src={result.video_url} autoPlay muted loop controls className="w-full rounded-[0.9rem]" />
            ) : result.image_url ? (
              <img src={result.image_url} alt="Hasil try-on" className="w-full rounded-[0.9rem]" />
            ) : (
              <p className="text-starlight/90">{result.message || "Permintaan try-on berhasil diterima."}</p>
            )}
          </div>
        )}
      </div>
    </motion.section>
  );
}
