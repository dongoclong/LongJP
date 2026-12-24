/**
 * Playing recordings and the model voice one after another (specs.md S21 "Nghe lại"). `playing` is
 * the key of the running list, so its button can show "Dừng".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { speakAll, stopSpeaking } from '@/lib/tts';

export type Clip = { voice: string } | { audio: Blob };

export function usePlayback() {
  const [playing, setPlaying] = useState<string | null>(null);
  const run = useRef(0);
  const element = useRef<HTMLAudioElement | null>(null);

  const silence = useCallback(() => {
    run.current++;
    stopSpeaking();
    element.current?.pause();
    element.current = null;
  }, []);
  const stop = useCallback(() => {
    silence();
    setPlaying(null);
  }, [silence]);
  useEffect(() => silence, [silence]);

  const play = useCallback(
    async (key: string, clips: Clip[]) => {
      silence();
      const mine = run.current;
      setPlaying(key);
      for (const clip of clips) {
        await new Promise<void>((resolve) => {
          if ('voice' in clip) return speakAll([clip.voice], { onEnd: resolve });
          const url = URL.createObjectURL(clip.audio);
          const audio = new Audio(url);
          element.current = audio;
          const done = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          audio.onended = done;
          audio.onerror = done;
          audio.play().catch(done);
        });
        if (mine !== run.current) return;
      }
      setPlaying(null);
    },
    [silence],
  );

  /** Plays, or stops when this list is already playing. */
  const toggle = (key: string, clips: Clip[]) => (playing === key ? stop() : void play(key, clips));

  return { playing, toggle, stop };
}
