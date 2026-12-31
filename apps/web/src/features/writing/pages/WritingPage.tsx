/**
 * Luyện viết (specs.md S16 phần 2): translate, change register, email, role-play – each exercise
 * with its own FSRS schedule. One white sheet per exercise (design.md §5.5); the exercise
 * comes from the server (due first, then new within today's quota).
 */
import { EXERCISE_KINDS, type ExerciseKind } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHead } from '@/components/common/PageHead';
import { EmptyPanel } from '@/components/common/Panel';
import { TabList } from '@/components/common/Segmented';
import { vi } from '@/i18n/vi';
import { ExercisePanel } from '../components/ExercisePanel';
import { RoleplayPanel } from '../components/RoleplayPanel';
import { useNextExerciseQuery, useWritingSummaryQuery } from '../hooks/useWriting';

const t = vi.writing;
const ALL = 'all' as const;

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
    <div className="flex flex-col gap-10">
      <PageHead title={t.title} intro={t.intro}>
        {s && (
          <p className="text-sm font-semibold">
            {s.mode === 'ai' ? t.aiOn : s.aiNotice && t.notice[s.aiNotice]}{' '}
            {t.newQuota(s.newToday, s.newPerDay)}
          </p>
        )}

        <TabList
          label={t.title}
          tabs={tabs.map((tab) => ({
            key: tab.kind ?? ALL,
            label: tab.label,
            sub: t.counts(tab.due, tab.fresh),
          }))}
          value={kind ?? ALL}
          onChange={(key) => setKind(key === ALL ? null : key)}
        />
      </PageHead>
      {hiddenForAi ? (
        <p className="text-sm text-muted-foreground">{t.needsAi(hiddenForAi)}</p>
      ) : null}

      {next.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {next.data && !exercise && (
        <EmptyPanel>
          {next.data.reason === 'new-limit'
            ? t.newLimit
            : next.data.reason === 'done'
              ? t.done
              : t.empty}
        </EmptyPanel>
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
