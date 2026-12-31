/**
 * "Hôm nay" (design.md §5.2). The teal field holds the one job of the day with its big number and
 * the one primary button: the cards due, or the next batch once nothing is due. Beside it the
 * other jobs ("Sau đó") and the week. Below: lessons, tip, practice, weak rules, JLPT progress,
 * pending drafts (specs.md S14, S20).
 */
import { type ItemDetailDto, REVIEW_KINDS } from '@nihongo/shared';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { JapaneseText } from '@/components/common/JapaneseText';
import { JobRow } from '@/components/common/JobRow';
import { Kbd } from '@/components/common/Kbd';
import { Section } from '@/components/common/Panel';
import { Progress } from '@/components/common/Progress';
import { ProgressRule } from '@/components/common/ProgressRule';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { formatStudyDay } from '@/components/item/format';
import { useStreakQuery } from '@/components/streak/api';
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
import {
  useCoverageQuery,
  useDashboardQuery,
  useLevelLessonsQuery,
  useTipQuery,
} from '../hooks/useDashboard';

const t = vi.dashboard;
const ENTER = 'Enter';
/** Lessons and tip examples shown. */
const ROWS = 3;

/** "Luyện thêm": the other skills (design.md §5.2). */
const PRACTICE = [
  { key: 'reading', to: ROUTES.reading },
  { key: 'writing', to: ROUTES.writing },
  { key: 'speaking', to: ROUTES.speaking },
] as const;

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

/** A row that opens a page: text, then an arrow. */
function LinkRow({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="group flex min-h-14 items-center justify-between gap-4 py-2 underline-offset-4 hover:underline"
      >
        <span>{children}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0 text-accent">
          <path
            d="M3 8h9.5M8.5 4l4 4-4 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Link>
    </li>
  );
}

