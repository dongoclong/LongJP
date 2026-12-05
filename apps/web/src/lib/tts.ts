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
