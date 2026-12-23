/**
 * Curriculum (specs.md S17): pick a level, see its numbered lessons with progress, open one.
 * Keys: 1–3 level · ↑ ↓ move between lessons · Enter open (nothing focused → the lesson in progress).
 */
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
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

  const chooseLevel = (level: JlptLevel) => setParams({ level }, { replace: true });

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
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHead
        title={t.title}
        aside={
          data &&
          data.levels.length > 1 && (
            <fieldset className="inline-flex rounded-full bg-card/50 p-1">
              <legend className="sr-only">{t.levels}</legend>
              {data.levels.map((level, i) => (
                <label
                  key={level}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                    data.level === level ? 'bg-card text-tab-ink shadow-small' : 'hover:bg-card/60',
                  )}
                >
                  <input
                    type="radio"
                    name="curriculum-level"
                    checked={data.level === level}
                    onChange={() => chooseLevel(level)}
                    className="sr-only"
                  />
                  {level}
                  <Kbd className="hidden sm:inline-flex">{i + 1}</Kbd>
                </label>
              ))}
            </fieldset>
          )
        }
      />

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
          <Skeleton className="h-12 w-72 rounded-md" />
          <Skeleton className="h-80 rounded-lg" />
        </SkeletonGroup>
      )}

      {data && (
        <>
          {current ? (
            <Link
              to={ROUTES.curriculumLesson(current.id)}
              className={buttonVariants({ className: 'self-start' })}
            >
              {t.continueAt(current.number, current.title)}
              <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
                ↵
              </Kbd>
            </Link>
          ) : (
            <p className="text-muted-foreground">{t.allDone}</p>
          )}

          <ol className="flex flex-col overflow-hidden rounded-lg bg-card shadow-soft">
            {data.lessons.map((l) => {
              const learnable = l.counts.total - l.counts.pending;
              const pct = learnable === 0 ? 0 : (l.counts.learned / learnable) * 100;
              return (
                <li key={l.id} className="border-b last:border-b-0">
                  <Link
                    {...{ [ROW]: '' }}
                    to={ROUTES.curriculumLesson(l.id)}
                    className={cn(
                      'grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 sm:grid-cols-[4.5rem_1fr_auto] sm:gap-x-4 gap-y-1 px-4 py-3 hover:bg-tab-bg/50 focus-visible:bg-tab-bg/50',
                      l.id === current?.id && 'bg-tab-bg/60',
                    )}
                  >
                    <span className="text-sm font-semibold tabular-nums text-tab-ink">
                      {t.lesson(l.number)}
                    </span>
                    <span className="min-w-0">{l.title}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {t.progress(l.counts.learned, l.counts.total)}
                    </span>
                    <span />
                    {/* the numbers carry the information; the bar is decoration */}
                    <span
                      className="relative h-1.5 overflow-hidden rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <span
                        className="absolute inset-y-0 left-0 rounded-full bg-matcha"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {l.counts.pending > 0 ? t.pendingCount(l.counts.pending) : ''}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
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
