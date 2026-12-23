/**
 * A periodic test (design.md §5.5 "Test trắc nghiệm", specs.md S10.2): like Review, one question
 * in the middle, 4 numbered options, a small countdown top right (Yamabuki under 20% of the time).
 * No ○△× per question – everything is graded on hand-in, like the real exam.
 *
 * Keys: 1–4 choose · ← → / Enter move · M mark for review · N hand in · Esc leave (the paper stays
 * open and can be resumed). In the hand-in dialog: Enter hand in, Esc keep going.
 * JLPT mocks (specs.md S19 "Chi tiết (h)"): passage above the question, R plays a listening script
 * once; the result adds the score estimate against the sectional minimums and the pass mark.
 */
import type { TestPaper, TestQuestion, TestResponse, TestResult } from '@nihongo/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { ChoiceList } from '@/components/common/ChoiceList';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { testsApi } from '@/components/tests/api';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { cn } from '@/lib/utils';
import {
  choiceLabels,
  ListeningPanel,
  PassageBlock,
  playScript,
  QuestionLine,
  ScriptText,
} from '../components/JlptQuestion';

const t = vi.tests;
const CAUTION_SHARE = 0.2;
const ENTER = 'Enter';
const ESC = 'Escape';
const LEFT = 'ArrowLeft';
const RIGHT = 'ArrowRight';

export function TestPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['tests', id],
    queryFn: () => testsApi.get(id),
    retry: false,
    // the paper is edited locally while answering; never refetch it under the user
    staleTime: Number.POSITIVE_INFINITY,
  });

  const done = (res: TestResponse) => {
    queryClient.setQueryData(['tests', id], res);
    void queryClient.invalidateQueries({ queryKey: ['tests', 'due'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['stats'] });
  };

  if (query.isPending) return <div className="min-h-dvh" />;
  if (query.isError) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 p-6">
        <p className="text-destructive">⚠ {t.loadError}</p>
        <Button variant="outline" onClick={() => query.refetch()}>
          {vi.health.retry}
        </Button>
      </main>
    );
  }
  return query.data.status === 'open' ? (
    <TestRunner paper={query.data.paper} onDone={done} />
  ) : (
    <TestResultView result={query.data.result} />
  );
}

// --- answering ---------------------------------------------------------------------------------

