/**
 * Level 1 – reading aloud (specs.md S21). Space starts the recording, moves to the next sentence
 * and, on the last one, ends it: so the recording splits by sentence and can be played back next
 * to the model voice. The server compares the recognized words with the text by sound.
 * Keys: Space record / next · R model voice · S speed · H furigana · P play back · Enter again.
 */
import type { ReadAloudAttempt, ReadAloudText } from '@nihongo/shared';
import { useEffect, useRef, useState } from 'react';
import { useFuriganaStore } from '@/components/common/furigana-store';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { Panel, Section } from '@/components/common/Panel';
import { Skeleton } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { recorder } from '@/lib/recorder';
import { stt } from '@/lib/stt';
import { modelVoiceMs, speakAll, stopSpeaking, tts } from '@/lib/tts';
import { formatRate, useTtsRate } from '@/lib/tts-rate';
import { cn } from '@/lib/utils';
import { readAloudApi } from '../../api';
import { type Clip, usePlayback } from '../../hooks/usePlayback';
import { useReadAloudTextQuery } from '../../hooks/useReadAloud';
import { useSpeech } from '../../hooks/useSpeech';
import { ProposalLine } from '../ProposalLine';
import { AttemptHistory } from './AttemptHistory';
import { percent, times } from './format';
import { MicButton } from './MicButton';
import { SessionHead } from './SessionHead';
import { TokenText } from './TokenText';

const t = vi.speaking.readAloud;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';

export function ReadSession({ textId, onClose }: { textId: string; onClose: () => void }) {
  const text = useReadAloudTextQuery(1, textId);
  if (text.isError) return <p className="text-sm text-destructive">⚠ {t.error}</p>;
  if (!text.data) return <Skeleton className="h-96" />;
  return <Reading text={text.data} onClose={onClose} />;
}

