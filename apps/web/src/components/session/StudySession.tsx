/**
 * One question per screen (design.md §5.3): study card, answer box, a result area that always
 * keeps its space, and a row of actions with their keys. Used by Review and by the quiz after a lesson.
 *
 * Keys (frontend-dev skill, two phases):
 * - answering: only Enter (submit, handled by the box) and Esc (leave) – letters are for typing;
 *   choice questions take 1–4.
 * - result: Enter next · R listen · A read aloud on/off · S speed · F tip · E easy · Z "Tôi đúng" ·
 *   H furigana · ? keys · Esc.
 * - listening cards: Enter on the empty box plays the sentence again (answering phase).
 * A double or held Enter never skips a wrong answer, uses up the retry of a near one or closes the
 * end screen: those need a key press of their own.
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
import { Pill } from '@/components/common/Pill';
import { StudyCard } from '@/components/common/StudyCard';
import { TYPE_FLAVOR } from '@/components/common/tone';
import { SpeakerIcon } from '@/components/item/ItemView';
import { CelebrationHost } from '@/components/streak/CelebrationHost';
import { recordSessionEnd } from '@/components/streak/celebration';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { useJustShown } from '@/lib/just-shown';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { useTtsAuto } from '@/lib/tts-auto';
import { formatRate, TTS_RATES, useTtsRate } from '@/lib/tts-rate';
import { cn } from '@/lib/utils';
import { getRuleDetail, type SessionApi, sessionApi } from './api';
import { Overlay } from './Overlay';
import {
  cardTypeLabel,
  correctChoice,
  isJapanese,
  shownChoice,
  shownPrompt,
  speechText,
} from './question-text';
import { SessionHeader } from './SessionHeader';
import { SessionSummary } from './SessionSummary';
import { createSessionStore, currentRun, type Mode, type SessionStore } from './session-store';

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
  const shownTotal = Math.max(
    (total ?? 0) - state.skipped.length,
    state.answered + remaining - (inResult ? 1 : 0),
  );

  const justShown = useJustShown(`${cur.token}|${cur.phase}|${cur.shown?.kind}`);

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

  // the Japanese is read aloud once the answer is graded (specs.md S12)
  const auto = useTtsAuto((s) => s.auto);
  const verdict = cur.shown?.kind === 'correct' || cur.shown?.kind === 'wrong';
  const readFor = useRef(0);
  useEffect(() => {
    if (!q || !inResult || !verdict || readFor.current === cur.token) return;
    readFor.current = cur.token;
    const text = speechText(q);
    if (auto && text) tts.speak(text);
  }, [q, inResult, verdict, cur.token, auto]);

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
    tts.stop(); // the word before must not be heard over the next question
    goOn(store.getState().next());
  }

  /** `more` = there is a question on screen now. */
  function goOn(more: boolean) {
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

  /** Enter on a result: not while it is being graded, nor a wrong answer not seen yet. */
  function nextByKey(event: KeyboardEvent) {
    const waiting = cur.shown?.kind === 'checking' && cur.sync !== 'error';
    if (event.repeat || waiting || (cur.shown?.kind !== 'correct' && justShown())) return;
    next();
  }

  const speak = () => {
    const text = q && speechText(q);
    if (text) tts.speak(text);
  };

  const skipListening = () => {
    tts.stop();
    goOn(store.getState().skipListening());
  };

  const cycleSpeed = () => {
    useTtsRate.getState().cycle();
    speak();
  };
  const toggleRule = () => setPanel((p) => (p === 'rule' ? null : 'rule'));
  const toggleHelp = () => setPanel((p) => (p === 'help' ? null : 'help'));

  useHotkeys(
    {
      [ESC]: () => (panel ? setPanel(null) : leave()),
      ...(inResult && {
        [ENTER]: nextByKey,
        r: speak,
        ...(q?.prompt.audioText && {
          s: cycleSpeed,
        }),
        f: toggleRule,
        e: () => store.getState().toggleEasy(),
        z: () => void store.getState().override(),
        a: toggleAuto,
        h: toggleFurigana,
        '?': toggleHelp,
      }),
    },
    { enabled: !finished },
  );

  if (finished) {
    return (
      <SessionFrame onExit={leave} progress={1} label={t.progress(state.answered, state.answered)}>
        <SessionSummary state={state} onLeave={leave}>
          {state.answered > 0 && afterSession}
        </SessionSummary>
        <CelebrationHost />
      </SessionFrame>
    );
  }
  if (!q) {
    // the last questions were quicker than the next ones
    return (
      <SessionFrame
        onExit={leave}
        progress={shownTotal === 0 ? 0 : state.answered / shownTotal}
        label={t.progress(state.answered, shownTotal)}
      >
        {null}
      </SessionFrame>
    );
  }

  const prompt = shownPrompt(q);
  const japanesePrompt = isJapanese(prompt.text);
  const choice = q.inputMode === 'choice';
  const listening = !!q.prompt.audioText;
  const silent = listening && !tts.isAvailable() ? t.noVoice : undefined;
  const line = prompt.sub ?? (inResult ? prompt.after : silent);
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
      run={currentRun(state.results)}
      footer={
        inResult && (
          <PhoneActions
            onNext={next}
            onReplay={speak}
            onRule={q.rules.length > 0 ? toggleRule : undefined}
            onEasy={cur.sync === 'deferred' ? () => store.getState().toggleEasy() : undefined}
            easy={cur.easy}
            onOverride={canOverride ? () => void store.getState().override() : undefined}
          />
        )
      }
    >
      <div
        key={cur.token}
        className={cn(
          'flex w-full flex-col items-center gap-3',
          // a low window: the answers stand next to the card, nothing to scroll
          choice && 'low:grid low:grid-cols-2 low:items-start low:gap-x-6',
          // wide: the question on the left, everything to answer it on the right
          'split:grid split:grid-cols-2 split:grid-rows-[1fr_auto] split:items-stretch split:gap-x-10 split:gap-y-4',
        )}
        style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
      >
        <div className="flex w-full flex-col gap-3 split:row-span-2">
          <StudyCard
            text={prompt.text || <PlayButton onPlay={speak} />}
            japanese={japanesePrompt}
            study={japanesePrompt && [...prompt.text].length <= 6}
            className={choice ? CHOICE_CARD : undefined}
            labels={<ItemLabels itemId={q.itemId} level={q.level ?? null} />}
            asking={cardTypeLabel(q)}
          />
          <p
            className={cn(
              'min-h-7.5 text-center text-base leading-7',
              // never a line for this question: only the wide layout keeps the room
              choice && !prompt.sub && !prompt.after && 'hidden split:block',
            )}
          >
            {line && (isJapanese(line) ? <JapaneseText>{line}</JapaneseText> : line)}
          </p>
        </div>

        {/* starts at a fixed height: the box must not move when the result appears under it */}
        <div
          className={cn(
            'flex w-full flex-col items-center gap-3',
            choice ? 'split:pt-[min(9dvh,80px)]' : 'split:pt-[min(18dvh,150px)]',
          )}
        >
          {q.inputMode === 'choice' ? (
            <ChoiceList
              className="split:max-w-none"
              choices={(q.choices ?? []).map((c) => shownChoice(q, c))}
              chosen={cur.chosen}
              correct={inResult ? correctChoice(q) : null}
              onChoose={(i) => store.getState().choose(i)}
              disabled={inResult}
              label={t.choicesLabel}
            />
          ) : (
            <AnswerInput
              className="split:max-w-none"
              inputRef={inputRef}
              mode={q.inputMode}
              value={cur.input}
              onChange={(v) => store.getState().setInput(v)}
              onSubmit={(v) => {
                // the second Enter of a double press must not use up the retry
                if (v === cur.firstAttempt && justShown()) return;
                store.getState().submit(v);
              }}
              onInvalid={(r) => store.getState().invalid(r)}
              onEmptySubmit={q.prompt.audioText ? speak : undefined}
              state={inputState}
              readOnly={inResult}
              nudgeKey={cur.nudge}
              label={t.inputLabel[q.inputMode]}
              submitLabel={t.buttons.submit}
            />
          )}

          <ResultArea question={q} store={store} />
        </div>

        {/* same height in both phases: nothing moves when the answer is graded */}
        <div className="hidden min-h-20 w-full flex-wrap items-center justify-center gap-1 text-sm sm:flex low:col-span-2 low:min-h-16 split:col-start-2 split:min-h-28 split:content-end split:gap-y-3 split:pb-10.5">
          {inResult ? (
            <>
              <KeyButton keys="R" label={t.keys.replay} onClick={speak} />
              {q.prompt.audioText && (
                <KeyButton keys="S" label={t.keys.speed} onClick={cycleSpeed} />
              )}
              {q.rules.length > 0 && (
                <KeyButton keys="F" label={t.keys.rule} onClick={toggleRule} />
              )}
              {cur.sync === 'deferred' && (
                <KeyButton
                  keys="E"
                  label={t.keys.easy}
                  pressed={cur.easy}
                  onClick={() => store.getState().toggleEasy()}
                />
              )}
              {canOverride && (
                <KeyButton
                  keys="Z"
                  label={t.keys.override}
                  onClick={() => void store.getState().override()}
                />
              )}
              <KeyButton keys="?" label={t.keys.help} onClick={toggleHelp} />
              <Button
                size="lg"
                className="ml-3 split:ml-0 split:h-14 split:basis-full"
                onClick={next}
              >
                {t.buttons.next} <Kbd>↵</Kbd>
              </Button>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              {q.inputMode === 'choice' ? (
                <Shortcut keys="1–4" label={t.keys.choose} />
              ) : (
                <Shortcut keys="↵" label={t.keys.submit} />
              )}
              {listening && cur.phase === 'answering' && (
                <SkipListening onSkip={skipListening} className="ml-5" />
              )}
            </span>
          )}
        </div>
      </div>
      {listening && cur.phase === 'answering' && (
        <SkipListening onSkip={skipListening} className="sm:hidden" />
      )}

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

/** No sound here (office, train): the listening cards wait for another session. */
function SkipListening({ onSkip, className }: { onSkip: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onSkip}
      className={cn(
        'tap text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground',
        className,
      )}
    >
      {t.skipListening}
    </button>
  );
}

