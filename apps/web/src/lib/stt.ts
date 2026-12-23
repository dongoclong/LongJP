/**
 * Speech to text (frontend-dev skill "STT", specs.md S19 "Chi tiết (c)"): the browser's
 * SpeechRecognition (Chrome) in ja-JP. The microphone needs a secure context – localhost works,
 * a LAN address over http does not (architecture R9) – so isAvailable() is false there and the UI
 * says so; typing still works. Nothing is recorded or sent anywhere by the app itself.
 */

export interface SttProvider {
  /** Starts listening; `onText` gets the running transcript (interim, then final). */
  start(options: {
    lang: 'ja-JP';
    onText: (text: string, final: boolean) => void;
    onEnd: () => void;
  }): void;
  stop(): void;
  isAvailable(): boolean;
}

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface RecognitionEvent {
  readonly results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined' || !window.isSecureContext) return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

let current: Recognition | null = null;

export const webSpeechStt: SttProvider = {
  start({ lang, onText, onEnd }) {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    current?.stop();
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      const results = Array.from(e.results);
      onText(
        results.map((x) => x[0].transcript).join(''),
        results.every((x) => x.isFinal),
      );
    };
    r.onend = () => {
      if (current === r) current = null;
      onEnd();
    };
    r.onerror = () => r.stop();
    current = r;
    r.start();
  },
  stop() {
    current?.stop();
  },
  isAvailable() {
    return recognitionCtor() !== undefined;
  },
};

export const stt: SttProvider = webSpeechStt;
