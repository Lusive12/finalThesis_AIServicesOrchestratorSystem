import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Camera, CameraOff, Download, Loader2, RotateCcw, Sparkles, Upload } from "lucide-react";
import { api, type InferResult } from "@/lib/api";
import { readImageFile, useCamera } from "@/lib/hooks";
import { SERVICE_BY_ID } from "@/lib/services";
import { useKiosk } from "@/lib/store";

const PHOTO_STYLES = [
  { id: "Astronaut", label: "Astronaut", filter: "contrast(1.1) saturate(1.15) hue-rotate(-10deg)" },
  { id: "Nebula", label: "Nebula Sci-Fi", filter: "contrast(1.15) saturate(1.35) hue-rotate(25deg)" },
  { id: "Kartun", label: "Kartun", filter: "saturate(1.45) contrast(1.08)" },
  { id: "Lukisan", label: "Lukisan", filter: "sepia(0.25) contrast(1.12) saturate(1.2)" },
];

export function PhotoboothScreen() {
  const service = SERVICE_BY_ID.ai_photobooth;
  const mockMode = useKiosk((s) => s.mockMode);
  const track = useKiosk((s) => s.track);
  const showToast = useKiosk((s) => s.showToast);

  const camera = useCamera();
  const [image, setImage] = useState<string | null>(null);
  const [style, setStyle] = useState(PHOTO_STYLES[0].id);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InferResult | null>(null);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      const shot = camera.capture();
      if (shot) {
        setImage(shot);
        setResult(null);
        camera.stop();
      }
      setCountdown(null);
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 900);
    return () => window.clearTimeout(timer);
  }, [countdown, camera]);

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

  const generatePortrait = async () => {
    if (!image || loading) return;
    setLoading(true);
    try {
      const res = await track(api.infer("ai_photobooth", { image, style }));
      setResult(res);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const activeFilter = PHOTO_STYLES.find((s) => s.id === style)?.filter ?? "none";
  const displayImage = result?.image_url || image;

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
            Potret identitas dengan gaya pilihan {mockMode ? "· Mode simulasi" : ""}
          </p>
        </div>
        {displayImage && (
          <span className="rounded-full border border-violet/40 bg-violet/18 px-[0.85rem] py-[0.35rem] text-[0.76rem] font-semibold text-violet">
            {result ? (result.mock ? "SIMULASI" : "HASIL AI") : "PRATINJAU"}
          </span>
        )}
      </div>

      {/* Portrait frame */}
      <div className="orbit-ring relative flex aspect-[3/4] max-h-[34rem] w-full items-center justify-center overflow-hidden rounded-[2rem] bg-void/80">
        {camera.live ? (
          <>
            <video
              ref={camera.videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
              style={{ filter: activeFilter }}
            />
            {countdown !== null && countdown > 0 && (
              <div className="font-display absolute inset-0 flex items-center justify-center bg-void/35 text-[7rem] font-bold text-starlight drop-shadow-[0_0_2rem_rgba(181,140,255,0.8)]">
                {countdown}
              </div>
            )}
          </>
        ) : displayImage ? (
          <img
            src={displayImage}
            alt="Pratinjau photobooth"
            className="h-full w-full object-cover"
            style={{ filter: result?.image_url ? "none" : activeFilter }}
          />
        ) : (
          <div className="flex flex-col items-center gap-[0.8rem] px-[2rem] text-center">
            <Camera className="h-[3.5rem] w-[3.5rem] text-violet/70" strokeWidth={1.5} />
            <p className="text-[0.95rem] text-dust">
              Ambil foto dengan kamera atau unggah potret untuk memulai studio AI.
            </p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="rounded-[1.8rem] border border-starlight/12 bg-orbit/82 p-[1.3rem] backdrop-blur-xl space-y-[1rem]">
        <div className="grid grid-cols-4 gap-[0.5rem]" role="group" aria-label="Pilih gaya potret">
          {PHOTO_STYLES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setStyle(item.id);
                setResult(null);
              }}
              aria-pressed={style === item.id}
              className={`rounded-[1rem] py-[0.65rem] text-[0.8rem] font-semibold transition active:scale-95 ${
                style === item.id
                  ? "bg-violet text-void shadow-[0_0_1.2rem_rgba(181,140,255,0.45)]"
                  : "border border-starlight/12 bg-void/55 text-starlight/85 hover:border-violet/45"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex gap-[0.6rem]">
          <button
            type="button"
            onClick={() => (camera.live ? camera.stop() : void camera.start())}
            className="flex flex-1 items-center justify-center gap-[0.45rem] rounded-[1.1rem] border border-starlight/15 bg-starlight/6 px-[1rem] py-[0.85rem] text-[0.88rem] font-medium text-starlight"
          >
            {camera.live ? <CameraOff className="h-[1rem] w-[1rem]" /> : <Camera className="h-[1rem] w-[1rem]" />}
            {camera.live ? "Tutup kamera" : "Buka kamera"}
          </button>

          {camera.live ? (
            <button
              type="button"
              disabled={countdown !== null}
              onClick={() => setCountdown(3)}
              className="flex flex-1 items-center justify-center gap-[0.45rem] rounded-[1.1rem] bg-violet px-[1rem] py-[0.85rem] text-[0.88rem] font-semibold text-void"
            >
              Foto (3 dtk)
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

        <div className="flex gap-[0.6rem]">
          <button
            type="button"
            disabled={!image || loading}
            onClick={() => void generatePortrait()}
            className="flex flex-1 items-center justify-center gap-[0.55rem] rounded-[1.25rem] bg-violet px-[1.4rem] py-[1rem] text-[0.98rem] font-semibold text-void shadow-[0_0_2rem_rgba(181,140,255,0.35)] transition active:scale-[0.99] disabled:opacity-35"
          >
            {loading ? (
              <>
                <Loader2 className="h-[1.15rem] w-[1.15rem] animate-spin" />
                Membuat potret…
              </>
            ) : (
              <>
                <Sparkles className="h-[1.15rem] w-[1.15rem]" />
                {result ? "Buat variasi baru" : "Buat potret AI"}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              camera.stop();
              setImage(null);
              setResult(null);
            }}
            aria-label="Atur ulang"
            className="flex items-center justify-center rounded-[1.25rem] border border-starlight/15 bg-starlight/5 px-[1.1rem] text-starlight/85 hover:text-starlight"
          >
            <RotateCcw className="h-[1.1rem] w-[1.1rem]" />
          </button>
        </div>

        {result && (
          <div className="flex items-center justify-between gap-[1rem] rounded-[1.2rem] border border-violet/30 bg-void/70 p-[1rem]">
            <div className="space-y-[0.35rem] text-[0.85rem]">
              {result.mock && <div className="text-[0.74rem] font-semibold text-solar">MODE SIMULASI</div>}
              <p className="text-starlight/90">{result.message || "Potret siap diunduh."}</p>
              {displayImage && (
                <a
                  href={displayImage}
                  download={`smartkiosk-photobooth-${style.toLowerCase()}.jpg`}
                  className="inline-flex items-center gap-[0.4rem] rounded-full border border-violet/40 bg-violet/15 px-[0.9rem] py-[0.4rem] text-[0.8rem] font-medium text-violet"
                >
                  <Download className="h-[0.85rem] w-[0.85rem]" />
                  Unduh foto
                </a>
              )}
            </div>
            {result.qr_code_url && (
              <img
                src={result.qr_code_url}
                alt="QR code hasil photobooth"
                className="h-[5.2rem] w-[5.2rem] rounded-[0.7rem] bg-white p-[0.3rem]"
              />
            )}
          </div>
        )}
      </div>
    </motion.section>
  );
}