/** One action of the result, clickable and with its key (desktop). */
function KeyButton({
  keys,
  label,
  pressed,
  onClick,
}: {
  keys: string;
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-muted-foreground transition-colors duration-[var(--dur-fast)] hover:bg-muted hover:text-foreground',
        pressed && 'bg-matcha-bg text-matcha-ink',
      )}
    >
      <Kbd>{keys}</Kbd> {label}
    </button>
  );
}

/** "kanji" "N4" on the study card, from the item's ID and level. */
function ItemLabels({ itemId, level }: { itemId: string; level: string | null }) {
  const type = ITEM_TYPE[itemId.slice(0, itemId.indexOf(':'))];
  return (
    <>
      {type && <Pill tone={TYPE_FLAVOR[type]}>{vi.item.type[type]}</Pill>}
      {level && <Pill>{level}</Pill>}
    </>
  );
}
const ITEM_TYPE: Record<string, string> = {
  k: 'kanji',
  v: 'vocab',
  g: 'grammar',
  r: 'rule',
  p: 'phrase',
  u: 'phrase',
  c: 'culture',
};

/** Choice cards are shorter: card, four answers and the result fit one screen. */
const CHOICE_CARD =
  '[--card-h:clamp(200px,27dvh,300px)] sm:[--card-h:clamp(220px,calc(100dvh-560px),300px)] low:[--card-h:clamp(240px,calc(100dvh-300px),340px)] split:[--card-h:clamp(400px,calc(100dvh-170px),600px)]';

