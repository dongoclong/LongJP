/**
 * "Hôm nay" (design.md §5.2): a day sheet in colored blocks, read top to bottom.
 * Order: today's work (Matcha block) → kanji test (Kihada) → tip of the day + practice →
 * weak rules → JLPT progress cards → pending drafts (specs.md S14, S20).
 * One primary action: start reviewing, or learn new when nothing is due.
 */
import { REVIEW_KINDS, type RyuStage } from '@nihongo/shared';
import { Link, useNavigate } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { Kbd } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { Pill } from '@/components/common/Pill';
import { ProgressRule } from '@/components/common/ProgressRule';
import { Ring } from '@/components/common/Ring';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { TONE_SURFACE, type Tone, TYPE_FLAVOR } from '@/components/common/tone';
import { formatStudyDay } from '@/components/item/format';
import { useStreakQuery } from '@/components/streak/api';
import { RyuChan } from '@/components/streak/Stickers';
import { StreakCorner } from '@/components/streak/StreakCorner';
import { StreakNotice } from '@/components/streak/StreakNotice';
import { WeekStrip } from '@/components/streak/WeekStrip';
import { useTestsDueQuery } from '@/components/tests/api';
import { TestsDue } from '@/components/tests/TestsDue';
import { Button } from '@/components/ui/button';
import { useDraftsQuery } from '@/features/content-review/api';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useCoverageQuery, useDashboardQuery } from '../hooks/useDashboard';

const t = vi.dashboard;
const ENTER = 'Enter';

/** "Luyện thêm": the other skills, each in its tab's flavor (design.md §2.3, §5.2). */
const PRACTICE: {
  key: Exclude<keyof typeof t.practice, 'title'>;
  ja: string;
  to: string;
  tone: Tone;
}[] = [
  { key: 'reading', ja: '読', to: ROUTES.reading, tone: 'fuji' },
  { key: 'writing', ja: '書', to: ROUTES.writing, tone: 'matcha' },
  { key: 'speaking', ja: '話', to: ROUTES.speaking, tone: 'sakura' },
  { key: 'curriculum', ja: '課', to: ROUTES.curriculum, tone: 'sora' },
];

/** "Chờ duyệt: 124 ngữ pháp · 18 mẹo" – only on a machine with content/ and drafts left (S20). */
function PendingReview() {
  // any kind returns the counts of every kind; mẹo is the smallest file to send
  const drafts = useDraftsQuery('rules');
  const counts = drafts.data?.available ? drafts.data.counts : null;
  const parts = counts ? REVIEW_KINDS.filter((k) => counts[k] > 0) : [];
  if (!counts || parts.length === 0) return null;
  return (
    <Link
      to={ROUTES.contentReview}
      className="w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      {t.pendingReview}:{' '}
      {parts
        .map((k) => `${counts[k]} ${vi.contentReview.kinds[k].toLocaleLowerCase('vi')}`)
        .join(' · ')}
    </Link>
  );
}

function BigNumber({ value, label }: { value: number | undefined; label: string }) {
  return (
    <div>
      <div className="min-w-[2ch] text-hero font-bold tabular-nums leading-none">
        {value ?? <Skeleton className="h-[1em] w-[1.5em] bg-card/60" />}
      </div>
      <div className="mt-1.5 text-sm sm:text-[15px]">{label}</div>
    </div>
  );
}

/** Ryū-chan inside the day's progress: cards finished today out of those and the ones still due. */
function DayRing({
  done = 0,
  due = 0,
  stage,
}: {
  done: number | undefined;
  due: number | undefined;
  stage: RyuStage | undefined;
}) {
  const total = done + due;
  const text = total > 0 ? t.ring(done, total) : t.ringEmpty;
  const value = total > 0 ? done / total : 0;
  return (
    <div className="flex shrink-0 flex-col items-center gap-2 max-sm:absolute max-sm:top-4 max-sm:right-4">
      <span className="sm:hidden">
        <Ring value={value} size={88}>
          {stage && <RyuChan stage={stage} size={74} />}
        </Ring>
      </span>
      <span className="max-sm:hidden">
        <Ring value={value} size={176}>
          {stage && <RyuChan stage={stage} size={150} />}
        </Ring>
      </span>
      <p className="text-sm font-semibold tabular-nums max-sm:sr-only">{text}</p>
    </div>
  );
}

