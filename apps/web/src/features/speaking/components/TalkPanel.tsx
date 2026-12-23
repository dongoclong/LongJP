/**
 * Nói với AI (specs.md S19 "Chi tiết (c)", G8b): pick a role-play scenario, speak each line
 * (browser speech recognition, editable before sending), hear the AI's answer, and at the end read
 * its review and add the better sentences to the review queue one by one (S13).
 */
import {
  SELF_RATINGS,
  type SelfRating,
  type SpeakingScenario,
  type WritingAttempt,
} from '@nihongo/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { stt } from '@/lib/stt';
import { tts } from '@/lib/tts';
import { cn } from '@/lib/utils';
import { talkApi } from '../api';

const t = vi.speaking.ai;

export function TalkPanel() {
  const scenarios = useQuery({
    queryKey: ['speaking', 'ai', 'scenarios'],
    queryFn: talkApi.scenarios,
    retry: false,
  });
  const [chosen, setChosen] = useState<SpeakingScenario | null>(null);

  if (scenarios.isPending) {
    return (
      <SkeletonGroup className="flex flex-col gap-3">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
      </SkeletonGroup>
    );
  }
  if (scenarios.isError) return <p className="text-sm text-destructive">⚠ {t.error}</p>;
  const { aiNotice, scenarios: list } = scenarios.data;
  if (aiNotice) {
    return (
      <Panel className="flex flex-col items-start gap-3">
        <p>{aiNotice === 'limit' ? t.limit : t.needsAi}</p>
        <Link
          to={ROUTES.writing}
          className="font-semibold text-tab-ink underline-offset-4 hover:underline"
        >
          {t.toWriting} →
        </Link>
      </Panel>
    );
  }
  if (chosen)
    return <Talk key={chosen.exerciseId} scenario={chosen} onBack={() => setChosen(null)} />;
  if (list.length === 0) return <p className="text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <h2 className="text-lg font-bold">{t.pick}</h2>
      <ul className="flex flex-col gap-3">
        {list.map((s) => (
          <li key={s.exerciseId}>
            <button
              type="button"
              onClick={() => setChosen(s)}
              className="flex w-full flex-col gap-1 rounded-lg bg-card p-5 text-left shadow-soft transition-colors duration-[var(--dur-fast)] hover:bg-tab-bg/40"
            >
              <span className="font-semibold">{s.promptVi}</span>
              <span className="text-sm text-muted-foreground">
                {t.aiRole}: {s.aiRole} · {t.userRole}: {s.userRole}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Talk({ scenario, onBack }: { scenario: SpeakingScenario; onBack: () => void }) {
  const [attempt, setAttempt] = useState<WritingAttempt | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const micOk = stt.isAvailable();

  const open = attempt?.status === 'open';
  const canSpeak = open && !attempt.finished && attempt.mode === 'ai';
  const lastAi = [...(attempt?.turns ?? [])].reverse().find((x) => x.role === 'ai')?.text;

  // the partner's new line is read aloud as it arrives
  useEffect(() => {
    if (lastAi) tts.speak(lastAi);
  }, [lastAi]);
  useEffect(
    () => () => {
      tts.stop();
      stt.stop();
    },
    [],
  );

  async function run(call: () => Promise<WritingAttempt>) {
    setBusy(true);
    setError(false);
    try {
      setAttempt(await call());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const start = () => !busy && void run(() => talkApi.start(scenario.exerciseId));
  const send = () => {
    if (!attempt || busy || !text.trim()) return;
    stt.stop();
    const line = text.trim();
    setText('');
    inputRef.current?.blur(); // Space = microphone again
    void run(() => talkApi.turn(attempt.attemptId, line));
  };
  const finish = () => attempt && !busy && void run(() => talkApi.finish(attempt.attemptId));
  const selfGrade = (rating: SelfRating) =>
    attempt && void run(() => talkApi.selfGrade(attempt.attemptId, rating));

  function toggleMic() {
    if (!micOk || !canSpeak || busy) return;
    if (listening) return stt.stop();
    tts.stop();
    setListening(true);
    stt.start({
      lang: 'ja-JP',
      onText: (heard) => setText(heard),
      onEnd: () => setListening(false),
    });
  }

  useHotkeys({ Enter: start }, { enabled: attempt === null });
  useHotkeys(
    {
      ' ': (e) => {
        e.preventDefault();
        toggleMic();
      },
      r: () => lastAi && tts.speak(lastAi),
      Enter: send,
    },
    { enabled: !!attempt },
  );

  const userTurns = attempt?.turns?.filter((x) => x.role === 'user').length ?? 0;

  return (
    <section className="flex flex-col gap-5">
      <Panel className="flex flex-col gap-1">
        <h2 className="text-lg font-bold">{scenario.promptVi}</h2>
        <p className="text-sm">
          {t.aiRole}: {scenario.aiRole} · {t.userRole}: {scenario.userRole}
        </p>
        <p className="text-sm text-muted-foreground">
          {t.goal}: {scenario.goalVi}
        </p>
      </Panel>

      {!micOk && <p className="text-sm text-muted-foreground">{t.noMic}</p>}

      {attempt === null ? (
        <div className="flex gap-2">
          <Button onClick={start} disabled={busy}>
            {t.start}{' '}
            <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
              ↵
            </Kbd>
          </Button>
          <Button variant="ghost" onClick={onBack}>
            {t.again}
          </Button>
        </div>
      ) : (
        <ol className="flex flex-col gap-3" aria-live="polite">
          {attempt.turns?.map((turn, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: turns only grow
              key={i}
              className={cn(
                'max-w-[85%] rounded-lg px-4 py-3',
                turn.role === 'ai'
                  ? 'self-start bg-card shadow-small'
                  : 'self-end bg-tab-bg text-tab-ink',
              )}
            >
              <JapaneseText className="text-lg">{turn.text}</JapaneseText>
            </li>
          ))}
          {busy && <li className="self-start text-sm text-muted-foreground">{t.thinking}</li>}
        </ol>
      )}

      {canSpeak && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              aria-pressed={listening}
              disabled={!micOk || busy}
              onClick={toggleMic}
              className={cn('shrink-0', listening && 'bg-sakura-bg text-sakura-ink')}
            >
              {listening ? t.listening : t.mic}
            </Button>
            <Input
              ref={inputRef}
              lang="ja"
              aria-label={t.inputLabel}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                send();
              }}
              className="h-11 font-ja text-lg"
            />
            <Button
              type="button"
              onClick={send}
              disabled={busy || !text.trim()}
              className="shrink-0"
            >
              {t.send}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>{t.turnsLeft(attempt.turnsLeft ?? 0)}</span>
            <div className="hidden gap-4 sm:flex">
              <Shortcut keys="Space" label={t.keys.mic} />
              <Shortcut keys="↵" label={t.keys.send} />
              <Shortcut keys="R" label={t.keys.replay} />
            </div>
          </div>
        </div>
      )}

      {open && userTurns > 0 && (attempt.finished || attempt.mode === 'ai') && (
        <Button
          variant={attempt.finished ? 'default' : 'outline'}
          className="self-start"
          onClick={finish}
          disabled={busy}
        >
          {t.finish}
        </Button>
      )}

      {attempt?.mode === 'self' && <p className="text-sm text-kihada-ink">{t.selfMode}</p>}
      {attempt?.mode === 'self' && open && userTurns > 0 && (
        <div className="flex gap-2">
          {SELF_RATINGS.map((rating) => (
            <Button
              key={rating}
              variant="outline"
              onClick={() => selfGrade(rating)}
              disabled={busy}
            >
              {vi.speaking.shadowing.rate[rating]}
            </Button>
          ))}
        </div>
      )}

      {attempt?.review && <Review attempt={attempt} />}
      {attempt?.status === 'done' && (
        <Button variant="ghost" className="self-start" onClick={onBack}>
          {t.again}
        </Button>
      )}
      {error && <p className="text-sm text-destructive">⚠ {t.error}</p>}
    </section>
  );
}

function Review({ attempt }: { attempt: WritingAttempt }) {
  const review = attempt.review;
  if (!review) return null;
  return (
    <Panel className="flex flex-col gap-4">
      <h3 className="font-bold">{t.review}</h3>
      <p>{review.summary_vi}</p>
      {review.issues.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {review.issues.map((issue, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
            <li key={i}>{issue.text_vi}</li>
          ))}
        </ul>
      )}
      {review.better.length > 0 && (
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t.better}</h4>
          {review.better.map((b, i) => (
            <BetterLine
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
              key={i}
              attemptId={attempt.attemptId}
              index={i}
              original={b.original}
              suggestion={b.suggestion_ja}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

function BetterLine({
  attemptId,
  index,
  original,
  suggestion,
}: {
  attemptId: number;
  index: number;
  original: string;
  suggestion: string;
}) {
  const [correct, setCorrect] = useState(suggestion);
  const [state, setState] = useState<'idle' | 'busy' | 'added' | 'error'>('idle');
  async function add() {
    setState('busy');
    try {
      await talkApi.addPhrase(attemptId, { index, recorded: original, correct });
      setState('added');
    } catch {
      setState('error');
    }
  }
  return (
    <div className="flex flex-col gap-1.5 border-t pt-3 first:border-t-0 first:pt-0">
      <JapaneseText className="text-muted-foreground line-through decoration-1">
        {original}
      </JapaneseText>
      <div className="flex gap-2">
        <Input
          lang="ja"
          aria-label={t.better}
          value={correct}
          disabled={state === 'added'}
          onChange={(e) => setCorrect(e.target.value)}
          className="h-10 font-ja"
        />
        <Button
          variant="outline"
          size="sm"
          className="h-10 shrink-0"
          disabled={state === 'busy' || state === 'added' || !correct.trim()}
          onClick={() => void add()}
        >
          {state === 'added' ? t.added : t.add}
        </Button>
      </div>
      {state === 'error' && <p className="text-sm text-destructive">⚠ {t.addError}</p>}
    </div>
  );
}