function useCountdown(deadline: string | null, onZero: () => void) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  const onZeroRef = useRef(onZero);
  onZeroRef.current = onZero;
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const left = deadline ? Math.max(0, Date.parse(deadline) - now) : null;
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      onZeroRef.current();
    }
  }, [left]);
  return left;
}

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function TestRunner({ paper, onDone }: { paper: TestPaper; onDone: (r: TestResponse) => void }) {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState(paper.questions);
  const [index, setIndex] = useState(() => {
    // resume at the first unanswered question
    return Math.max(
      0,
      paper.questions.findIndex((q) => q.choice === null),
    );
  });
  const [confirming, setConfirming] = useState(false);
  const [handingIn, setHandingIn] = useState(false);
  // listening scripts are played once each, like the real test
  const [played, setPlayed] = useState<ReadonlySet<number>>(new Set());
  const [playing, setPlaying] = useState<number | null>(null);
  const exitTo =
    paper.kind === 'mini_mock' || paper.kind === 'full_mock' ? ROUTES.mock : ROUTES.dashboard;
  const shownAt = useRef(Date.now());
  const pending = useRef<Promise<unknown>[]>([]);

  const q = questions[index] as TestQuestion;
  const total = questions.length;
  const unanswered = questions.filter((x) => x.choice === null).length;
  const limitMs = paper.deadline ? Date.parse(paper.deadline) - Date.parse(paper.startedAt) : 0;

  function send(position: number, body: { choice?: number; flagged?: boolean }) {
    const durationMs = Date.now() - shownAt.current;
    shownAt.current = Date.now();
    const p = testsApi.answer(paper.id, { position, ...body, durationMs }).catch(() => handIn()); // time up on the server → it handed in; show the result
    pending.current.push(p);
  }

  function choose(choice: number) {
    setQuestions((list) => list.map((x, i) => (i === index ? { ...x, choice } : x)));
    send(q.position, { choice });
  }

  function toggleFlag() {
    const flagged = !q.flagged;
    setQuestions((list) => list.map((x, i) => (i === index ? { ...x, flagged } : x)));
    send(q.position, { flagged });
  }

  const go = (to: number) => {
    shownAt.current = Date.now();
    if (playing !== null) {
      tts.stop();
      setPlaying(null);
    }
    setIndex(Math.min(total - 1, Math.max(0, to)));
  };

  function play() {
    if (!q.script || played.has(q.position) || playing !== null) return;
    const position = q.position;
    setPlayed((set) => new Set(set).add(position));
    setPlaying(position);
    playScript(q, () => setPlaying((p) => (p === position ? null : p)));
  }

  async function handIn() {
    if (handingIn) return;
    setHandingIn(true);
    await Promise.allSettled(pending.current);
    try {
      onDone(await testsApi.finish(paper.id));
    } catch {
      setHandingIn(false);
    }
  }

  const left = useCountdown(paper.deadline, () => void handIn());
  const caution = left !== null && limitMs > 0 && left < limitMs * CAUTION_SHARE;

  useHotkeys(
    confirming
      ? { [ENTER]: () => void handIn(), [ESC]: () => setConfirming(false) }
      : {
          [ESC]: () => navigate(exitTo),
          [LEFT]: () => go(index - 1),
          [RIGHT]: () => go(index + 1),
          [ENTER]: () => (index < total - 1 ? go(index + 1) : setConfirming(true)),
          m: toggleFlag,
          n: () => setConfirming(true),
          r: play,
        },
    { enabled: !handingIn },
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(exitTo)}
          aria-label={`${t.exit} (Esc)`}
          className="flex min-h-11 items-center gap-2 rounded-md px-2 text-muted-foreground hover:text-foreground"
        >
          <span aria-hidden="true">✕</span>
          <Kbd className="hidden sm:inline-flex">Esc</Kbd>
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-sm bg-border" aria-hidden="true">
          <div
            className="h-full origin-left bg-matcha transition-transform duration-[var(--dur-base)]"
            style={{ transform: `scaleX(${(total - unanswered) / total})` }}
          />
        </div>
        <span className="w-14 text-right text-sm tabular-nums text-muted-foreground">
          {t.progress(index + 1, total)}
        </span>
        {left !== null && (
          <span
            className={cn(
              'w-14 text-right text-sm tabular-nums',
              caution ? 'font-semibold text-kihada-ink' : 'text-muted-foreground',
            )}
            role="timer"
            aria-label={t.timeLeft}
          >
            {mmss(left)}
          </span>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 pt-6 sm:pt-12">
        <p className="min-h-5 text-center text-sm text-muted-foreground">
          {q.section && <span lang="ja">{q.section} · </span>}
          {q.listening && <span lang="ja">{q.listening} · </span>}
          {t.questionType[q.questionType]}
          {q.flagged && ` · ⚑ ${t.flagged}`}
        </p>
        {q.passage && <PassageBlock passage={q.passage} className="max-h-[45vh]" />}
        {q.prompt ? <Prompt question={q} /> : <QuestionLine question={q} />}
        <ListeningPanel
          question={q}
          played={played.has(q.position)}
          playing={playing === q.position}
          onPlay={play}
        />
        <ChoiceList
          key={q.position}
          choices={choiceLabels(q)}
          chosen={q.choice}
          correct={null}
          onChoose={choose}
          disabled={handingIn || confirming}
          label={t.choicesLabel}
          lang={q.spokenChoices ? undefined : 'ja'}
        />
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={toggleFlag}>
            ⚑ {t.flag} <Kbd>M</Kbd>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            {t.finish} <Kbd>N</Kbd>
          </Button>
        </div>
      </main>

      <footer className="hidden flex-wrap justify-center gap-x-5 gap-y-2 px-4 pt-8 pb-6 text-xs text-muted-foreground sm:flex">
        <Shortcut keys="1–4" label={t.choose} />
        <Shortcut keys="←" label={t.prev} />
        <Shortcut keys="→ ↵" label={t.next} />
        <Shortcut keys="M" label={t.flag} />
        <Shortcut keys="N" label={t.finish} />
        {paper.questions.some((x) => x.script) && <Shortcut keys="R" label={t.jlpt.listen} />}
        <Shortcut keys="Esc" label={t.exit} />
      </footer>

      {confirming && (
        <section
          role="dialog"
          aria-label={t.confirm.title}
          className="fixed inset-x-0 bottom-0 z-20 border-t bg-card px-4 py-6 sm:px-6"
        >
          <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-4">
            <div className="flex-1">
              <h2 className="font-semibold">{t.confirm.title}</h2>
              {unanswered > 0 && (
                <p className="text-sm text-muted-foreground">{t.confirm.unanswered(unanswered)}</p>
              )}
            </div>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {t.confirm.cancel} <Kbd>Esc</Kbd>
            </Button>
            <Button onClick={() => void handIn()} disabled={handingIn}>
              {t.confirm.ok}{' '}
              <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
                ↵
              </Kbd>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

/** Sentence with the asked word underlined, or the word alone (no sentence). */
function Prompt({ question, small = false }: { question: TestQuestion; small?: boolean }) {
  if (!question.prompt) return null;
  const { before, target, after, sentenceId } = question.prompt;
  const underline = <span className="underline decoration-2 underline-offset-[6px]">{target}</span>;
  if (!sentenceId) {
    return (
      <p
        lang="ja"
        className={cn(
          'font-study leading-tight',
          small ? 'text-2xl' : 'flex min-h-28 items-center text-study-word',
        )}
      >
        {underline}
      </p>
    );
  }
  return (
    <div className={cn('flex flex-col gap-1', !small && 'min-h-28 items-center text-center')}>
      <p lang="ja" className={cn('leading-[2.1]', small ? 'text-lg' : 'text-2xl')}>
        {before}
        {underline}
        {after}
      </p>
      <p className="text-xs text-muted-foreground">{t.source(sentenceId)}</p>
    </div>
  );
}

// --- result ------------------------------------------------------------------------------------

/** Mocks: estimated score per scored section vs its minimum, total vs the pass mark. */
function EstimateCard({ estimate }: { estimate: NonNullable<TestResult['score']['jlpt']> }) {
  const e = t.jlpt.estimate;
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-card px-5 py-4 shadow-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">{e.title(estimate.level)}</h2>
        <span className="text-lg font-bold">{estimate.passed ? e.passed : e.failed}</span>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[1fr_auto]">
        {estimate.sections.map((s) => (
          <div key={s.key} className="contents">
            <dt lang="ja">{s.label}</dt>
            <dd className="tabular-nums sm:text-right">
              {e.section(s.score, s.max, s.minimum)}
              {!s.passed && <span className="text-kihada-ink"> · {e.belowMinimum}</span>}
            </dd>
          </div>
        ))}
        <dt className="font-semibold">∑</dt>
        <dd className="font-semibold tabular-nums sm:text-right">
          {e.total(estimate.score, estimate.max, estimate.pass)}
        </dd>
      </dl>
      <p className="text-xs text-muted-foreground">
        {e.note}
        {estimate.mini && ` ${e.mini}`}
      </p>
    </section>
  );
}

function TestResultView({ result }: { result: TestResult }) {
  const navigate = useNavigate();
  const r = t.result;
  const isMock = result.kind === 'mini_mock' || result.kind === 'full_mock';
  // any wrong answer means something to review – its card may already have been due (S10.1)
  // mocks ask words not learned yet: only cards actually made due are worth a review session
  const toReview = isMock ? result.madeDue > 0 : result.score.correct < result.score.total;
  const shown = result.questions.filter((q) => !q.correct || q.flagged);

  const backTo = isMock ? ROUTES.mock : ROUTES.dashboard;
  useHotkeys({
    [ENTER]: () => navigate(toReview ? ROUTES.review : backTo),
    [ESC]: () => navigate(backTo),
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2 rounded-xl bg-kihada-bg p-5 text-kihada-ink sm:p-8">
        <h1 className="text-xl font-bold">
          {t.kind[result.kind]}
          {result.jlptLevel && ` ${result.jlptLevel}`} · {r.title}
        </h1>
        <p className="text-hero font-semibold tabular-nums leading-none" aria-live="polite">
          {r.total(result.score.correct, result.score.total)}
        </p>
      </header>

      {result.score.jlpt && <EstimateCard estimate={result.score.jlpt} />}

      <section className="flex flex-col rounded-lg bg-card px-5 py-2 shadow-soft">
        {result.score.parts.map((p) => (
          <AccuracyRow
            key={p.questionType}
            label={
              isMock ? p.questionType : `${p.questionType} · ${t.questionType[p.questionType]}`
            }
            correct={p.correct}
            answers={p.total}
          />
        ))}
      </section>

      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {isMock
            ? result.madeDue > 0
              ? r.madeDue(result.madeDue)
              : t.jlpt.estimate.noCards
            : !toReview
              ? r.allRight
              : result.madeDue > 0
                ? r.madeDue(result.madeDue)
                : r.alreadyDue}
        </p>
        <div className="flex flex-wrap gap-3">
          {toReview && (
            <Button size="lg" onClick={() => navigate(ROUTES.review)}>
              {r.review}{' '}
              <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
                ↵
              </Kbd>
            </Button>
          )}
          <Button
            size="lg"
            variant={toReview ? 'ghost' : 'default'}
            onClick={() => navigate(backTo)}
          >
            {isMock ? t.jlpt.estimate.back : r.back} <Kbd>{toReview ? 'Esc' : '↵'}</Kbd>
          </Button>
        </div>
      </div>

      {shown.length > 0 && (
        <section className="flex flex-col">
          <h2 className="mb-1 border-b pb-2 text-sm text-muted-foreground">{r.wrongList}</h2>
          {shown.map((q) => (
            <article key={q.position} className="flex flex-col gap-2 border-b py-4 last:border-b-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-xs text-muted-foreground">
                  {q.position + 1}. {t.questionType[q.questionType]}
                  {q.flagged && ` · ⚑ ${t.flagged}`}
                </span>
                <span className="text-sm">{q.correct ? vi.grade.correct : vi.grade.wrong}</span>
              </div>
              {q.passage && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">
                    {q.passage.title ?? vi.contentReview.fields.text}
                  </summary>
                  <PassageBlock passage={q.passage} className="mt-2 shadow-none" />
                </details>
              )}
              {q.prompt ? <Prompt question={q} small /> : <QuestionLine question={q} small />}
              {q.script && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">
                    {t.jlpt.script}
                  </summary>
                  <div className="mt-2">
                    <ScriptText question={q} />
                  </div>
                </details>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">{r.yours}</dt>
                <dd lang="ja">{q.choice === null ? r.none : q.choices[q.choice]}</dd>
                <dt className="text-muted-foreground">{r.right}</dt>
                <dd lang="ja" className="font-semibold">
                  {q.choices[q.answer]}
                </dd>
              </dl>
              {q.explanationVi && (
                <p className="text-sm">
                  <span className="text-muted-foreground">{t.jlpt.explanation}: </span>
                  {q.explanationVi}
                </p>
              )}
              {q.item && (
                <p className="text-sm">
                  <Link to={ROUTES.item(q.item.id)} className="hover:underline">
                    <JapaneseText className="text-lg">{q.item.label}</JapaneseText>
                  </Link>
                  {q.item.reading && (
                    <>
                      {' '}
                      <JapaneseText className="text-muted-foreground">
                        {q.item.reading}
                      </JapaneseText>
                    </>
                  )}
                  {q.item.meaning && (
                    <span className="text-muted-foreground"> · {q.item.meaning}</span>
                  )}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
