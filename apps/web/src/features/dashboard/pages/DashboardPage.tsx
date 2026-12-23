/**
 * "Hôm nay" (design.md §5.2): a day sheet read top to bottom, not a grid of stat cards.
 * One primary action: start reviewing, or learn new when nothing is due.
 * Order (§5.2): today's work → tip of the day → weak rules → progress (specs.md S14).
 * Ryū-chan + streak sit small in the top-right corner (§5.2). Culture story comes in M7.
 */
import { REVIEW_KINDS } from '@nihongo/shared';
import { Link, useNavigate } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { Kbd } from '@/components/common/Kbd';
import { ProgressRule } from '@/components/common/ProgressRule';
import { TYPE_FLAVOR } from '@/components/common/tone';
import { formatStudyDay } from '@/components/item/format';
import { useStreakQuery } from '@/components/streak/api';
import { StreakCorner } from '@/components/streak/StreakCorner';
import { StreakNotice } from '@/components/streak/StreakNotice';
import { KanjiTestDue } from '@/components/tests/KanjiTestDue';
import { Button } from '@/components/ui/button';
import { useDraftsQuery } from '@/features/content-review/api';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { useCoverageQuery, useDashboardQuery } from '../hooks/useDashboard';

const t = vi.dashboard;
const ENTER = 'Enter';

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
    <div className="flex items-baseline gap-3">
      <span className="min-w-[2ch] text-hero font-semibold tabular-nums leading-none">
        {value ?? <span className="text-muted-foreground/40">–</span>}
      </span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const dashboard = useDashboardQuery();
  const coverage = useCoverageQuery();
  const d = dashboard.data;
  const streak = useStreakQuery();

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
        <h1 className="text-xl font-semibold">{t.title}</h1>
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

  const levels = (coverage.data?.levels ?? []).filter(
    (l) => l.kanji.total + l.vocab.total + l.grammar.total > 0,
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-4">
        <h1 className="pt-3 text-xl font-semibold">
          {t.title}
          <span className="font-normal text-muted-foreground">
            {' · '}
            {d ? formatStudyDay(d.studyDay) : ''}
          </span>
        </h1>
        <StreakCorner />
      </div>
      <StreakNotice notice={streak.data?.notice ?? null} />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-x-16 gap-y-4">
          <BigNumber value={d?.reviews.dueNow} label={t.due} />
          <BigNumber value={d?.lessons.nextBatchSize} label={t.newItems} />
        </div>
        {/* fixed-height notes: no shift when the data arrives (design.md §7.2) */}
        <p className="min-h-6 text-sm text-muted-foreground">
          {d && d.reviews.dueLaterToday > 0 ? t.dueLater(d.reviews.dueLaterToday) : ''}
        </p>
        <div className="flex flex-wrap items-center gap-4 border-t pt-4">
          <Button
            size="lg"
            variant={primary === 'review' ? 'default' : 'outline'}
            disabled={!d || dueNow === 0}
            onClick={() => navigate(ROUTES.review)}
          >
            {t.startReview}
            {primary === 'review' && (
              <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
                ↵
              </Kbd>
            )}
          </Button>
          <Button
            size="lg"
            variant={primary === 'lesson' ? 'default' : 'ghost'}
            disabled={!d || !canLearn}
            onClick={() => navigate(ROUTES.lesson)}
          >
            {t.learnNew}
            <Kbd
              className={
                primary === 'lesson'
                  ? 'border-primary-foreground/30 bg-transparent text-primary-foreground'
                  : undefined
              }
            >
              {primary === 'lesson' ? '↵' : 'L'}
            </Kbd>
          </Button>
        </div>
        <p className="min-h-5 text-sm text-muted-foreground">{lessonNote}</p>
        <KanjiTestDue />
        <PendingReview />
      </section>

      {d?.tipOfDay && (
        <section className="flex flex-col gap-2">
          <h2 className="border-b pb-2 text-sm text-muted-foreground">{t.tip.title}</h2>
          <Link
            to={ROUTES.rule(d.tipOfDay.ruleId)}
            className="w-fit text-lg font-semibold hover:underline"
          >
            {d.tipOfDay.title}
          </Link>
          <p className="max-w-[70ch] leading-relaxed">{d.tipOfDay.explanationVi}</p>
          {d.tipOfDay.stats && (
            <p className="text-sm text-muted-foreground">
              {t.tip.wrong(d.tipOfDay.stats.wrong, d.tipOfDay.stats.answers)}
            </p>
          )}
        </section>
      )}

      {d && d.weakRules.length > 0 && (
        <section className="flex flex-col">
          <h2 className="mb-1 border-b pb-2 text-sm text-muted-foreground">{t.weak.title}</h2>
          {d.weakRules.map((r) => (
            <AccuracyRow
              key={r.ruleId}
              label={
                <Link to={ROUTES.rule(r.ruleId)} className="hover:underline">
                  {r.title}
                </Link>
              }
              correct={r.answers - r.wrong}
              answers={r.answers}
            />
          ))}
        </section>
      )}

      {levels.map((level) => (
        <section key={level.level} className="flex flex-col">
          <h2 className="mb-1 border-b pb-2 text-sm text-muted-foreground">
            {t.progress(level.level)}
            {!level.complete && ` · ${t.incomplete}`}
          </h2>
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
        </section>
      ))}
    </div>
  );
}
