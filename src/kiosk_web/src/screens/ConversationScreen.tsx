import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Mic, MicOff, Send, Trash2, Volume2, VolumeX } from "lucide-react";
import { api } from "@/lib/api";
import { SERVICE_BY_ID } from "@/lib/services";
import { useKiosk } from "@/lib/store";
import { listenOnce, speak, speechInputAvailable, stopSpeaking } from "@/lib/speech";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  mock?: boolean;
}

const QUICK_PROMPTS = [
  "Apa saja layanan di Smart Kiosk ini?",
  "Bagaimana cara kerja orkestrator GPU?",
  "Rekomendasikan aktivitas menarik di sini.",
];

export function ConversationScreen() {
  const service = SERVICE_BY_ID.speech_llm;
  const mockMode = useKiosk((s) => s.mockMode);
  const voice = useKiosk((s) => s.voice);
  const setVoice = useKiosk((s) => s.setVoice);
  const track = useKiosk((s) => s.track);
  const showToast = useKiosk((s) => s.showToast);

  const [lang, setLang] = useState<"id-ID" | "en-US">("id-ID");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "assistant",
      text: "Halo! Saya asisten informasi Smart Kiosk. Silakan tekan mikrofon untuk berbicara atau ketik pertanyaan Anda.",
    },
  ]);

  const stopListenRef = useRef<(() => void) | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      stopListenRef.current?.();
      stopSpeaking();
      setVoice("idle");
    };
  }, [setVoice]);

  const sendMessage = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);
    setVoice("thinking");

    const userMsg: ChatMessage = { id: Date.now(), role: "user", text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    try {
      const result = await track(
        api.infer("speech_llm", {
          message: text,
          language: lang,
          history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        }),
      );
      const replyText =
        result.message || result.response || "Layanan belum mengembalikan teks balasan yang dikenali.";
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "assistant", text: replyText, mock: Boolean(result.mock) },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "assistant", text: `Pesan belum terkirim. ${(err as Error).message}` },
      ]);
    } finally {
      setSending(false);
      setVoice("idle");
    }
  };

  const toggleMic = () => {
    if (voice === "listening") {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setVoice("idle");
      return;
    }
    stopSpeaking();
    setSpeakingId(null);
    setVoice("listening");
    stopListenRef.current = listenOnce(lang, {
      onText: (transcript) => void sendMessage(transcript),
      onError: (msg) => showToast(msg),
      onEnd: () => {
        stopListenRef.current = null;
        if (useKiosk.getState().voice === "listening") setVoice("idle");
      },
    });
  };

  const toggleSpeak = (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      setVoice("idle");
      return;
    }
    const ok = speak(
      msg.text,
      lang,
      () => {
        setSpeakingId(msg.id);
        setVoice("speaking");
      },
      () => {
        setSpeakingId(null);
        setVoice("idle");
      },
    );
    if (!ok) showToast("Pembacaan suara tidak tersedia di perangkat ini.");
  };

  const voiceCaption =
    voice === "listening"
      ? "Sedang mendengarkan…"
      : voice === "thinking"
        ? "Menyusun jawaban…"
        : voice === "speaking"
          ? "Membacakan jawaban…"
          : "Siap membantu";

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      style={{ ["--hue" as string]: service.hue }}
      className="relative z-20 flex flex-1 flex-col justify-between overflow-hidden px-[1.8rem] pt-[0.4rem] pb-[0.6rem]"
    >
      {/* Top header + transparent orbit stage where the 3D planet pulses */}
      <div className="flex items-start justify-between gap-[1rem]">
        <div>
          <h1 className="font-display text-[1.85rem] leading-tight font-semibold text-starlight">
            {service.title}
          </h1>
          <p className="mt-[0.25rem] text-[0.88rem] text-dust">
            {voiceCaption} {mockMode ? "· Mode simulasi" : ""}
          </p>
        </div>
        <div
          role="group"
          aria-label="Bahasa pengenalan suara"
          className="flex rounded-full border border-starlight/15 bg-orbit/80 p-[0.25rem] backdrop-blur-md"
        >
          {(["id-ID", "en-US"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`rounded-full px-[0.85rem] py-[0.35rem] text-[0.8rem] font-semibold transition ${
                lang === code ? "bg-ion text-void" : "text-dust hover:text-starlight"
              }`}
            >
              {code === "id-ID" ? "ID" : "EN"}
            </button>
          ))}
        </div>
      </div>

      {/* Lower conversation panel */}
      <div className="orbit-ring mt-[10rem] flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2rem] bg-orbit/82 p-[1.4rem] backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-starlight/10 pb-[0.85rem]">
          <span className="text-[0.88rem] font-semibold text-starlight">Riwayat percakapan</span>
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              stopSpeaking();
              setSpeakingId(null);
              setMessages([
                { id: Date.now(), role: "assistant", text: "Percakapan dibersihkan. Silakan mulai lagi." },
              ]);
            }}
            className="flex items-center gap-[0.35rem] rounded-full px-[0.75rem] py-[0.3rem] text-[0.8rem] text-dust transition hover:bg-starlight/8 hover:text-starlight disabled:opacity-40"
          >
            <Trash2 className="h-[0.9rem] w-[0.9rem]" />
            Hapus
          </button>
        </div>

        {/* Messages */}
        <div ref={logRef} className="my-[1rem] flex-1 space-y-[0.85rem] overflow-y-auto pr-[0.3rem] scrollbar-none">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[86%] rounded-[1.35rem] px-[1.15rem] py-[0.85rem] text-[0.94rem] leading-relaxed ${
                  msg.role === "user"
                    ? "rounded-br-[0.35rem] bg-ion text-void font-medium"
                    : "rounded-bl-[0.35rem] border border-starlight/10 bg-void/65 text-starlight"
                }`}
              >
                <p>{msg.text}</p>
                {msg.role === "assistant" && (
                  <div className="mt-[0.55rem] flex items-center gap-[0.65rem]">
                    <button
                      type="button"
                      onClick={() => toggleSpeak(msg)}
                      className="flex items-center gap-[0.35rem] rounded-full bg-starlight/8 px-[0.7rem] py-[0.25rem] text-[0.76rem] font-medium text-ion transition hover:bg-starlight/15"
                    >
                      {speakingId === msg.id ? (
                        <>
                          <VolumeX className="h-[0.85rem] w-[0.85rem]" /> Hentikan
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-[0.85rem] w-[0.85rem]" /> Bacakan
                        </>
                      )}
                    </button>
                    {msg.mock && <span className="text-[0.72rem] text-solar">Simulasi</span>}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="inline-flex items-center gap-[0.5rem] rounded-[1.2rem] border border-starlight/10 bg-void/60 px-[1rem] py-[0.7rem] text-[0.86rem] text-dust">
              <span className="h-[0.5rem] w-[0.5rem] animate-pulse rounded-full bg-ion" />
              Menunggu respons asisten…
            </div>
          )}
        </div>

        {/* Quick prompts */}
        <div className="mb-[0.85rem] flex gap-[0.55rem] overflow-x-auto pb-[0.2rem] scrollbar-none">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => void sendMessage(prompt)}
              className="shrink-0 rounded-full border border-starlight/12 bg-void/50 px-[0.95rem] py-[0.45rem] text-[0.8rem] text-starlight/85 transition hover:border-ion/50 hover:text-starlight disabled:opacity-40"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input & Voice controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-[0.65rem]"
        >
          <button
            type="button"
            disabled={sending}
            onClick={toggleMic}
            aria-label={voice === "listening" ? "Hentikan rekaman" : "Bicara dengan mikrofon"}
            className={`flex h-[3.4rem] w-[3.4rem] shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40 ${
              voice === "listening"
                ? "animate-mic bg-ion text-void"
                : "border border-ion/40 bg-ion/18 text-ion hover:bg-ion/28"
            }`}
            title={speechInputAvailable() ? "Tekan untuk bicara" : "Input suara belum tersedia"}
          >
            {voice === "listening" ? <MicOff className="h-[1.4rem] w-[1.4rem]" /> : <Mic className="h-[1.4rem] w-[1.4rem]" />}
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder="Ketik pertanyaan Anda…"
            aria-label="Ketik pertanyaan Anda"
            className="h-[3.4rem] min-w-0 flex-1 rounded-full border border-starlight/14 bg-void/70 px-[1.25rem] text-[0.94rem] text-starlight placeholder:text-dust focus:border-ion/60 focus:outline-none disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Kirim pesan"
            className="flex h-[3.4rem] w-[3.4rem] shrink-0 items-center justify-center rounded-full bg-ion text-void transition active:scale-95 disabled:opacity-35"
          >
            <Send className="h-[1.3rem] w-[1.3rem]" />
          </button>
        </form>
      </div>
    </motion.section>
  );
}
