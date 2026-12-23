/**
 * Luyện viết (specs.md S16 phần 2): translate, change register, email, role-play – each exercise
 * with its own FSRS schedule. One reading column, left-aligned (design.md §5.5); the exercise
 * comes from the server (due first, then new within today's quota).
 */
import { EXERCISE_KINDS, type ExerciseKind } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHead, TABLIST_CLASS, tabClass } from '@/components/common/PageHead';
import { vi } from '@/i18n/vi';
import { ExercisePanel } from '../components/ExercisePanel';
import { RoleplayPanel } from '../components/RoleplayPanel';
import { useNextExerciseQuery, useWritingSummaryQuery } from '../hooks/useWriting';

const t = vi.writing;

export function WritingPage() {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<ExerciseKind | null>(null);
  const summary = useWritingSummaryQuery();
  const next = useNextExerciseQuery(kind);
  const s = summary.data;

  const onGraded = () => void queryClient.invalidateQueries({ queryKey: ['writing', 'summary'] });
  const onNext = () => void queryClient.invalidateQueries({ queryKey: ['writing', 'next'] });

  const tabs: { kind: ExerciseKind | null; label: string; due: number; fresh: number }[] = [
    {
      kind: null,
      label: t.kinds.all,
      due: s?.kinds.reduce((n, k) => n + k.due, 0) ?? 0,
      fresh: Math.min(
        s?.kinds.reduce((n, k) => n + k.fresh, 0) ?? 0,
        s ? Math.max(0, s.newPerDay - s.newToday) : 0,
      ),
    },
    ...EXERCISE_KINDS.map((k) => {
      const row = s?.kinds.find((x) => x.kind === k);
      return { kind: k, label: t.kinds[k], due: row?.due ?? 0, fresh: row?.fresh ?? 0 };
    }),
  ];
  const hiddenForAi = s?.kinds
    .filter((k) => kind === null || k.kind === kind)
    .reduce((n, k) => n + k.needsAi, 0);
  const exercise = next.data?.exercise ?? null;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHead title={t.title} intro={t.intro}>
        {s && (
          <p className="text-sm font-semibold">
            {s.mode === 'ai' ? t.aiOn : s.aiNotice && t.notice[s.aiNotice]}{' '}
            {t.newQuota(s.newToday, s.newPerDay)}
          </p>
        )}

        <div role="tablist" aria-label={t.title} className={TABLIST_CLASS}>
          {tabs.map((tab) => (
            <button
              key={tab.kind ?? 'all'}
              type="button"
              role="tab"
              aria-selected={kind === tab.kind}
              onClick={() => setKind(tab.kind)}
              className={tabClass(kind === tab.kind)}
            >
              <span>{tab.label}</span>
              <span className="text-xs font-normal tabular-nums opacity-80">
                {t.counts(tab.due, tab.fresh)}
              </span>
            </button>
          ))}
        </div>
      </PageHead>
      {hiddenForAi ? (
        <p className="text-sm text-muted-foreground">{t.needsAi(hiddenForAi)}</p>
      ) : null}

      {next.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {next.data && !exercise && (
        <p className="text-sm text-muted-foreground">
          {next.data.reason === 'new-limit'
            ? t.newLimit
            : next.data.reason === 'done'
              ? t.done
              : t.empty}
        </p>
      )}
      {exercise &&
        (exercise.kind === 'roleplay' ? (
          <RoleplayPanel
            key={`${exercise.id}-${next.dataUpdatedAt}`}
            exercise={exercise}
            onGraded={onGraded}
            onNext={onNext}
          />
        ) : (
          <ExercisePanel
            key={`${exercise.id}-${next.dataUpdatedAt}`}
            exercise={exercise}
            onGraded={onGraded}
            onNext={onNext}
          />
        ))}
    </div>
  );
}
