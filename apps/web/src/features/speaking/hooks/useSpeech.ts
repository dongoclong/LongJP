/**
 * One talk into the microphone (specs.md S21, S7.2): records the audio and – where the browser can –
 * recognizes the words at the same time. Without recognition the recording still works.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Recording, type RecordingResult, recorder } from '@/lib/recorder';
import { type SttLang, stt } from '@/lib/stt';
import { stopSpeaking } from '@/lib/tts';

export interface Speech extends RecordingResult {
  /** '' when nothing was recognized. */
  text: string;
}
export type SpeechState = 'idle' | 'starting' | 'on' | 'stopping';
export type SpeechProblem = 'denied' | 'silence';

/** The last words arrive a moment after the microphone closes. */
const LAST_WORDS_MS = 2500;

export function useSpeech() {
  const [state, setState] = useState<SpeechState>('idle');
  const [problem, setProblem] = useState<SpeechProblem | null>(null);
  const [text, setText] = useState('');
  const recording = useRef<Recording | null>(null);
  const heard = useRef('');
  const ended = useRef<Promise<void>>(Promise.resolve());
  /** Current loudness, read by the meter on every frame (no re-render). */
  const level = useRef(0);
  const alive = useRef(true);

  const cancel = useCallback(() => {
    recording.current?.cancel();
    recording.current = null;
    stt.stop();
    level.current = 0;
    if (alive.current) setState('idle');
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancel();
    };
  }, [cancel]);

  const start = useCallback(
    async (lang: SttLang): Promise<boolean> => {
      stopSpeaking();
      setState('starting');
      setProblem(null);
      setText('');
      heard.current = '';
      let started: Recording;
      try {
        started = await recorder.start({
          onLevel: (l) => {
            level.current = l;
          },
          onSilence: () => {
            cancel();
            setProblem('silence');
          },
        });
      } catch {
        if (alive.current) {
          setState('idle');
          setProblem('denied');
        }
        return false;
      }
      if (!alive.current) {
        started.cancel();
        return false;
      }
      recording.current = started;
      if (stt.isAvailable()) {
        ended.current = new Promise((resolve) => {
          stt.start({
            lang,
            continuous: true,
            onText: (t) => {
              heard.current = t;
              if (alive.current) setText(t);
            },
            onEnd: resolve,
          });
        });
      } else ended.current = Promise.resolve();
      setState('on');
      return true;
    },
    [cancel],
  );

  const finish = useCallback(async (): Promise<Speech | null> => {
    const running = recording.current;
    if (!running) return null;
    recording.current = null;
    setState('stopping');
    stt.stop();
    const [result] = await Promise.all([
      running.stop(),
      Promise.race([ended.current, new Promise((r) => setTimeout(r, LAST_WORDS_MS))]),
    ]);
    level.current = 0;
    if (!alive.current) return null;
    setState('idle');
    return { ...result, text: heard.current };
  }, []);

  /** Ends the part (sentence) being recorded and starts the next. */
  const cut = useCallback(() => recording.current?.cut(), []);

  return { state, problem, text, level, start, cut, finish, cancel };
}