function Reading({ text, onClose }: { text: ReadAloudText; onClose: () => void }) {
  const speech = useSpeech();
  const rate = useTtsRate((s) => s.rate);
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const sentences = text.lines.flat();
  /** The sentence being read (recording) or spoken by the model voice. */
  const [at, setAt] = useState<number | null>(null);
  const [result, setResult] = useState<{ attempt: ReadAloudAttempt; parts: Blob[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const current = useRef<HTMLButtonElement>(null);
  const canRecord = recorder.isAvailable();
  const on = speech.state === 'on';

  useEffect(() => stopSpeaking, []);
  // the microphone closed by itself (nothing heard): no sentence is being read any more
  useEffect(() => {
    if (speech.problem) setAt(null);
  }, [speech.problem]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the sentence, nothing else
  useEffect(() => {
    if (on) current.current?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const listen = (from?: number) => {
    if (speech.state !== 'idle') return;
    const list = from === undefined ? sentences : sentences.slice(from, from + 1);
    speakAll(
      list.map((s) => s.ja),
      { onStart: (i) => setAt((from ?? 0) + i), onEnd: () => setAt(null) },
    );
  };

  async function submit() {
    const said = await speech.finish();
    setAt(null);
    if (!said) return;
    setBusy(true);
    setError(false);
    try {
      const attempt = await readAloudApi.submit({
        textId: text.id,
        level: 1,
        transcript: said.text,
        durationMs: said.speechMs,
        modelMs: modelVoiceMs(sentences.map((s) => s.ja)),
        longPauses: said.longPauses,
      });
      setResult({ attempt, parts: said.parts });
      readAloudApi.saveRecording(attempt.id, said.parts).catch(() => setUnsaved(true));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function step() {
    if (busy || !canRecord) return;
    if (speech.state === 'idle') {
      setAt(null);
      if (await speech.start('ja-JP')) setAt(0);
    } else if (on && at !== null) {
      if (at >= sentences.length - 1) return submit();
      speech.cut();
      setAt(at + 1);
    }
  }
  const again = () => {
    stopSpeaking();
    setResult(null);
    setUnsaved(false);
    setAt(null);
  };
  const leave = () => {
    speech.cancel();
    onClose();
  };

  useHotkeys(
    {
      ' ': () => void step(),
      r: () => listen(),
      s: () => {
        useTtsRate.getState().cycle();
      },
      h: toggleFurigana,
      Escape: leave,
    },
    { enabled: result === null },
  );

  if (result) {
    return (
      <Result
        text={text}
        attempt={result.attempt}
        parts={result.parts}
        unsaved={unsaved}
        onAgain={again}
        onClose={onClose}
      />
    );
  }

  const last = at === sentences.length - 1;
  let index = -1;
  return (
    <section className="flex flex-col gap-8">
      <SessionHead {...text} onClose={leave} />
      <Panel className="flex flex-col gap-3">
        {text.lines.map((line, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a text never reorder
          <p key={n} className="text-lg sm:text-2xl">
            {line.map((s) => {
              index++;
              const i = index;
              return (
                <button
                  key={i}
                  ref={at === i ? current : undefined}
                  type="button"
                  aria-current={at === i || undefined}
                  title={t.listenOne}
                  onClick={() => listen(i)}
                  className={cn(
                    'cursor-pointer rounded-md px-1 text-left transition-[opacity,background-color] duration-[var(--dur-fast)]',
                    at === i ? 'bg-accent-soft' : on && 'text-hint',
                  )}
                >
                  <TokenText tokens={s.tokens} />
                </button>
              );
            })}
          </p>
        ))}
        <p className="text-xs text-muted-foreground">{t.furiganaNote}</p>
      </Panel>

      <div className="flex flex-col items-center gap-3" aria-live="polite">
        <MicButton
          on={on}
          level={speech.level}
          disabled={
            !canRecord || busy || speech.state === 'starting' || speech.state === 'stopping'
          }
          label={on ? (last ? t.finish : t.nextSentence) : t.record}
          onClick={() => void step()}
        />
        <p className="min-h-6 text-center text-sm font-medium">
          {busy || speech.state === 'stopping'
            ? t.grading
            : on && at !== null
              ? `${at + 1}/${sentences.length} · ${last ? t.finishHint : t.nextHint}`
              : t.recordHint}
        </p>
        {!canRecord && <p className="text-center text-sm text-muted-foreground">{t.noMic}</p>}
        {canRecord && !stt.isAvailable() && (
          <p className="text-center text-sm text-muted-foreground">{t.noRecognition}</p>
        )}
        {speech.problem && (
          <p className="text-center text-sm text-destructive">⚠ {t.problem[speech.problem]}</p>
        )}
        {error && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      </div>

      {!on && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!tts.isAvailable()}
            onClick={() => listen()}
          >
            {t.listenAll} <Kbd>R</Kbd>
          </Button>
          {at !== null && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                stopSpeaking();
                setAt(null);
              }}
            >
              {t.stop}
            </Button>
          )}
        </div>
      )}
      {!tts.isAvailable() && (
        <p className="text-center text-sm text-muted-foreground">{vi.speaking.shadowing.noVoice}</p>
      )}
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Shortcut keys="Space" label={t.keys.record} />
        <Shortcut keys="S" label={`${t.keys.speed} ${formatRate(rate)}`} />
        <Shortcut keys="H" label={t.keys.furigana} />
        <Shortcut keys="Esc" label={t.keys.leave} />
      </p>
      <AttemptHistory history={text.history} />
    </section>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-title leading-none font-bold tabular-nums">{value}</span>
      <span className="text-sm">{label}</span>
    </div>
  );
}

function Result({
  text,
  attempt,
  parts,
  unsaved,
  onAgain,
  onClose,
}: {
  text: ReadAloudText;
  attempt: ReadAloudAttempt;
  parts: Blob[];
  unsaved: boolean;
  onAgain: () => void;
  onClose: () => void;
}) {
  const playback = usePlayback();
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const plain = text.lines.flat();
  const rows =
    attempt.sentences.length > 0
      ? attempt.sentences
      : plain.map((s) => ({ ...s, heard: '', share: null }));
  const both: Clip[] = rows.flatMap((s, i) => {
    const audio = parts[i];
    return [{ voice: s.ja }, ...(audio ? [{ audio }] : [])];
  });
  const playBoth = () => playback.toggle('both', both);
  useHotkeys({ Enter: onAgain, p: playBoth, h: toggleFurigana, Escape: onClose });

  return (
    <section className="flex flex-col gap-10">
      <SessionHead {...text} onClose={onClose} />
      <Panel tone="field" className="flex flex-col gap-4" aria-live="polite">
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          {attempt.share !== null && <Figure value={percent(attempt.share)} label={t.shareLabel} />}
          {attempt.speed !== null && <Figure value={times(attempt.speed)} label={t.speedLabel} />}
          {attempt.longPauses !== null && (
            <Figure value={String(attempt.longPauses)} label={t.pausesLabel} />
          )}
        </div>
        {attempt.share === null ? (
          <p className="text-sm">{t.noTranscript}</p>
        ) : (
          <p className="text-sm">{t.shareNote}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAgain}>
            {t.again} <Kbd className={ON_PRIMARY}>↵</Kbd>
          </Button>
          <Button variant="outline" onClick={playBoth}>
            {playback.playing === 'both' ? t.stop : t.playBoth} <Kbd>P</Kbd>
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t.other}
          </Button>
        </div>
        {unsaved && <p className="text-sm">⚠ {t.unsaved}</p>}
      </Panel>

      <Section title={t.compareTitle}>
        <ol className="flex flex-col divide-y">
          {rows.map((s, i) => {
            const audio = parts[i];
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: sentences never reorder
              <li key={i} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <TokenText tokens={s.tokens} className="text-lg" />
                  {s.share !== null && s.share < 1 && (
                    <p className="text-sm text-muted-foreground">
                      {s.heard ? (
                        <>
                          {t.heard} <JapaneseText>{s.heard}</JapaneseText>
                        </>
                      ) : (
                        t.notHeard
                      )}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  {audio && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => playback.toggle(`mine-${i}`, [{ audio }])}
                    >
                      {playback.playing === `mine-${i}` ? t.stop : t.playMine}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!tts.isAvailable()}
                    onClick={() => playback.toggle(`model-${i}`, [{ voice: s.ja }])}
                  >
                    {playback.playing === `model-${i}` ? t.stop : t.playModel}
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      {attempt.proposals.length > 0 && (
        <Section title={t.proposalsTitle} className="gap-3">
          <p className="text-sm text-muted-foreground">{t.proposalsHint}</p>
          {attempt.proposals.map((p) => (
            <ProposalLine
              key={p.index}
              original={p.recorded}
              suggestion={p.correct}
              added={p.added}
              onAdd={(correct) => readAloudApi.addPhrase(attempt.id, { index: p.index, correct })}
            />
          ))}
        </Section>
      )}
    </section>
  );
}