const toggleAuto = () => {
  const { auto, setAuto } = useTtsAuto.getState();
  if (auto) tts.stop();
  setAuto(!auto);
};

/** Read aloud after each answer, on or off – one tap away for when the phone is not alone. */
function ReadAloudToggle() {
  const auto = useTtsAuto((s) => s.auto);
  return (
    <button
      type="button"
      aria-pressed={auto}
      aria-label={t.keys.auto}
      title={`${t.keys.auto} (A)`}
      onClick={toggleAuto}
      className={cn(
        '-ml-2 grid size-11 shrink-0 place-items-center rounded-md transition-colors duration-[var(--dur-fast)] hover:bg-muted',
        auto ? 'text-matcha-ink' : 'text-muted-foreground',
      )}
    >
      <SpeakerIcon off={!auto} />
    </button>
  );
}

/** From this many right answers in a row the run is worth showing. */
const RUN_FROM = 3;
/** The chip pops at 3, 5, 10, 20… – not at every answer, that would only distract. */
const runStep = (run: number) => (run < 5 ? RUN_FROM : run < 10 ? 5 : Math.floor(run / 10) * 10);

function SessionFrame({
  onExit,
  progress,
  label,
  run = 0,
  footer,
  children,
}: {
  onExit: () => void;
  progress: number;
  label: string;
  run?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SessionHeader
        onExit={onExit}
        progress={progress}
        label={label}
        aside={<ReadAloudToggle />}
        className="split:max-w-6xl"
      >
        {run >= RUN_FROM && (
          <Pill key={runStep(run)} tone="kihada" className="pop-in">
            {t.run(run)}
          </Pill>
        )}
      </SessionHeader>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 pt-3 sm:justify-center sm:pt-2 sm:pb-6 low:pt-0 low:pb-1 split:max-w-6xl">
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
  const ref = useRef<HTMLDivElement>(null);
  const cur = useStore(store, (s) => s.current);
  const graded = cur.phase === 'result';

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
    const [answer = '', ...others] = accepted;
    // the word itself big, other accepted spellings small: some of them are rare
    const word = (
      <span key="answer" className="text-2xl leading-snug font-semibold">
        {isJapanese(answer) ? (
          <JapaneseText study={[...answer].length <= 6}>{answer}</JapaneseText>
        ) : (
          answer
        )}
        {others.length > 0 && (
          <span className="text-base font-normal text-muted-foreground">
            {' / '}
            <JapaneseText>{others.join(' / ')}</JapaneseText>
          </span>
        )}
      </span>
    );
    // heard, or typed in hiragana: how the word is written (エレベーター) has not been on screen yet
    const unseen =
      !!question.prompt.audioText ||
      (question.cardType === 'vocab-recall' && question.inputMode === 'kana');
    if (cur.overridden) {
      lines.push(<strong className="font-semibold">{t.result.overridden}</strong>);
    } else if (shown.kind === 'correct') {
      lines.push(
        <>
          <strong className="font-semibold">
            {shown.secondTry ? t.result.secondTry : t.result.correct}
          </strong>
          {cur.easy && ` · ${t.result.easy}`}
          {question.inputMode !== 'choice' && accepted.length > 1 && !unseen && (
            <span className="text-muted-foreground">
              {' · '}
              <JapaneseText>{accepted.join(' / ')}</JapaneseText>
            </span>
          )}
        </>,
      );
      if (unseen) lines.push(word);
    } else if (question.inputMode === 'choice') {
      // the right row already has its ○
      lines.push(
        <>
          <strong className="font-semibold">{t.result.wrong}</strong>
          <span className="sr-only">
            {' · '}
            {t.result.answer}: {accepted.join(' / ')}
          </span>
        </>,
      );
    } else {
      lines.push(
        <>
          <strong className="font-semibold">{t.result.wrong}</strong>
          {' · '}
          {t.result.answer}:
        </>,
        word,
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
  // a tip card already says its tip above
  if (cur.phase === 'result' && question.rules[0] && question.cardType !== 'rule-question') {
    lines.push(
      <span className="text-muted-foreground">
        {t.result.rule}: {question.rules[0].title}
      </span>,
    );
  }
  if (cur.corrected) lines.push(<span className="text-primary">{t.result.corrected}</span>);
  if (lateCorrection) lines.push(<span className="text-primary">{t.result.lateCorrection}</span>);
  if (saveError) lines.push(<span className="text-primary">⚠ {t.result.saveError}</span>);

  // small phones: the buttons held at the bottom would cover it. Does nothing where it already shows.
  // Again when lines are added: the answer of a sentence only comes back from the server.
  const count = graded ? lines.length : 0;
  useEffect(() => {
    if (count === 0) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [count]);

  return (
    <div
      ref={ref}
      aria-live="polite"
      data-testid="result"
      className={cn(
        'flex w-full max-w-xl scroll-mb-36 flex-col items-center gap-1 text-center sm:scroll-mb-0',
        question.inputMode === 'choice' ? 'min-h-14' : 'min-h-28',
      )}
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
  ['A', t.keys.auto],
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
