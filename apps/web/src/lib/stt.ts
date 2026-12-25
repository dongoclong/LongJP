/**
 * Speech to text (frontend-dev skill "STT", specs.md S19 "Chi tiết (c)"): the browser's
 * SpeechRecognition (Chrome) in ja-JP. The microphone needs a secure context – localhost works,
 * a LAN address over http does not (architecture R9) – so isAvailable() is false there and the UI
 * says so; typing still works. Nothing is recorded or sent anywhere by the app itself.
 * `continuous` (S21) keeps listening through pauses: the browser ends a recognition by itself after
 * a while, so a new one starts and the text goes on.
 */

export type SttLang = 'ja-JP' | 'vi-VN';

export interface SttProvider {
  /** Starts listening; `onText` gets the running transcript (interim, then final). */
  start(options: {
    lang: SttLang;
    continuous?: boolean;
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
  onerror: ((e: { readonly error?: string }) => void) | null;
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

/** These cannot be cured by listening again. */
const FATAL = [
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'network',
  'language-not-supported',
];
/** Recognitions in a row that ended without a word before `continuous` gives up. */
const EMPTY_RUNS = 5;

let current: { stop: () => void } | null = null;

export const webSpeechStt: SttProvider = {
  start({ lang, continuous = false, onText, onEnd }) {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    current?.stop();
    const separator = lang === 'vi-VN' ? ' ' : '';
    let kept = '';
    let stopped = false;
    let empty = 0;
    let active: Recognition | null = null;
    const session = {
      stop: () => {
        stopped = true;
        active?.stop();
      },
    };
    const listen = () => {
      const r = new Ctor();
      active = r;
      r.lang = lang;
      r.interimResults = true;
      r.continuous = continuous;
      let text = '';
      r.onresult = (e) => {
        const results = Array.from(e.results);
        text = results.map((x) => x[0].transcript).join('');
        onText(
          [kept, text.trim()].filter(Boolean).join(separator),
          results.every((x) => x.isFinal),
        );
      };
      r.onend = () => {
        empty = text ? 0 : empty + 1;
        kept = [kept, text.trim()].filter(Boolean).join(separator);
        if (continuous && !stopped && empty < EMPTY_RUNS) return listen();
        if (current === session) current = null;
        onEnd();
      };
      r.onerror = (e) => {
        if (e.error && FATAL.includes(e.error)) stopped = true;
        r.stop();
      };
      r.start();
    };
    current = session;
    listen();
  },
  stop() {
    current?.stop();
  },
  isAvailable() {
    return recognitionCtor() !== undefined;
  },
};

export const stt: SttProvider = webSpeechStt;
