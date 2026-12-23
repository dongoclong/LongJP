/**
 * One question per screen (design.md §5.3): study card, answer box, a result area that always
 * keeps its space, and the shortcut line. Used by Review and by the quiz after a lesson.
 *
 * Keys (frontend-dev skill, two phases):
 * - answering: only Enter (submit, handled by the box) and Esc (leave) – letters are for typing;
 *   choice questions take 1–4.
 * - result: Enter next · R listen · S speed · F tip · E easy · Z "Tôi đúng" · H furigana · ? keys · Esc.
 * - listening cards: Enter on the empty box plays the sentence again (answering phase).
 */
import type { QuestionDto } from '@nihongo/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useStore } from 'zustand';
import { AnswerInput } from '@/components/common/AnswerInput';
import { ChoiceList } from '@/components/common/ChoiceList';
import { useFuriganaStore } from '@/components/common/furigana-store';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { StudyCard } from '@/components/common/StudyCard';
import { CelebrationHost } from '@/components/streak/CelebrationHost';
import { recordSessionEnd } from '@/components/streak/celebration';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { formatRate, TTS_RATES, useTtsRate } from '@/lib/tts-rate';
import { cn } from '@/lib/utils';
import { getRuleDetail, type SessionApi, sessionApi } from './api';
import { cardTypeLabel, correctChoice, isJapanese, speechText } from './question-text';
import { createSessionStore, type Mode, type SessionStore } from './session-store';

const t = vi.session;
/** Fetch more questions when this many are left (design.md §7.2). */
const PREFETCH_WHEN_LEFT = 3;
const ENTER = 'Enter';
const ESC = 'Escape';

export interface StudySessionProps {
  mode: Mode;
  questions: QuestionDto[];
  /** Total announced by the server (more cards may be due than were loaded). */
  total?: number;
  loadMore?: () => Promise<QuestionDto[]>;
  onExit: () => void;
  api?: SessionApi;
  /** Shown under the summary when the session ends with at least one answer (quiz offer). */
  afterSession?: React.ReactNode;
  /** Count the study day for the streak when the session ends (specs.md S3.7). Default on. */
  recordStreak?: boolean;
}

