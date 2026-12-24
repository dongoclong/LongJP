/**
 * Shadowing (specs.md S18 G8a): one sentence at a time in the middle of the screen, read aloud by
 * the Japanese voice when it appears. Long says it along and grades himself – no microphone.
 * Keys: R listen again · S speed 0.75/1/1.25 · H furigana · 1/2/3 Tốt/Tạm/Chưa · Enter new session
 * at the end. Each grade is saved before the next sentence shows.
 */
import type { SelfRating, ShadowingSentence, ShadowingSession } from '@nihongo/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Furigana } from '@/components/common/Furigana';
import { useFuriganaStore } from '@/components/common/furigana-store';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { EmptyPanel, Panel } from '@/components/common/Panel';
import { Progress } from '@/components/common/Progress';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { tts } from '@/lib/tts';
import { formatRate, useTtsRate } from '@/lib/tts-rate';
import { speakingApi } from '../api';

const t = vi.speaking.shadowing;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const ENTER = 'Enter';
export const RATE_KEYS: [string, SelfRating][] = [
  ['1', 'good'],
  ['2', 'ok'],
  ['3', 'not-yet'],
];

export function ShadowingPanel({
  session,
  onRestart,
}: {
  session: ShadowingSession;
  onRestart: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [today, setToday] = useState(session.practicedToday);
  const rate = useTtsRate((s) => s.rate);
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const sentences = session.sentences;
  const current: ShadowingSentence | undefined = sentences[index];
  const done = index >= sentences.length;
  const voice = tts.isAvailable();

  // a key pressed twice before the save returns must grade the sentence once
  const saving = useRef(false);
  const log = useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: SelfRating }) =>
      speakingApi.logShadowing(id, rating),
    onSuccess: (r) => {
      setToday(r.practicedToday);
      setIndex((i) => i + 1);
    },
    onSettled: () => {
      saving.current = false;
    },
  });

  const speak = () => current && tts.speak(current.ja);
  // the voice reads each sentence once when it appears
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the sentence changes
  useEffect(() => {
    if (current) tts.speak(current.ja);
    return () => tts.stop();
  }, [current?.id]);

  const grade = (rating: SelfRating) => {
    if (!current || saving.current) return;
    saving.current = true;
    log.mutate({ id: current.id, rating });
  };

  useHotkeys(
    {
      r: speak,
      s: () => {
        useTtsRate.getState().cycle();
        speak();
      },
      h: toggleFurigana,
      ...Object.fromEntries(RATE_KEYS.map(([k, r]) => [k, () => grade(r)])),
    },
    { enabled: !done },
  );
  useHotkeys({ [ENTER]: onRestart }, { enabled: done });

  if (sentences.length === 0) return <EmptyPanel>{t.empty}</EmptyPanel>;

  if (done || !current) {
    return (
      <EmptyPanel asleep={false}>
        <div aria-live="polite">
          <p className="text-xl font-bold text-foreground">{t.done(sentences.length)}</p>
          <p>{t.today(today)}</p>
        </div>
        <Button onClick={onRestart}>
          {t.again} <Kbd className={ON_PRIMARY}>↵</Kbd>
        </Button>
      </EmptyPanel>
    );
  }

  return (
    <Panel className="flex flex-col gap-6 sm:p-8">
      <Progress value={index} total={sentences.length} tone="tab" className="h-1.5" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">{t.progress(index + 1, sentences.length)}</span>
        <span>
          {current.source === 'personal'
            ? [t.personal, current.situation].filter(Boolean).join(' · ')
            : current.word && t.word(current.word.label)}
          {current.lastRating && ` · ${t.last[current.lastRating]}`}
        </span>
      </div>

      <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-center">
        {current.reading ? (
          <Furigana
            form={current.ja}
            reading={current.reading}
            className="ja-phrases text-2xl sm:text-3xl"
          />
        ) : (
          <JapaneseText className="ja-phrases text-2xl leading-[2.1] sm:text-3xl">
            {current.ja}
          </JapaneseText>
        )}
        <p className="min-h-6 text-base text-muted-foreground">{current.vi ?? ''}</p>
      </div>

      {!voice && <p className="text-sm text-muted-foreground">{t.noVoice}</p>}

      <div className="flex flex-col items-center gap-3">
        <p className="text-sm">{t.prompt}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {RATE_KEYS.map(([k, r], i) => (
            <Button
              key={r}
              variant={i === 0 ? 'default' : 'outline'}
              disabled={log.isPending}
              onClick={() => grade(r)}
            >
              {t.rate[r]} <Kbd className={i === 0 ? ON_PRIMARY : undefined}>{k}</Kbd>
            </Button>
          ))}
        </div>
        {log.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      </div>

      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Shortcut keys="R" label={t.keys.listen} />
        <Shortcut keys="S" label={`${t.keys.speed} ${formatRate(rate)}`} />
        <Shortcut keys="H" label={t.keys.furigana} />
        <Shortcut keys="1–3" label={t.keys.rate} />
      </p>
    </Panel>
  );
}
