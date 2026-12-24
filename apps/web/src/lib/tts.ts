/**
 * Text to speech (frontend-dev skill "TTS", architecture §7): Web Speech API with a ja-JP voice.
 * No ja-JP voice → isAvailable() is false and the UI explains it in Settings; nothing breaks.
 */
import { useTtsRate } from './tts-rate';

export interface TtsProvider {
  /** rate defaults to the speed chosen in Settings (0.75 / 1 / 1.25). */
  speak(text: string, options?: { rate?: number }): void;
  stop(): void;
  isAvailable(): boolean;
}

function japaneseVoice(): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'ja-JP') ?? voices.find((v) => v.lang.startsWith('ja'));
}

export const webSpeechTts: TtsProvider = {
  speak(text, { rate = useTtsRate.getState().rate } = {}) {
    const voice = japaneseVoice();
    if (!voice || !text) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    speechSynthesis.speak(utterance);
  },
  stop() {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  },
  isAvailable() {
    return japaneseVoice() !== undefined;
  },
};

// Chrome loads voices asynchronously: ask once early so they are ready by the first R.
if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices();

export const tts: TtsProvider = webSpeechTts;

/**
 * A listening script (JLPT 聴解, specs.md S10): parts read one after another, each speaker in its
 * own voice – the Japanese voices in turn, and a different pitch when the system has fewer
 * voices than speakers. `onEnd` runs after the last part (also when nothing can be read).
 */
export function speakScript(
  parts: { text: string; speaker: number }[],
  { rate = useTtsRate.getState().rate, onEnd }: { rate?: number; onEnd?: () => void } = {},
): void {
  if (typeof speechSynthesis === 'undefined') {
    onEnd?.();
    return;
  }
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('ja'));
  const list = parts.filter((p) => p.text);
  if (voices.length === 0 || list.length === 0) {
    onEnd?.();
    return;
  }
  const PITCH = [1, 0.8, 1.25, 0.95];
  speechSynthesis.cancel();
  list.forEach((part, i) => {
    const utterance = new SpeechSynthesisUtterance(part.text);
    const voice = voices[part.speaker % voices.length] as SpeechSynthesisVoice;
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.pitch = PITCH[Math.floor(part.speaker / voices.length) % PITCH.length] ?? 1;
    if (i === list.length - 1) utterance.onend = () => onEnd?.();
    speechSynthesis.speak(utterance);
  });
}

/** How long the voice took for a text it read to the end, as if at 1.0×. */
const measured = new Map<string, number>();
let queue = 0;

/**
 * Texts read one after another (read-aloud, specs.md S21). `onStart` follows along, `onEnd` runs
 * after the last one – not when something else is read or stopped in between.
 */
export function speakAll(
  texts: string[],
  {
    rate = useTtsRate.getState().rate,
    onStart,
    onEnd,
  }: { rate?: number; onStart?: (index: number) => void; onEnd?: () => void } = {},
): void {
  const voice = japaneseVoice();
  if (!voice || texts.length === 0) {
    onEnd?.();
    return;
  }
  speechSynthesis.cancel();
  const mine = ++queue;
  texts.forEach((text, i) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    let from = 0;
    utterance.onstart = () => {
      if (mine !== queue) return;
      from = performance.now();
      onStart?.(i);
    };
    utterance.onend = () => {
      if (mine !== queue) return;
      if (from > 0) measured.set(text, (performance.now() - from) * rate);
      if (i === texts.length - 1) onEnd?.();
    };
    speechSynthesis.speak(utterance);
  });
}

/** Stops `speakAll` without its `onEnd`. */
export function stopSpeaking(): void {
  queue++;
  tts.stop();
}

/** Length of these texts in the model voice at 1.0×; null until most of it was listened to. */
export function modelVoiceMs(texts: string[]): number | null {
  const size = (list: string[]) => list.reduce((n, x) => n + [...x].length, 0);
  const known = texts.filter((x) => measured.has(x));
  if (texts.length === 0 || size(known) < size(texts) / 2) return null;
  const ms = known.reduce((n, x) => n + (measured.get(x) ?? 0), 0);
  return Math.round((ms * size(texts)) / size(known));
}
