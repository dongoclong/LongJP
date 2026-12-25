/**
 * Curriculum (specs.md S17): pick a level, see its numbered lessons with progress, open one.
 * Keys: 1–4 level · ↑ ↓ move between lessons · Enter open (nothing focused → the lesson in progress).
 */
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
import { Progress } from '@/components/common/Progress';
import { Ring } from '@/components/common/Ring';
import { Segmented } from '@/components/common/Segmented';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { Button, buttonVariants } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useCurriculumQuery } from '../hooks/useCurriculum';
import { focusSibling, pressFocused } from '../keyboard';

const t = vi.curriculum;
const [ENTER, UP, DOWN] = ['Enter', 'ArrowUp', 'ArrowDown'];
const ROW = 'data-lesson-row';

const asLevel = (v: string | null): JlptLevel | undefined => JLPT_LEVELS.find((l) => l === v);

export function CurriculumPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const curriculum = useCurriculumQuery(asLevel(params.get('level')));
  const data = curriculum.data;
  const current = data?.lessons.find((l) => l.counts.available > 0);
  const learned = data?.lessons.reduce((n, l) => n + l.counts.learned, 0) ?? 0;
  const all = data?.lessons.reduce((n, l) => n + l.counts.total, 0) ?? 0;

  const chooseLevel = (level: JlptLevel) =>
    setParams({ level }, { replace: true, preventScrollReset: true });

  useHotkeys({
    ...Object.fromEntries(
      (data?.levels ?? []).map((level, i) => [String(i + 1), () => chooseLevel(level)]),
    ),
    [UP]: () => focusSibling(ROW, -1),
    [DOWN]: () => focusSibling(ROW, 1),
    [ENTER]: (event) => {
      if (pressFocused(event)) return;
      if (current) navigate(ROUTES.curriculumLesson(current.id));
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t.title}
        aside={
          data &&
          data.levels.length > 1 && (
            <Segmented
              label={t.levels}
              name="curriculum-level"
              options={data.levels.map((level, i) => ({
                key: level,
                label: (
                  <>
                    {level}
                    <Kbd>{i + 1}</Kbd>
                  </>
                ),
              }))}
              value={asLevel(params.get('level')) ?? data.level}
              onChange={chooseLevel}
            />
          )
        }
        art={
          data && (
            <Ring value={all === 0 ? 0 : learned / all} size={112}>
              <span className="text-center leading-tight text-tab-ink tabular-nums">
                <span className="block text-2xl font-bold">{learned}</span>
                <span className="text-xs">/ {all}</span>
              </span>
            </Ring>
          )
        }
      >
        {/* same height while loading: the list below does not move */}
        <div className="flex min-h-11 flex-col items-start justify-center gap-3">
          {data && <p className="font-semibold sm:hidden">{t.progress(learned, all)}</p>}
          {current && (
            <Link
              to={ROUTES.curriculumLesson(current.id)}
              className={cn(
                buttonVariants(),
                'h-auto min-h-11 max-w-full whitespace-normal py-2 text-left',
              )}
            >
              {t.continueAt(current.number, current.title)}
              <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
                ↵
              </Kbd>
            </Link>
          )}
          {data && !current && <p>{t.allDone}</p>}
        </div>
      </PageHead>

      {curriculum.isError && (
        <div className="flex items-center gap-3">
          <p className="text-destructive">⚠ {t.error}</p>
          <Button variant="outline" size="sm" onClick={() => curriculum.refetch()}>
            {vi.health.retry}
          </Button>
        </div>
      )}
      {curriculum.isPending && (
        <SkeletonGroup className="flex min-h-96 flex-col gap-3">
          <Skeleton className="h-96 rounded-lg" />
        </SkeletonGroup>
      )}

      {data && (
        <Link
          to={ROUTES.curriculumBrse}
          className="card-link order-last flex items-center justify-between gap-4 rounded-lg bg-sora-bg px-5 py-4 text-sora-ink"
        >
          <span className="flex flex-col">
            <span className="font-semibold">{t.brse.title}</span>
            <span className="text-sm">{t.brse.link}</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      {data && (
        // columns, not a grid: ↓ goes down the column, like the lesson numbers
        <ol className="gap-4 md:columns-2">
          {data.lessons.map((l) => {
            const learnable = l.counts.total - l.counts.pending;
            const done = learnable > 0 && l.counts.learned === learnable;
            const isCurrent = l.id === current?.id;
            return (
              <li key={l.id} className="break-inside-avoid pb-3">
                <Link
                  {...{ [ROW]: '' }}
                  to={ROUTES.curriculumLesson(l.id)}
                  className={cn(
                    'card-link flex items-center gap-4 rounded-lg border-2 border-transparent bg-card p-3.5 shadow-small',
                    isCurrent && 'border-tab',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold tabular-nums',
                      done
                        ? 'bg-matcha-bg text-matcha-ink'
                        : isCurrent
                          ? 'bg-tab-bg text-tab-ink'
                          : 'bg-muted text-muted-foreground',
                    )}
                  >
                    <span className="sr-only">{t.lesson(l.number)}</span>
                    <span aria-hidden="true">{l.number}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="font-semibold">{l.title}</span>
                    {/* the numbers carry the information; the bar is decoration */}
                    <Progress value={l.counts.learned} total={learnable} className="h-1.5" />
                    <span className="flex flex-wrap justify-between gap-x-3 text-xs tabular-nums text-muted-foreground">
                      <span>{t.progress(l.counts.learned, l.counts.total)}</span>
                      {l.counts.pending > 0 && <span>{t.pendingCount(l.counts.pending)}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      <footer className="hidden flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground sm:flex">
        {data && data.levels.length > 1 && (
          <Shortcut keys={`1–${data.levels.length}`} label={t.keys.level} />
        )}
        <Shortcut keys="↑ ↓" label={t.keys.move} />
        <Shortcut keys="↵" label={`${t.keys.open} / ${t.keys.continue}`} />
      </footer>
    </div>
  );
}