/** "三  tam  サン": the examples of the tip; the notes are written "tam → サン" in content/. */
function TipExamples({ rule }: { rule: ItemDetailDto }) {
  const examples = rule.rule?.examples.slice(0, ROWS) ?? [];
  return (
    <ul className="flex flex-col divide-y border-t">
      {examples.map((e) => (
        <li key={e.item} className="flex min-h-14 items-center gap-4 py-1">
          <Link to={ROUTES.item(e.item)} className="tap min-w-11 hover:text-accent">
            <JapaneseText study className="text-[32px] leading-tight">
              {rule.labels[e.item] ?? e.item}
            </JapaneseText>
          </Link>
          <span lang="ja">{e.note}</span>
        </li>
      ))}
    </ul>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const dashboard = useDashboardQuery();
  const coverage = useCoverageQuery();
  const d = dashboard.data;
  const streak = useStreakQuery();
  const testsDue = useTestsDueQuery();

  const levels = (coverage.data?.levels ?? []).filter(
    (l) => l.kanji.total + l.vocab.total + l.grammar.total > 0,
  );
  // the first level (N5 → N2) with something still to learn
  const studying = (
    levels.find((l) =>
      (['kanji', 'grammar', 'vocab'] as const).some((p) => l[p].learned < l[p].total),
    ) ?? levels.at(-1)
  )?.level;
  const lessons = useLevelLessonsQuery(studying);
  const tip = useTipQuery(d?.tipOfDay?.ruleId);

  const dueNow = d?.reviews.dueNow ?? 0;
  const batch = d?.lessons.nextBatchSize ?? 0;
  const job = dueNow > 0 ? 'review' : batch > 0 ? 'lesson' : null;

  useHotkeys({
    [ENTER]: () => {
      if (job) navigate(job === 'review' ? ROUTES.review : ROUTES.lesson);
    },
    l: () => navigate(ROUTES.lesson),
  });

  if (dashboard.isError) {
    const missing =
      dashboard.error instanceof ApiError && dashboard.error.code === 'CONTENT_DB_MISSING';
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-title leading-[1.1] font-bold">{t.title}</h1>
        <p className="text-destructive">⚠ {missing ? t.contentMissing : t.error}</p>
        {!missing && (
          <Button variant="outline" onClick={() => dashboard.refetch()}>
            {vi.health.retry}
          </Button>
        )}
      </div>
    );
  }

  const value = job === 'lesson' ? batch : dueNow;
  const done = d?.reviews.doneToday ?? 0;
  const notes = [
    job !== 'review' && done > 0 && t.doneToday(done),
    d && d.reviews.dueLaterToday > 0 && t.dueLater(d.reviews.dueLaterToday),
  ]
    .filter(Boolean)
    .join(' ');
  const lessonNote =
    d?.lessons.reason === 'quota'
      ? t.quotaReached
      : d?.lessons.reason === 'empty'
        ? t.nothingNew
        : d && t.newBatch(batch, d.lessons.available);

  // from the lesson in progress on; the last ones when that is the end of the level
  const all = lessons.data?.lessons ?? [];
  const current = all.findIndex((l) => l.counts.available > 0);
  const from = Math.max(0, Math.min(current < 0 ? all.length : current, all.length - ROWS));

  return (
    <div className="flex flex-col gap-10 md:gap-14">
      <div className="-mt-(--page-top) grid md:grid-cols-2">
        {/* the field reaches the left edge of the screen; its text stays on the column */}
        <section className="field relative flex flex-col gap-7 py-7 max-md:bleed md:min-h-[480px] md:justify-between md:py-9 md:pr-12 md:before:absolute md:before:inset-y-0 md:before:right-full md:before:w-[50vw] md:before:bg-background">
          <header className="flex flex-wrap items-baseline justify-between gap-x-5 text-lg">
            <h1 className="font-bold">{t.title}</h1>
            <span>{d ? formatStudyDay(d.studyDay) : '\u00a0'}</span>
          </header>
          <div>
            <p
              className={cn(
                '-ml-[0.04em] min-h-[0.82em] font-bold tracking-[-0.05em] tabular-nums',
                value > 999 ? 'text-[clamp(110px,13vw,170px)]' : 'text-hero',
                // after the size: a font size resets the line height
                'leading-[0.82]',
              )}
            >
              {d ? value : <Skeleton className="block h-[0.82em] w-[1.1em]" />}
            </p>
            {/* fixed height: no shift when the data arrives (design.md §7.2) */}
            <p className="mt-7 min-h-8 text-2xl leading-tight font-semibold max-sm:text-xl">
              {d && (job === 'review' ? t.main.review(done) : t.main[job ?? 'none'])}
            </p>
            <p className="min-h-6 text-muted-foreground">{notes}</p>
          </div>
          <Button
            size="wide"
            disabled={!job}
            className={cn(d && !job && 'invisible')}
            onClick={() => navigate(job === 'lesson' ? ROUTES.lesson : ROUTES.review)}
          >
            {job === 'lesson' ? t.learnNew : t.startReview} <Kbd>↵</Kbd>
          </Button>
        </section>

        <section className="flex flex-col justify-between gap-6 pt-7 md:pt-9 md:pl-12">
          <div>
            <h2 className="mb-3 text-lg font-bold">{t.next}</h2>
            {d && !testsDue.isPending ? (
              <ul className="flex flex-col divide-y border-y">
                {job !== 'lesson' && (
                  <JobRow title={t.learnNew} note={lessonNote}>
                    {batch > 0 && (
                      <Button variant="outline" onClick={() => navigate(ROUTES.lesson)}>
                        {t.learnNew} <Kbd>L</Kbd>
                      </Button>
                    )}
                  </JobRow>
                )}
                <TestsDue />
              </ul>
            ) : (
              <Skeleton className="h-66 md:max-lg:h-96" />
            )}
          </div>
          <div className="flex flex-col gap-5">
            <StreakNotice notice={streak.data?.notice ?? null} />
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:pb-2">
              <WeekStrip />
              <StreakCorner />
            </div>
          </div>
        </section>
      </div>

      {d ? (
        <div className="grid items-start gap-x-12 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {/* its column is kept while the lessons load, or the other two would jump aside */}
          {(coverage.isPending || (studying && lessons.isPending)) && <Skeleton className="h-58" />}
          {all.length > 0 && studying && (
            <Section title={t.curriculum(studying)}>
              <ol className="flex flex-col divide-y border-t">
                {all.slice(from, from + ROWS).map((l) => (
                  <li key={l.id}>
                    <Link
                      to={ROUTES.curriculumLesson(l.id)}
                      className="flex min-h-14 flex-col justify-center gap-2 py-2.5 underline-offset-4 hover:underline"
                    >
                      <span className="flex justify-between gap-4">
                        <span className="font-semibold">
                          {l.number}. {l.title}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {l.counts.learned}/{l.counts.total}
                        </span>
                      </span>
                      <Progress value={l.counts.learned} total={l.counts.total} />
                    </Link>
                  </li>
                ))}
              </ol>
            </Section>
          )}
          {d.tipOfDay && (
            <Section title={t.tip.title}>
              <Link
                to={ROUTES.rule(d.tipOfDay.ruleId)}
                className="mb-2 w-fit font-semibold underline-offset-4 hover:underline"
              >
                {d.tipOfDay.title}
              </Link>
              {d.tipOfDay.stats && (
                <p className="mb-2 text-sm text-muted-foreground">
                  {t.tip.wrong(d.tipOfDay.stats.wrong, d.tipOfDay.stats.answers)}
                </p>
              )}
              {tip.data?.rule?.examples.length ? (
                <TipExamples rule={tip.data} />
              ) : (
                <p className="min-h-42 text-muted-foreground">
                  {!tip.isPending && d.tipOfDay.explanationVi}
                </p>
              )}
            </Section>
          )}
          <Section title={t.practice.title}>
            <ul className="flex flex-col divide-y border-t">
              {PRACTICE.map((p) => (
                <LinkRow key={p.key} to={p.to}>
                  <span className="font-semibold">{t.practice[p.key].label}</span>{' '}
                  <span className="text-muted-foreground">{t.practice[p.key].sub}</span>
                </LinkRow>
              ))}
              {d.culture && (
                <LinkRow to={ROUTES.cultureStory(d.culture.id)}>
                  <span className="block font-semibold">{d.culture.title}</span>
                  <span className="text-sm text-muted-foreground">{t.story(d.culture.unread)}</span>
                </LinkRow>
              )}
            </ul>
          </Section>
        </div>
      ) : (
        <SkeletonGroup className="grid gap-12 md:grid-cols-3">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </SkeletonGroup>
      )}

      {d && d.weakRules.length > 0 && (
        <Section title={t.weak.title}>
          <div className="grid gap-x-12 md:grid-cols-3">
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
          </div>
        </Section>
      )}

      {d && levels.length > 0 && (
        <Section
          title={t.progressTitle}
          aside={<span className="text-sm text-muted-foreground">{t.progressLegend}</span>}
        >
          <div className="grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-8">
            {levels.map((level) => (
              <div
                key={level.level}
                // phones show only the level being studied (design.md §5.2)
                className={cn('flex flex-col', level.level !== studying && 'max-sm:hidden')}
              >
                <h3 className="flex items-baseline justify-between gap-2 text-xl font-bold">
                  {level.level}
                  {!level.complete && (
                    <span className="text-xs font-normal text-muted-foreground">
                      {t.incomplete}
                    </span>
                  )}
                </h3>
                {(['kanji', 'grammar', 'vocab'] as const).map((part) =>
                  level[part].total > 0 ? (
                    <ProgressRule
                      key={part}
                      label={t.part[part] ?? part}
                      solid={level[part].solid}
                      learned={level[part].learned}
                      total={level[part].total}
                    />
                  ) : null,
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {d && !coverage.isPending && <PendingReview />}
    </div>
  );
}
