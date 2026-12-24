/**
 * Đọc to (business.md §9.2, specs.md S21): three levels – read a text aloud, retell it, present a
 * situation. This panel picks the level and the text; the sessions live in ReadSession and
 * TalkSession.
 */
import { JLPT_LEVELS, type ReadAloudLevel, type ReadAloudTextSummary } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Kbd } from '@/components/common/Kbd';
import { EmptyPanel, Panel, Section } from '@/components/common/Panel';
import { RegisterTag } from '@/components/common/RegisterTag';
import { Segmented } from '@/components/common/Segmented';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { TrendLine } from '@/components/common/TrendLine';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { READ_ALOUD_KEY, useReadAloudOverviewQuery } from '../../hooks/useReadAloud';
import { dayMonth, percent, titleLang } from './format';
import { ReadSession } from './ReadSession';
import { TalkSession } from './TalkSession';

const t = vi.speaking.readAloud;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const ENTER = 'Enter';
const LEVELS = ['1', '2', '3'] as const;

/** Never done first (easiest level first), then the lowest score. */
export function suggestText(texts: ReadAloudTextSummary[]): ReadAloudTextSummary | undefined {
  return (
    texts.find((x) => x.last === null) ??
    [...texts].sort((a, b) => (a.last?.share ?? 0) - (b.last?.share ?? 0))[0]
  );
}

export function ReadAloudPanel() {
  const queryClient = useQueryClient();
  const overview = useReadAloudOverviewQuery();
  const [level, setLevel] = useState<ReadAloudLevel>(1);
  const [textId, setTextId] = useState<string | null>(null);

  const current = overview.data?.levels.find((l) => l.level === level);
  const texts = current?.texts ?? [];
  const next = suggestText(texts);
  const close = () => {
    setTextId(null);
    void queryClient.invalidateQueries({ queryKey: READ_ALOUD_KEY });
  };
  useHotkeys({ [ENTER]: () => next && setTextId(next.id) }, { enabled: textId === null });

  if (textId !== null) {
    return level === 1 ? (
      <ReadSession key={textId} textId={textId} onClose={close} />
    ) : (
      <TalkSession key={textId} level={level} textId={textId} onClose={close} />
    );
  }

  const groups = [...JLPT_LEVELS, null]
    .map((jlpt) => ({ jlpt, texts: texts.filter((x) => x.jlptLevel === jlpt) }))
    .filter((g) => g.texts.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        label={t.levelLabel}
        name="read-aloud-level"
        options={LEVELS.map((key) => ({ key, label: t.levels[key].name }))}
        value={String(level) as (typeof LEVELS)[number]}
        onChange={(key) => setLevel(Number(key) as ReadAloudLevel)}
      />
      {overview.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {overview.isPending && (
        <SkeletonGroup className="flex flex-col gap-3">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </SkeletonGroup>
      )}
      {current && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-5">
            <Panel tone="tab" className="flex flex-col items-start gap-4">
              <p>{t.levels[String(level) as (typeof LEVELS)[number]].intro}</p>
              {level > 1 && overview.data?.aiNotice && (
                <p className="text-sm">{t.selfNotice[overview.data.aiNotice]}</p>
              )}
              {next && (
                <Button className="max-w-full" onClick={() => setTextId(next.id)}>
                  <span className="truncate">
                    {t.start}: <span lang={titleLang(next.title)}>{next.title}</span>
                  </span>{' '}
                  <Kbd className={ON_PRIMARY}>↵</Kbd>
                </Button>
              )}
            </Panel>
            {texts.length === 0 && (
              <EmptyPanel>
                <p>{level === 3 ? t.noSituations : t.noTexts}</p>
                <Link
                  to={ROUTES.contentReview}
                  className="font-semibold text-tab-ink underline-offset-4 hover:underline"
                >
                  {t.toReview} →
                </Link>
              </EmptyPanel>
            )}
            {groups.map((g) => (
              <Section key={g.jlpt ?? '-'} title={g.jlpt ?? t.noLevel}>
                <ul className="flex flex-col divide-y">
                  {g.texts.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => setTextId(x.id)}
                        className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-muted"
                      >
                        <RegisterTag register={x.register} />
                        <span className="min-w-0 flex-1 font-medium" lang={titleLang(x.title)}>
                          {x.title}
                        </span>
                        <span className="shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                          {x.last ? (
                            <>
                              <span className="font-semibold text-foreground">
                                {percent(x.last.share)}
                              </span>{' '}
                              · {dayMonth(x.last.at)}
                            </>
                          ) : (
                            x.chars > 0 && t.chars(x.chars)
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            ))}
          </div>
          <Section title={t.trendTitle}>
            {current.trend.length > 0 ? (
              <TrendLine
                label={t.trendTitle}
                points={current.trend.map((p) => ({
                  key: p.id,
                  share: p.share,
                  value: percent(p.share),
                  date: dayMonth(p.at),
                }))}
              />
            ) : (
              <p className="text-sm text-muted-foreground">{t.trendEmpty}</p>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
