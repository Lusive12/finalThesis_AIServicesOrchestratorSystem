import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Camera, Loader2, Sparkles, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { readImageFile, useCamera } from "@/lib/hooks";
import { SERVICE_BY_ID } from "@/lib/services";
import { useKiosk } from "@/lib/store";

interface OutfitItem {
  title: string;
  detail: string;
  imageUrl?: string;
}

const OCCASIONS = ["Sehari-hari", "Kampus", "Acara khusus", "Kerja"];
const STYLES = ["Kasual", "Formal", "Streetwear", "Warna hangat"];

function normalizeOutfits(raw: unknown[] | undefined): OutfitItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    if (Array.isArray(item)) {
      return { title: String(item[0] ?? `Pilihan ${idx + 1}`), detail: String(item[1] ?? "") };
    }
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      title: String(obj.title ?? obj.name ?? `Pilihan ${idx + 1}`),
      detail: String(obj.description ?? obj.detail ?? ""),
      imageUrl: typeof obj.image_url === "string" ? obj.image_url : typeof obj.image === "string" ? obj.image : undefined,
    };
  });
}

export function FashionScreen() {
  const service = SERVICE_BY_ID.fashion_recommender;
  const mockMode = useKiosk((s) => s.mockMode);
  const track = useKiosk((s) => s.track);
  const setHandoff = useKiosk((s) => s.setHandoff);
  const dock = useKiosk((s) => s.dock);
  const showToast = useKiosk((s) => s.showToast);

  const camera = useCamera();
  const [image, setImage] = useState<string | null>(null);
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [style, setStyle] = useState(STYLES[0]);
  const [loading, setLoading] = useState(false);
  const [outfits, setOutfits] = useState<OutfitItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [resultMock, setResultMock] = useState(false);

  const onFile = async (file: File | undefined) => {
    try {
      const dataUrl = await readImageFile(file);
      camera.stop();
      setImage(dataUrl);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const requestRecommendations = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await track(api.infer("fashion_recommender", { image, occasion, style }));
      const list = normalizeOutfits(res.outfits ?? res.recommendations);
      setOutfits(list);
      setSelected(null);
      setResultMock(Boolean(res.mock));
      if (list.length === 0) showToast("Layanan belum mengembalikan rekomendasi busana.");
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const sendToTryOn = () => {
    if (selected === null || !outfits[selected]) return;
    camera.stop();
    setHandoff({ outfit: outfits[selected].title, image });
    void dock("virtual_tryon");
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      style={{ ["--hue" as string]: service.hue }}
      className="relative z-20 flex flex-1 flex-col gap-[1.1rem] overflow-y-auto px-[1.8rem] pt-[0.4rem] pb-[0.8rem] scrollbar-none"
    >
      <div>
        <h1 className="font-display text-[1.85rem] leading-tight font-semibold text-starlight">
          {service.title}
        </h1>
        <p className="mt-[0.25rem] text-[0.88rem] text-dust">
          Analisis gaya multimodal {mockMode ? "· Mode simulasi" : ""}
        </p>
      </div>

      {/* Photo & preferences card */}
      <div className="orbit-ring grid grid-cols-[13rem_1fr] gap-[1.2rem] rounded-[1.8rem] bg-orbit/82 p-[1.25rem] backdrop-blur-xl">
        <div className="relative flex aspect-[3/4] flex-col items-center justify-center overflow-hidden rounded-[1.2rem] border border-starlight/12 bg-void/70">
          {camera.live ? (
            <video ref={camera.videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
          ) : image ? (
            <img src={image} alt="Foto untuk analisis gaya" className="h-full w-full object-cover" />
          ) : (
            <div className="px-[0.8rem] text-center text-[0.82rem] text-dust">
              Foto opsional untuk analisis warna kulit & siluet
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-[0.85rem]">
          <div className="space-y-[0.7rem]">
            <div>
              <label htmlFor="occasion" className="block text-[0.78rem] font-medium text-dust">
                Kesempatan
              </label>
              <select
                id="occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="mt-[0.3rem] w-full rounded-[0.9rem] border border-starlight/15 bg-void/75 px-[0.85rem] py-[0.65rem] text-[0.88rem] text-starlight focus:border-quartz focus:outline-none"
              >
                {OCCASIONS.map((item) => (
                  <option key={item} value={item} className="bg-orbit text-starlight">
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[0.78rem] font-medium text-dust">Arah gaya</span>
              <div className="mt-[0.35rem] flex flex-wrap gap-[0.45rem]">
                {STYLES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setStyle(item)}
                    aria-pressed={style === item}
                    className={`rounded-full px-[0.8rem] py-[0.38rem] text-[0.78rem] font-medium transition ${
                      style === item
                        ? "bg-quartz text-void"
                        : "border border-starlight/14 bg-void/50 text-starlight/85 hover:border-quartz/40"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-[0.5rem]">
            <label className="flex cursor-pointer items-center gap-[0.4rem] rounded-full border border-starlight/15 bg-starlight/6 px-[0.9rem] py-[0.5rem] text-[0.8rem] font-medium text-starlight">
              <Upload className="h-[0.9rem] w-[0.9rem]" />
              Unggah
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
            {camera.live ? (
              <button
                type="button"
                onClick={() => {
                  const shot = camera.capture();
                  if (shot) {
                    setImage(shot);
                    camera.stop();
                  }
                }}
                className="flex items-center gap-[0.4rem] rounded-full bg-quartz px-[0.95rem] py-[0.5rem] text-[0.8rem] font-semibold text-void"
              >
                <Camera className="h-[0.9rem] w-[0.9rem]" />
                Ambil foto
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void camera.start()}
                className="flex items-center gap-[0.4rem] rounded-full border border-starlight/15 bg-starlight/6 px-[0.9rem] py-[0.5rem] text-[0.8rem] font-medium text-starlight"
              >
                <Camera className="h-[0.9rem] w-[0.9rem]" />
                Kamera
              </button>
            )}
          </div>
          {camera.error && <p className="text-[0.76rem] text-quartz">{camera.error}</p>}
        </div>
      </div>

      {/* Generate CTA */}
      <button
        type="button"
        disabled={loading}
        onClick={() => void requestRecommendations()}
        className="flex items-center justify-center gap-[0.6rem] rounded-[1.4rem] bg-quartz px-[1.6rem] py-[1.1rem] text-[1rem] font-semibold text-void shadow-[0_0_2rem_rgba(255,122,168,0.35)] transition active:scale-[0.99] disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-[1.2rem] w-[1.2rem] animate-spin" />
            Menganalisis preferensi…
          </>
        ) : (
          <>
            <Sparkles className="h-[1.2rem] w-[1.2rem]" />
            {outfits.length ? "Perbarui rekomendasi" : "Tampilkan rekomendasi busana"}
          </>
        )}
      </button>

      {/* Outfit results */}
      <div className="flex-1 space-y-[0.85rem]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[1.15rem] font-semibold text-starlight">Ide busana</h2>
          {resultMock && <span className="text-[0.78rem] text-solar">Hasil simulasi</span>}
        </div>

        {outfits.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-starlight/15 bg-orbit/50 p-[1.8rem] text-center text-[0.9rem] text-dust">
            Pilih kesempatan dan arah gaya di atas, lalu tekan tombol untuk melihat ide padu padan.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-[0.85rem]">
              {outfits.map((item, idx) => {
                const isSelected = selected === idx;
                return (
                  <button
                    key={`${item.title}-${idx}`}
                    type="button"
                    onClick={() => setSelected(idx)}
                    aria-pressed={isSelected}
                    className={`flex flex-col justify-between rounded-[1.4rem] border p-[1.1rem] text-left transition active:scale-[0.98] ${
                      isSelected
                        ? "border-quartz bg-quartz/18 shadow-[0_0_1.6rem_rgba(255,122,168,0.28)]"
                        : "border-starlight/10 bg-orbit/75 hover:border-starlight/25"
                    }`}
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="mb-[0.75rem] aspect-[4/3] w-full rounded-[0.9rem] object-cover"
                      />
                    )}
                    <div>
                      <div className="font-display text-[1rem] font-semibold text-starlight">{item.title}</div>
                      <p className="mt-[0.3rem] text-[0.82rem] leading-relaxed text-dust">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={selected === null}
              onClick={sendToTryOn}
              className="flex w-full items-center justify-center gap-[0.55rem] rounded-[1.3rem] border border-lagoon/45 bg-lagoon/15 px-[1.4rem] py-[1rem] text-[0.95rem] font-semibold text-lagoon transition hover:bg-lagoon/25 disabled:opacity-35"
            >
              Coba pilihan ini di Cermin Virtual
              <ArrowRight className="h-[1.1rem] w-[1.1rem]" />
            </button>
          </>
        )}
      </div>
    </motion.section>
  );
}
