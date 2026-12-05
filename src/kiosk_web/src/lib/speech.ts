/**
 * Thin wrappers around the browser Web Speech APIs.
 *
 * NOTE: Chromium's SpeechRecognition uses an online service. On the offline kiosk the
 * production path is faster-whisper (speech_stt) behind the orchestrator; this
 * wrapper is the interim input path and fails gracefully when unavailable.
 */

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechInputAvailable = () => getRecognitionCtor() !== null;

export function listenOnce(
  lang: string,
  handlers: { onText: (text: string) => void; onError: (message: string) => void; onEnd: () => void },
): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    handlers.onError("Input suara belum tersedia di perangkat ini. Silakan ketik pertanyaan.");
    handlers.onEnd();
    return null;
  }
  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => handlers.onText(event.results[0][0].transcript);
  recognition.onerror = () => handlers.onError("Suara belum tertangkap. Coba lagi atau ketik pertanyaan.");
  recognition.onend = handlers.onEnd;
  try {
    recognition.start();
  } catch {
    handlers.onError("Mikrofon sedang dipakai.");
    handlers.onEnd();
    return null;
  }
  return () => recognition.stop();
}

export function speak(text: string, lang: string, onStart: () => void, onEnd: () => void): boolean {
  if (!("speechSynthesis" in window)) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.onstart = onStart;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}
