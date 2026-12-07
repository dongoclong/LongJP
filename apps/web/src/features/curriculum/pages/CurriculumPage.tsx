/**
 * Curriculum (specs.md S17): pick a level, see its numbered lessons with progress, open one.
 * Keys: 1–3 level · ↑ ↓ move between lessons · Enter open (nothing focused → the lesson in progress).
 */
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Kbd, Shortcut } from '@/components/common/Kbd';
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
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        {data && data.levels.length > 1 && (
          <fieldset className="inline-flex rounded-md border">
            <legend className="sr-only">{t.levels}</legend>
            {data.levels.map((level, i) => (
              <label
                key={level}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                  data.level === level
                    ? 'bg-muted font-semibold text-primary'
                    : 'text-muted-foreground hover:bg-muted',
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
        )}
      </div>

      {curriculum.isError && (
        <div className="flex items-center gap-3">
          <p className="text-destructive">⚠ {t.error}</p>
          <Button variant="outline" size="sm" onClick={() => curriculum.refetch()}>
            {vi.health.retry}
          </Button>
        </div>
      )}
      {curriculum.isPending && <div className="min-h-96" aria-busy="true" />}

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

          <ol className="flex flex-col border-t">
            {data.lessons.map((l) => {
              const learnable = l.counts.total - l.counts.pending;
              const pct = learnable === 0 ? 0 : (l.counts.learned / learnable) * 100;
              return (
                <li key={l.id} className="border-b">
                  <Link
                    {...{ [ROW]: '' }}
                    to={ROUTES.curriculumLesson(l.id)}
                    className={cn(
                      'grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 sm:grid-cols-[4.5rem_1fr_auto] sm:gap-x-4 gap-y-1 px-2 py-3 hover:bg-muted focus-visible:bg-muted',
                      l.id === current?.id && 'bg-muted/50',
                    )}
                  >
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {t.lesson(l.number)}
                    </span>
                    <span className="min-w-0">{l.title}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {t.progress(l.counts.learned, l.counts.total)}
                    </span>
                    <span />
                    {/* the numbers carry the information; the bar is decoration */}
                    <span
                      className="relative h-1 overflow-hidden rounded-sm bg-border"
                      aria-hidden="true"
                    >
                      <span
                        className="absolute inset-y-0 left-0 bg-growth"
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