export function StudySession({
  mode,
  questions,
  total,
  loadMore,
  onExit,
  api = sessionApi,
  afterSession,
  recordStreak = true,
}: StudySessionProps) {
  const queryClient = useQueryClient();
  const recorded = useRef(false);
  const [store] = useState(() => createSessionStore(mode, questions, api));
  const state = useStore(store);
  const [finished, setFinished] = useState(questions.length === 0);
  const [panel, setPanel] = useState<'rule' | 'help' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const loading = useRef(false);
  const exhausted = useRef(!loadMore);

  const q = state.queue[state.index];
  const cur = state.current;
  const inResult = cur.phase === 'result';
  const remaining = state.queue.length - state.index;
  // the current question counts once: as answered once graded, as waiting before that
  const shownTotal = Math.max(total ?? 0, state.answered + remaining - (inResult ? 1 : 0));

  // prefetch the next questions while the session runs
  useEffect(() => {
    if (exhausted.current || loading.current || !loadMore || remaining > PREFETCH_WHEN_LEFT) return;
    loading.current = true;
    // answers still on their way would make their cards look due again
    store
      .getState()
      .settled()
      .then(loadMore)
      .then((more) => {
        const before = store.getState().queue.length;
        store.getState().append(more);
        if (store.getState().queue.length === before) exhausted.current = true;
      })
      .catch(() => {
        exhausted.current = true;
      })
      .finally(() => {
        loading.current = false;
      });
  }, [remaining, loadMore, store]);

  // focus the box for every new question and after near/other
  useEffect(() => {
    if (!inResult) inputRef.current?.focus();
  }, [inResult]);

  // listening cards play by themselves
  useEffect(() => {
    if (q?.prompt.audioText && cur.phase === 'answering') tts.speak(q.prompt.audioText);
  }, [q, cur.phase]);

  // leaving the page sends a pending right answer
  useEffect(() => () => store.getState().flush(), [store]);

  /** Once per session, after the answers reached the server (S3.1: ≥ 1 answer). */
  function recordEnd() {
    if (!recordStreak || recorded.current || store.getState().answered === 0) return;
    recorded.current = true;
    store.getState().flush();
    void store
      .getState()
      .settled()
      .then(() => recordSessionEnd(queryClient));
  }

  useEffect(() => {
    if (finished) recordEnd();
  });

  function leave() {
    recordEnd();
    store.getState().flush();
    tts.stop();
    onExit();
  }

  function next() {
    setPanel(null);
    const more = store.getState().next();
    if (!more && exhausted.current) setFinished(true);
    else if (!more) {
      // waiting for the prefetch: finish if nothing arrives
      store
        .getState()
        .settled()
        .then(() => loadMore?.() ?? [])
        .then((list) => {
          store.getState().append(list);
          if (store.getState().index >= store.getState().queue.length) setFinished(true);
        })
        .catch(() => setFinished(true));
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  const speak = () => {
    const text = q && speechText(q);
    if (text) tts.speak(text);
  };

  useHotkeys(
    {
      [ESC]: () => (panel ? setPanel(null) : leave()),
      ...(inResult && {
        [ENTER]: next,
        r: speak,
        ...(q?.prompt.audioText && {
          s: () => {
            useTtsRate.getState().cycle();
            speak();
          },
        }),
        f: () => setPanel((p) => (p === 'rule' ? null : 'rule')),
        e: () => store.getState().toggleEasy(),
        z: () => void store.getState().override(),
        h: toggleFurigana,
        '?': () => setPanel((p) => (p === 'help' ? null : 'help')),
      }),
    },
    { enabled: !finished },
  );
  useHotkeys({ [ENTER]: leave, [ESC]: leave }, { enabled: finished });

  if (finished) {
    return (
      <SessionFrame onExit={leave} progress={1} label={t.progress(state.answered, state.answered)}>
        <section className="flex flex-col items-center gap-4 pt-16 text-center" aria-live="polite">
          <h1 className="text-xl font-semibold">{state.answered === 0 ? t.empty : t.done.title}</h1>
          {state.answered > 0 && (
            <p className="text-hero font-semibold tabular-nums leading-none">
              {t.done.summary(state.right, state.answered)}
            </p>
          )}
          <Button onClick={leave} size="lg" className="mt-4">
            {t.done.back}{' '}
            <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
              ↵
            </Kbd>
          </Button>
          {state.answered > 0 && afterSession}
          <CelebrationHost />
        </section>
      </SessionFrame>
    );
  }
  if (!q) return null;

  const japanesePrompt = isJapanese(q.prompt.text);
  const shownKind = cur.shown?.kind;
  const inputState =
    shownKind === 'correct' ||
    shownKind === 'wrong' ||
    shownKind === 'near' ||
    shownKind === 'other'
      ? shownKind
      : shownKind === 'checking'
        ? 'checking'
        : 'idle';
  const canOverride =
    inResult &&
    !cur.overridden &&
    shownKind !== 'checking' &&
    (shownKind !== 'correct' || cur.shown?.secondTry === true);

  return (
    <SessionFrame
      onExit={leave}
      progress={shownTotal === 0 ? 0 : state.answered / shownTotal}
      label={t.progress(state.answered, shownTotal)}
      // every key keeps its slot in both phases – keys never move (no layout shift)
      footer={
        <>
          {inResult && (
            <PhoneActions
              onNext={next}
              onReplay={speak}
              onRule={
                q.rules.length > 0
                  ? () => setPanel((p) => (p === 'rule' ? null : 'rule'))
                  : undefined
              }
              onEasy={cur.sync === 'deferred' ? () => store.getState().toggleEasy() : undefined}
              easy={cur.easy}
              onOverride={canOverride ? () => void store.getState().override() : undefined}
            />
          )}
          <footer className="hidden flex-wrap justify-center gap-x-5 gap-y-2 px-4 pt-8 pb-6 text-xs text-muted-foreground sm:flex">
            <Slot show keys="Esc" label={t.keys.exit} />
            <Slot show={inResult} keys="R" label={t.keys.replay} />
            <Slot show={inResult && !!q.prompt.audioText} keys="S" label={t.keys.speed} />
            <Slot show={inResult && q.rules.length > 0} keys="F" label={t.keys.rule} />
            <Slot show={inResult && cur.sync === 'deferred'} keys="E" label={t.keys.easy} />
            <Slot show={inResult} keys="H" label={t.keys.furigana} />
            <Slot show={canOverride} keys="Z" label={t.keys.override} />
            <Slot show={inResult} keys="?" label={t.keys.help} />
            <span className="w-24">
              {inResult ? (
                <Shortcut keys="↵" label={t.keys.next} />
              ) : q.inputMode === 'choice' ? (
                <Shortcut keys="1–4" label={t.keys.choose} />
              ) : (
                <Shortcut keys="↵" label={t.keys.submit} />
              )}
            </span>
          </footer>
        </>
      }
    >
      <div
        key={cur.token}
        className="flex w-full flex-col items-center gap-3"
        style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
      >
        <StudyCard
          text={q.prompt.text || <PlayButton onPlay={speak} />}
          japanese={japanesePrompt}
          study={japanesePrompt && [...q.prompt.text].length <= 6}
        />
        <p className="h-6 font-semibold text-matcha-ink">{cardTypeLabel(q)}</p>
        <p className="min-h-7 text-center text-base">
          {q.prompt.sub &&
            (isJapanese(q.prompt.sub) ? <JapaneseText>{q.prompt.sub}</JapaneseText> : q.prompt.sub)}
        </p>

        {q.inputMode === 'choice' ? (
          <ChoiceList
            choices={q.choices ?? []}
            chosen={cur.chosen}
            correct={inResult ? correctChoice(q) : null}
            onChoose={(i) => store.getState().choose(i)}
            disabled={inResult}
            label={t.choicesLabel}
          />
        ) : (
          <AnswerInput
            inputRef={inputRef}
            mode={q.inputMode}
            value={cur.input}
            onChange={(v) => store.getState().setInput(v)}
            onSubmit={(v) => store.getState().submit(v)}
            onInvalid={(r) => store.getState().invalid(r)}
            onEmptySubmit={q.prompt.audioText ? speak : undefined}
            state={inputState}
            readOnly={inResult}
            nudgeKey={cur.nudge}
            label={t.inputLabel[q.inputMode]}
          />
        )}

        <ResultArea question={q} store={store} />
      </div>

      {panel === 'rule' && <RulePanel rules={q.rules} onClose={() => setPanel(null)} />}
      {panel === 'help' && <HelpPanel onClose={() => setPanel(null)} />}
    </SessionFrame>
  );
}

/**
 * Phones have no shortcut keys: after grading, a row of small actions and the 56px main button,
 * held at the bottom of the screen – above the on-screen keyboard (design.md §5.3).
 */
function PhoneActions({
  onNext,
  onReplay,
  onRule,
  onEasy,
  easy,
  onOverride,
}: {
  onNext: () => void;
  onReplay: () => void;
  onRule?: () => void;
  onEasy?: () => void;
  easy: boolean;
  onOverride?: () => void;
}) {
  const small = 'h-11 rounded-md bg-card px-2 text-sm font-semibold shadow-small';
  return (
    <div className="sticky bottom-0 z-10 flex flex-col gap-2 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className={small} onClick={onReplay}>
          {t.buttons.replay}
        </button>
        {onRule ? (
          <button type="button" className={cn(small, 'bg-fuji-bg text-fuji-ink')} onClick={onRule}>
            {t.buttons.rule}
          </button>
        ) : (
          <span />
        )}
        {onOverride ? (
          <button type="button" className={small} onClick={onOverride}>
            {t.buttons.override}
          </button>
        ) : onEasy ? (
          <button
            type="button"
            aria-pressed={easy}
            className={cn(small, easy && 'bg-matcha-bg text-matcha-ink')}
            onClick={onEasy}
          >
            {t.buttons.easy}
          </button>
        ) : (
          <span />
        )}
      </div>
      <Button className="h-14 w-full text-lg font-bold" onClick={onNext}>
        {t.buttons.next}
      </Button>
    </div>
  );
}

function Slot({ show, keys, label }: { show: boolean; keys: string; label: string }) {
  return (
    <span className={show ? undefined : 'invisible'} aria-hidden={!show || undefined}>
      <Shortcut keys={keys} label={label} />
    </span>
  );
}

function SessionFrame({
  onExit,
  progress,
  label,
  footer,
  children,
}: {
  onExit: () => void;
  progress: number;
  label: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onExit}
          aria-label={`${t.exit} (Esc)`}
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md bg-card px-3 text-muted-foreground shadow-small hover:text-foreground"
        >
          <span aria-hidden="true">✕</span>
          <Kbd className="hidden sm:inline-flex">Esc</Kbd>
        </button>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="h-full origin-left rounded-full bg-matcha transition-transform duration-[var(--dur-base)]"
            style={{ transform: `scaleX(${Math.min(1, progress)})` }}
          />
        </div>
        <span className="w-16 text-right text-sm font-semibold tabular-nums text-matcha-ink">
          {label}
        </span>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center px-4 pt-4 sm:pt-10">
        {children}
      </main>
      {footer}
    </div>
  );
}

/** Listening prompt: play button + speed (fixed size, so changing the speed never moves anything). */
function PlayButton({ onPlay }: { onPlay: () => void }) {
  const { rate, setRate } = useTtsRate();
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onPlay}
        className="flex min-h-11 items-center gap-2 rounded-md bg-card px-5 text-base font-semibold text-matcha-ink shadow-small"
      >
        ▶ {t.play} <Kbd>R</Kbd>
      </button>
      <fieldset className="flex items-center gap-1 text-sm" aria-label={t.keys.speed}>
        {TTS_RATES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === rate}
            onClick={() => {
              setRate(r);
              onPlay();
            }}
            className={cn(
              'min-h-11 w-14 rounded-md tabular-nums',
              r === rate ? 'bg-matcha-bg font-semibold text-matcha-ink' : 'text-muted-foreground',
            )}
          >
            {formatRate(r)}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** Always the same height: answering, near, checking and result all fit (no layout shift). */
function ResultArea({ question, store }: { question: QuestionDto; store: SessionStore }) {
  const cur = useStore(store, (s) => s.current);
  const lateCorrection = useStore(store, (s) => s.lateCorrection);
  const saveError = useStore(store, (s) => s.saveError);
  const shown = cur.shown;
  const lines: React.ReactNode[] = [];

  if (cur.notice === 'kanji-in-kana') lines.push(t.result.kanjiInKana);
  if (shown?.kind === 'checking') lines.push(t.result.checking);
  if (shown?.kind === 'other') {
    lines.push(t.result.other[shown.hint ?? ''] ?? t.result.other.default);
  }
  if (shown?.kind === 'near' && cur.phase === 'retry') {
    const type = shown.errorType ? t.errorType[shown.errorType] : undefined;
    lines.push(
      <>
        <strong className="font-semibold">{t.result.near}</strong>
        {type && ` – ${type}`}. {t.result.retry}
      </>,
    );
    if (shown.hint && shown.errorType === 'grammar-near') lines.push(shown.hint);
  }
  if (cur.phase === 'result' && (shown?.kind === 'correct' || shown?.kind === 'wrong')) {
    const accepted = cur.outcome?.accepted ?? question.check.accepted;
    if (cur.overridden) {
      lines.push(<strong className="font-semibold">{t.result.overridden}</strong>);
    } else if (shown.kind === 'correct') {
      lines.push(
        <>
          <strong className="font-semibold">
            {shown.secondTry ? t.result.secondTry : t.result.correct}
          </strong>
          {cur.easy && ` · ${t.result.easy}`}
          {question.inputMode !== 'choice' && accepted.length > 1 && (
            <span className="text-muted-foreground">
              {' · '}
              <JapaneseText>{accepted.join(' / ')}</JapaneseText>
            </span>
          )}
        </>,
      );
    } else {
      lines.push(
        <>
          <strong className="font-semibold">{t.result.wrong}</strong>
          {' · '}
          {t.result.answer}:{' '}
          {isJapanese(accepted[0] ?? '') ? (
            <JapaneseText>{accepted.join(' / ')}</JapaneseText>
          ) : (
            accepted.join(' / ')
          )}
        </>,
      );
    }
    const kanjiFoundations = (cur.outcome?.foundations ?? [])
      .filter((id) => id.startsWith('k:'))
      .map((id) => id.slice(2));
    if (kanjiFoundations.length > 0) {
      lines.push(
        <>
          {t.result.foundations}: <JapaneseText>{kanjiFoundations.join('、')}</JapaneseText>
        </>,
      );
    }
  }
  if (shown?.otherWord && cur.given) {
    lines.push(<JapaneseText>{t.result.otherWord(cur.given, shown.otherWord)}</JapaneseText>);
  }
  if (cur.phase === 'result' && question.rules[0]) {
    lines.push(
      <span className="text-muted-foreground">
        {t.result.rule}: {question.rules[0].title}
      </span>,
    );
  }
  if (cur.corrected) lines.push(<span className="text-primary">{t.result.corrected}</span>);
  if (lateCorrection) lines.push(<span className="text-primary">{t.result.lateCorrection}</span>);
  if (saveError) lines.push(<span className="text-primary">⚠ {t.result.saveError}</span>);

  return (
    <div
      aria-live="polite"
      data-testid="result"
      className="flex min-h-28 w-full max-w-[480px] flex-col items-center gap-1 text-center text-sm"
    >
      {lines.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines are rebuilt on every render
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

function RulePanel({ rules, onClose }: { rules: QuestionDto['rules']; onClose: () => void }) {
  const id = rules[0]?.id;
  const rule = useQuery({
    queryKey: ['rules', id],
    queryFn: () => getRuleDetail(id ?? ''),
    enabled: !!id,
  });
  if (!id) return null;
  return (
    <Overlay label={rules[0]?.title ?? ''} onClose={onClose}>
      <h2 className="text-lg font-semibold">{rules[0]?.title}</h2>
      <p className="mt-2 whitespace-pre-line">
        {rule.data?.rule?.explanationVi ?? t.rulePanel.loading}
      </p>
      <Link
        to={ROUTES.rule(id)}
        className="mt-3 inline-block text-primary underline-offset-4 hover:underline"
      >
        {t.rulePanel.open}
      </Link>
    </Overlay>
  );
}

const HELP_KEYS: [string, string][] = [
  ['↵', `${t.keys.submit} / ${t.keys.next}`],
  ['R', t.keys.replay],
  ['S', t.keys.speed],
  ['F', t.keys.rule],
  ['E', t.keys.easy],
  ['Z', t.keys.override],
  ['H', t.keys.furigana],
  ['1–4', t.keys.choose],
  ['Esc', t.keys.exit],
];

function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
    <Overlay label={t.help.title} onClose={onClose}>
      <h2 className="text-lg font-semibold">{t.help.title}</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {HELP_KEYS.map(([key, label]) => (
          <div key={key} className="contents">
            <dt>
              <Kbd>{key}</Kbd>
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
    </Overlay>
  );
}

/** Panel over the bottom of the screen – opening it never moves the question. */
function Overlay({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 mx-auto max-h-[60dvh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-card p-6 shadow-[0_-6px_24px_rgb(120_80_60/0.12)]',
      )}
      style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
    >
      {children}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-3 flex min-h-11 items-center gap-2 px-2 text-sm text-muted-foreground"
      >
        {t.help.close} <Kbd>Esc</Kbd>
      </button>
    </section>
  );
}
