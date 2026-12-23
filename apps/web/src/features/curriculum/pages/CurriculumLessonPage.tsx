/**
 * One lesson of the curriculum (specs.md S17): its rules, kanji, words and grammar with the
 * status of each, "Học bài này" (a Lesson batch from this lesson only) and "Học vượt" (S1.3)
 * on locked items. Keys: Enter learn · ← → previous/next lesson · ↑ ↓ move · Esc back.
 */
import { type CurriculumLesson, LESSON_ENTRY_KINDS } from '@nihongo/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { JlptBadge } from '@/components/common/RegisterTag';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useCurriculumLessonQuery, useUnlockItemMutation } from '../hooks/useCurriculum';
import { focusSibling, pressFocused } from '../keyboard';

const t = vi.curriculum;
const [ENTER, ESC, LEFT, RIGHT, UP, DOWN] = [
  'Enter',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
];
const ROW = 'data-entry-row';

type Entry = CurriculumLesson['entries'][number];

function StatusTag({ status, itemId }: Pick<Entry, 'status' | 'itemId'>) {
  // not learnable: built but unreviewed → draft (S17 / S8.2); not built → no content yet
  if (status === null)
    return <span className="text-muted-foreground">{itemId ? t.draft : t.pending}</span>;
  return (
    <span
      className={cn(
        status === 'learned' && 'text-matcha-ink',
        status === 'learning' && 'text-foreground',
        status === 'available' && 'text-primary',
        status === 'locked' && 'text-muted-foreground',
      )}
    >
      {status === 'locked' && <span aria-hidden="true">🔒 </span>}
      {vi.item.status[status] ?? status}
    </span>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const unlock = useUnlockItemMutation();
  const japanese = entry.kind !== 'rule';
  const label = japanese ? (
    <JapaneseText
      study={entry.kind === 'kanji'}
      className={entry.kind === 'kanji' ? 'text-2xl' : 'text-lg'}
    >
      {entry.label}
    </JapaneseText>
  ) : (
    entry.label
  );
  return (
    <li className="grid grid-cols-[minmax(4rem,auto)_1fr_auto] items-baseline gap-x-4 border-b py-2 last:border-b-0">
      {entry.itemId ? (
        <Link
          {...{ [ROW]: '' }}
          to={entry.kind === 'rule' ? ROUTES.rule(entry.itemId) : ROUTES.item(entry.itemId)}
          className="underline-offset-4 hover:underline focus-visible:underline"
        >
          {label}
        </Link>
      ) : (
        <span>{label}</span>
      )}
      <span className="min-w-0 truncate text-sm" title={entry.meaning ?? undefined}>
        {entry.reading && <JapaneseText className="mr-3">{entry.reading}</JapaneseText>}
        {entry.meaning && <span className="text-muted-foreground">{entry.meaning}</span>}
      </span>
      <span className="flex items-baseline gap-3 text-sm">
        {entry.status === 'locked' && entry.itemId && (
          <Button
            variant="outline"
            size="sm"
            disabled={unlock.isPending}
            onClick={() => entry.itemId && unlock.mutate(entry.itemId)}
          >
            {t.unlock}
          </Button>
        )}
        {unlock.isError && <span className="text-destructive">⚠ {t.unlockError}</span>}
        <StatusTag status={entry.status} itemId={entry.itemId} />
      </span>
    </li>
  );
}

export function CurriculumLessonPage() {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const lesson = useCurriculumLessonQuery(id);
  const d = lesson.data;
  const canLearn = !!d && d.counts.available > 0;
  const back = () => navigate(d ? ROUTES.curriculumLevel(d.level) : ROUTES.curriculum);
  const go = (to: string | null | undefined) => to && navigate(ROUTES.curriculumLesson(to));

  useHotkeys({
    [ESC]: back,
    [LEFT]: () => go(d?.prevId),
    [RIGHT]: () => go(d?.nextId),
    [UP]: () => focusSibling(ROW, -1),
    [DOWN]: () => focusSibling(ROW, 1),
    [ENTER]: (event) => {
      if (pressFocused(event)) return;
      if (d && canLearn) navigate(ROUTES.lessonOf(d.id));
    },
  });

  if (lesson.isPending) return <DetailSkeleton />;
  if (lesson.isError || !d) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-destructive">⚠ {t.error}</p>
        <Link to={ROUTES.curriculum} className="text-primary hover:underline">
          ← {t.title}
        </Link>
      </div>
    );
  }

  const c = d.counts;
  return (
    <article className="flex max-w-[70ch] flex-col gap-6">
      <nav className="flex items-center justify-between gap-4 text-sm">
        <Link
          to={ROUTES.curriculumLevel(d.level)}
          className="text-muted-foreground hover:text-foreground"
        >
          ← {t.back(d.level)} <Kbd className="ml-1 hidden sm:inline-flex">Esc</Kbd>
        </Link>
        <span className="flex gap-1">
          <Button variant="ghost" size="sm" disabled={!d.prevId} onClick={() => go(d.prevId)}>
            <Kbd>←</Kbd>
          </Button>
          <Button variant="ghost" size="sm" disabled={!d.nextId} onClick={() => go(d.nextId)}>
            <Kbd>→</Kbd>
          </Button>
        </span>
      </nav>

      <header className="flex flex-col gap-2 rounded-xl bg-tab-bg p-5 text-tab-ink sm:p-8">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold">{t.lesson(d.number)}</span>
          <JlptBadge level={d.level} />
          {!d.reviewed && <span>· {t.draft}</span>}
        </div>
        <h1 className="text-2xl font-bold">{d.title}</h1>
        <p className="text-sm opacity-85">
          {[
            t.summary.learned(c.learned),
            t.summary.available(c.available),
            c.locked > 0 && t.summary.locked(c.locked),
            c.pending > 0 && t.summary.pending(c.pending),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      {canLearn ? (
        <Button className="self-start" onClick={() => navigate(ROUTES.lessonOf(d.id))}>
          {t.learnThis}
          <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
            ↵
          </Kbd>
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t.nothingToLearn}</p>
      )}

      {LESSON_ENTRY_KINDS.map((kind) => {
        const list = d.entries.filter((e) => e.kind === kind);
        if (list.length === 0) return null;
        return (
          <section key={kind} className="flex flex-col">
            <h2 className="mb-1 border-b pb-2 text-sm text-muted-foreground">
              {t.kinds[kind]} <span className="tabular-nums">({list.length})</span>
            </h2>
            <ul className="flex flex-col">
              {list.map((e) => (
                <EntryRow key={`${e.kind}:${e.itemId ?? e.label}`} entry={e} />
              ))}
            </ul>
          </section>
        );
      })}

      <footer className="hidden flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground sm:flex">
        {canLearn && <Shortcut keys="↵" label={t.learnThis} />}
        <Shortcut keys="← →" label={t.keys.prevNext} />
        <Shortcut keys="↑ ↓" label={t.keys.move} />
        <Shortcut keys="Esc" label={t.keys.back} />
      </footer>
    </article>
  );
}