/** Kbd inside the primary button: white on Matcha. */
const ON_PRIMARY = 'text-primary-foreground';

export function DashboardPage() {
  const navigate = useNavigate();
  const dashboard = useDashboardQuery();
  const coverage = useCoverageQuery();
  const d = dashboard.data;
  const streak = useStreakQuery();

  // the test line sits above the tip: wait for both, or it would push the page down (§7.2)
  const testsDue = useTestsDueQuery();
  const ready = !!d && !testsDue.isPending;

  const dueNow = d?.reviews.dueNow ?? 0;
  const canLearn = (d?.lessons.nextBatchSize ?? 0) > 0;
  const primary = dueNow > 0 ? 'review' : canLearn ? 'lesson' : null;

  useHotkeys({
    [ENTER]: () => {
      if (primary) navigate(primary === 'review' ? ROUTES.review : ROUTES.lesson);
    },
    l: () => navigate(ROUTES.lesson),
  });

  if (dashboard.isError) {
    const missing =
      dashboard.error instanceof ApiError && dashboard.error.code === 'CONTENT_DB_MISSING';
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="text-destructive">⚠ {missing ? t.contentMissing : t.error}</p>
        {!missing && (
          <Button variant="outline" onClick={() => dashboard.refetch()}>
            {vi.health.retry}
          </Button>
        )}
      </div>
    );
  }

  const lessonNote =
    d?.lessons.reason === 'quota'
      ? t.quotaReached
      : d?.lessons.reason === 'empty'
        ? t.nothingNew
        : d && canLearn
          ? t.waiting(d.lessons.available)
          : '';
  const notes = [
    d && d.reviews.dueLaterToday > 0 ? t.dueLater(d.reviews.dueLaterToday) : '',
    lessonNote,
  ]
    .filter(Boolean)
    .join(' · ');

  const levels = (coverage.data?.levels ?? []).filter(
    (l) => l.kanji.total + l.vocab.total + l.grammar.total > 0,
  );
  // the first level (N5 → N2) with something still to learn
  const studying = (
    levels.find((l) =>
      (['kanji', 'grammar', 'vocab'] as const).some((p) => l[p].learned < l[p].total),
    ) ?? levels.at(-1)
  )?.level;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="flex flex-col text-2xl font-bold sm:flex-row sm:items-baseline sm:gap-2">
          <span className="whitespace-nowrap">{t.title}</span>
          <span className="whitespace-nowrap text-sm font-normal text-muted-foreground sm:text-2xl">
            <span className="max-sm:hidden">· </span>
            {d ? formatStudyDay(d.studyDay) : '\u00a0'}
          </span>
        </h1>
        <StreakCorner />
      </header>
      <StreakNotice notice={streak.data?.notice ?? null} />

      {/* today's work: the one Matcha block with the one primary button (§5.2) */}
      <Panel tone="matcha" head className="flex flex-col gap-5 sm:gap-6">
        <div className="flex items-center gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-5 sm:gap-6">
            <div className="flex gap-7 max-sm:pr-24 sm:gap-12">
              <BigNumber value={d?.reviews.dueNow} label={t.due} />
              <BigNumber value={d?.lessons.nextBatchSize} label={t.newItems} />
            </div>
            {/* fixed-height note: no shift when the data arrives (design.md §7.2) */}
            <p className="-mt-2 min-h-5 text-sm opacity-85">{notes}</p>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <Button
                size="lg"
                variant={primary === 'review' ? 'default' : 'outline'}
                className={cn(primary !== 'review' && 'text-matcha-ink shadow-none')}
                disabled={!d || dueNow === 0}
                onClick={() => navigate(ROUTES.review)}
              >
                {t.startReview}
                {primary === 'review' && <Kbd className={ON_PRIMARY}>↵</Kbd>}
              </Button>
              <Button
                size="lg"
                variant={primary === 'lesson' ? 'default' : 'outline'}
                className={cn(primary !== 'lesson' && 'text-matcha-ink shadow-none')}
                disabled={!d || !canLearn}
                onClick={() => navigate(ROUTES.lesson)}
              >
                {t.learnNew}
                <Kbd className={primary === 'lesson' ? ON_PRIMARY : undefined}>
                  {primary === 'lesson' ? '↵' : 'L'}
                </Kbd>
              </Button>
            </div>
          </div>
          <DayRing done={d?.reviews.doneToday} due={d?.reviews.dueNow} stage={streak.data?.stage} />
        </div>
        <div className="border-t border-current/10 pt-4">
          <WeekStrip />
        </div>
      </Panel>

      {ready ? (
        <>
          <TestsDue />

          <div className="grid gap-6 md:grid-cols-2">
            {d?.tipOfDay ? (
              <Panel className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="fuji">{t.tip.title}</Pill>
                  {d.tipOfDay.stats && (
                    <span className="text-sm text-muted-foreground">
                      {t.tip.wrong(d.tipOfDay.stats.wrong, d.tipOfDay.stats.answers)}
                    </span>
                  )}
                </div>
                <Link
                  to={ROUTES.rule(d.tipOfDay.ruleId)}
                  className="w-fit text-lg font-semibold hover:underline"
                >
                  {d.tipOfDay.title}
                </Link>
                <p className="max-w-[70ch] leading-relaxed text-muted-foreground">
                  {d.tipOfDay.explanationVi}
                </p>
              </Panel>
            ) : null}
            <Panel className={cn('flex flex-col gap-3', !d?.tipOfDay && 'md:col-span-2')}>
              <h2 className="font-semibold">{t.practice.title}</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {PRACTICE.map((p) => (
                  <Link
                    key={p.key}
                    to={p.to}
                    className={cn(
                      'flex min-h-14 items-center gap-2.5 rounded-md p-3 transition-[filter] duration-[var(--dur-fast)] hover:brightness-[0.97]',
                      TONE_SURFACE[p.tone],
                    )}
                  >
                    <span lang="ja" className="w-8 text-center font-study text-2xl font-semibold">
                      {p.ja}
                    </span>
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="font-semibold">{t.practice[p.key].label}</span>
                      <span className="text-xs">{t.practice[p.key].sub}</span>
                    </span>
                  </Link>
                ))}
              </div>
              {d?.culture && (
                <Link
                  to={ROUTES.cultureStory(d.culture.id)}
                  className="group flex flex-col gap-0.5 rounded-md px-1 pt-1"
                >
                  <span className="text-xs text-muted-foreground">{t.story(d.culture.unread)}</span>
                  <span className="font-semibold underline-offset-4 group-hover:underline">
                    {d.culture.title}
                  </span>
                </Link>
              )}
            </Panel>
          </div>

          {d && d.weakRules.length > 0 && (
            <Panel className="flex flex-col">
              <h2 className="mb-1 font-semibold">{t.weak.title}</h2>
              {d.weakRules.map((r) => (
                <AccuracyRow
                  key={r.ruleId}
                  label={
                    <Link to={ROUTES.rule(r.ruleId)} className="tap hover:underline">
                      {r.title}
                    </Link>
                  }
                  correct={r.answers - r.wrong}
                  answers={r.answers}
                />
              ))}
            </Panel>
          )}
        </>
      ) : (
        <SkeletonGroup className="grid min-h-72 gap-6 md:grid-cols-2">
          <Skeleton className="h-52 rounded-lg" />
          <Skeleton className="h-52 rounded-lg" />
        </SkeletonGroup>
      )}

      {ready && levels.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{t.progressTitle}</h2>
            <span className="text-sm text-muted-foreground">{t.progressLegend}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {levels.map((level) => (
              <Panel
                key={level.level}
                // phones show only the level being studied (design.md §5.2)
                className={cn('flex flex-col gap-1', level.level !== studying && 'max-sm:hidden')}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xl font-bold text-matcha-ink">{level.level}</h3>
                  {!level.complete && (
                    <span className="text-xs text-muted-foreground">{t.incomplete}</span>
                  )}
                </div>
                {(['kanji', 'grammar', 'vocab'] as const).map((part) =>
                  level[part].total > 0 ? (
                    <ProgressRule
                      key={part}
                      label={t.part[part] ?? part}
                      solid={level[part].solid}
                      learned={level[part].learned}
                      total={level[part].total}
                      tone={TYPE_FLAVOR[part]}
                    />
                  ) : null,
                )}
              </Panel>
            ))}
          </div>
        </section>
      )}

      {ready && !coverage.isPending && <PendingReview />}
    </div>
  );
}
