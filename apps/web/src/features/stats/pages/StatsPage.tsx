/**
 * Stats (business.md §10, design.md §5.5): white blocks in two columns, horizontal bars, weakest
 * rule on top. Window 7 / 30 days. Coverage per level (specs.md S9) at the end.
 */
import { CARD_SKILL, STAT_SKILLS, type StatsResponse } from '@nihongo/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { JapaneseText } from '@/components/common/JapaneseText';
import { PageHead } from '@/components/common/PageHead';
import { EmptyPanel, Section } from '@/components/common/Panel';
import { ProgressRule } from '@/components/common/ProgressRule';
import { Ring } from '@/components/common/Ring';
import { Segmented } from '@/components/common/Segmented';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { TYPE_FLAVOR } from '@/components/common/tone';
import { useTestHistoryQuery } from '@/components/tests/api';
import { TestTrendChart, trendTitle } from '@/components/tests/TestTrendChart';
import { Button, buttonVariants } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useCoverageQuery, useStatsQuery } from '../hooks/useStats';

const t = vi.stats;
const WINDOWS = ['7', '30'] as const;

function skills(stats: StatsResponse) {
  return STAT_SKILLS.map((skill) => {
    const rows = stats.cardTypes.filter((c) => CARD_SKILL[c.cardType] === skill);
    return {
      skill,
      answers: rows.reduce((n, r) => n + r.answers, 0),
      correct: rows.reduce((n, r) => n + r.correct, 0),
    };
  }).filter((s) => s.answers > 0);
}

export function StatsPage() {
  const [days, setDays] = useState<(typeof WINDOWS)[number]>('7');
  const stats = useStatsQuery(Number(days));
  const coverage = useCoverageQuery();
  const trends = useTestHistoryQuery().data?.trends ?? [];
  const s = stats.data;
  const answers = s?.cardTypes.reduce((n, c) => n + c.answers, 0) ?? 0;
  const correct = s?.cardTypes.reduce((n, c) => n + c.correct, 0) ?? 0;
  const levels = (coverage.data?.levels ?? []).filter(
    (l) => l.kanji.total + l.vocab.total + l.grammar.total > 0,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t.title}
        intro={s ? t.range(s.from, s.to) : ' '}
        aside={
          <Segmented
            label={t.window}
            name="stats-window"
            options={WINDOWS.map((w) => ({ key: w, label: t.days(Number(w)) }))}
            value={days}
            onChange={setDays}
          />
        }
        art={
          <Ring value={answers === 0 ? 0 : correct / answers} size={120}>
            <span className="text-2xl font-bold tabular-nums text-tab-ink">
              {answers === 0 ? '–' : `${Math.round((correct / answers) * 100)}%`}
            </span>
          </Ring>
        }
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="min-h-6 font-semibold tabular-nums">
            {answers > 0 && t.total(correct, answers)}
          </p>
          <Link to={ROUTES.mock} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            {vi.mock.statsLink}
          </Link>
        </div>
      </PageHead>

      {stats.isError && (
        <div className="flex items-center gap-3">
          <p className="text-destructive">⚠ {t.error}</p>
          <Button variant="outline" size="sm" onClick={() => stats.refetch()}>
            {vi.health.retry}
          </Button>
        </div>
      )}
      {stats.isPending && (
        <SkeletonGroup className="flex min-h-64 flex-col gap-4">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </SkeletonGroup>
      )}

      {s && s.cardTypes.length === 0 && s.rules.length === 0 && <EmptyPanel>{t.empty}</EmptyPanel>}

      {s && (s.rules.length > 0 || s.cardTypes.length > 0) && (
        // two independent columns: a long list on one side leaves no hole on the other
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Section title={t.rules.title}>
              {s.rules.length === 0 && (
                <p className="py-2 text-sm text-muted-foreground">{t.rules.none}</p>
              )}
              {s.rules.map((r) => (
                <AccuracyRow
                  key={r.ruleId}
                  muted={!r.ranked}
                  correct={r.answers - r.wrong}
                  answers={r.answers}
                  label={
                    r.title ? (
                      <Link to={ROUTES.rule(r.ruleId)} className="tap hover:underline">
                        {r.title}
                      </Link>
                    ) : (
                      `${r.ruleId} (${t.rules.noTitle})`
                    )
                  }
                  value={
                    r.ranked
                      ? undefined
                      : `${t.correct(r.answers - r.wrong, r.answers)} · ${t.rules.unranked}`
                  }
                />
              ))}
            </Section>

            {s.repeated.length > 0 && (
              <Section title={t.repeated.title}>
                {s.repeated.map((r) => (
                  <div
                    key={r.itemId}
                    className="flex items-center justify-between border-b py-2 last:border-b-0"
                  >
                    <Link to={ROUTES.item(r.itemId)} className="tap text-lg hover:underline">
                      <JapaneseText>{r.label}</JapaneseText>
                    </Link>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {t.repeated.wrong(r.wrong, r.answers)}
                    </span>
                  </div>
                ))}
              </Section>
            )}
            {s.errorTypes.length > 0 && (
              <Section title={t.errors.title}>
                {s.errorTypes.map((e) => (
                  <div
                    key={e.errorType}
                    className="flex justify-between border-b py-2 text-sm last:border-b-0"
                  >
                    <span>{vi.session.errorType[e.errorType] ?? e.errorType}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {t.errors.times(e.count)}
                    </span>
                  </div>
                ))}
              </Section>
            )}
          </div>
          <div className="flex flex-col gap-4">
            {skills(s).length > 0 && (
              <Section title={t.skillsTitle}>
                {skills(s).map((k) => (
                  <AccuracyRow
                    key={k.skill}
                    label={t.skills[k.skill]}
                    correct={k.correct}
                    answers={k.answers}
                  />
                ))}
              </Section>
            )}

            {s.levels.length > 0 && (
              <Section title={t.levels.title}>
                {s.levels.map((l) => (
                  <AccuracyRow
                    key={l.level ?? 'none'}
                    label={l.level ?? t.levels.none}
                    correct={l.correct}
                    answers={l.answers}
                  />
                ))}
              </Section>
            )}

            {s.cardTypes.length > 0 && (
              <Section title={t.cardTypes.title}>
                {s.cardTypes.map((c) => (
                  <AccuracyRow
                    key={c.cardType}
                    label={vi.session.cardType[c.cardType] ?? c.cardType}
                    correct={c.correct}
                    answers={c.answers}
                  />
                ))}
              </Section>
            )}
          </div>
        </div>
      )}

      {trends.length > 0 && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {trends.map((trend) => (
            <Section key={`${trend.kind}-${trend.jlptLevel ?? ''}`} title={trendTitle(trend)}>
              <TestTrendChart trend={trend} />
            </Section>
          ))}
        </div>
      )}

      {levels.length > 0 && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {levels.map((level) => (
            <Section key={level.level} title={t.coverage.title(level.level)}>
              {(['kanji', 'grammar', 'vocab'] as const).map((part) =>
                level[part].total > 0 ? (
                  <ProgressRule
                    key={part}
                    label={vi.dashboard.part[part] ?? part}
                    solid={level[part].solid}
                    learned={level[part].learned}
                    total={level[part].total}
                    tone={TYPE_FLAVOR[part]}
                  />
                ) : null,
              )}
            </Section>
          ))}
        </div>
      )}
    </div>
  );
}
