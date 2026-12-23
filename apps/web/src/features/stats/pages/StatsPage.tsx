/**
 * Stats (business.md §10, design.md §5.5): one reading column of ruled sections, horizontal bars,
 * weakest rule on top. Window 7 / 30 days. Coverage per level (specs.md S9) at the end.
 */
import { CARD_SKILL, STAT_SKILLS, type StatsResponse } from '@nihongo/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { AccuracyRow } from '@/components/common/AccuracyRow';
import { JapaneseText } from '@/components/common/JapaneseText';
import { PageHead } from '@/components/common/PageHead';
import { ProgressRule } from '@/components/common/ProgressRule';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { TYPE_FLAVOR } from '@/components/common/tone';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useCoverageQuery, useStatsQuery } from '../hooks/useStats';

const t = vi.stats;
const WINDOWS = [7, 30] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col">
      <h2 className="mb-1 border-b pb-2 text-sm text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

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
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(7);
  const stats = useStatsQuery(days);
  const coverage = useCoverageQuery();
  const s = stats.data;
  const levels = (coverage.data?.levels ?? []).filter(
    (l) => l.kanji.total + l.vocab.total + l.grammar.total > 0,
  );

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <PageHead
        title={t.title}
        intro={s ? t.range(s.from, s.to) : ' '}
        aside={
          <fieldset className="inline-flex rounded-full bg-card/50 p-1">
            <legend className="sr-only">{t.window}</legend>
            {WINDOWS.map((w) => (
              <label
                key={w}
                className={cn(
                  'flex min-h-10 cursor-pointer items-center rounded-full px-4 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                  days === w ? 'bg-card text-tab-ink shadow-small' : 'hover:bg-card/60',
                )}
              >
                <input
                  type="radio"
                  name="stats-window"
                  checked={days === w}
                  onChange={() => setDays(w)}
                  className="sr-only"
                />
                {t.days(w)}
              </label>
            ))}
          </fieldset>
        }
      />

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

      {s && s.cardTypes.length === 0 && s.rules.length === 0 && (
        <p className="text-muted-foreground">{t.empty}</p>
      )}

      {s && (s.rules.length > 0 || s.cardTypes.length > 0) && (
        <>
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
                    <Link to={ROUTES.rule(r.ruleId)} className="hover:underline">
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

          {s.repeated.length > 0 && (
            <Section title={t.repeated.title}>
              {s.repeated.map((r) => (
                <div
                  key={r.itemId}
                  className="flex items-center justify-between border-b py-2 last:border-b-0"
                >
                  <Link to={ROUTES.item(r.itemId)} className="text-lg hover:underline">
                    <JapaneseText>{r.label}</JapaneseText>
                  </Link>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {t.repeated.wrong(r.wrong, r.answers)}
                  </span>
                </div>
              ))}
            </Section>
          )}
        </>
      )}

      <Link to={ROUTES.mock} className="self-start text-sm hover:underline">
        {vi.mock.statsLink}
      </Link>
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
  );
}
