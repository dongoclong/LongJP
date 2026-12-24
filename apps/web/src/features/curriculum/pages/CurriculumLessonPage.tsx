/**
 * One lesson of the curriculum (specs.md S17): its rules, kanji, words and grammar with the
 * status of each, "Học bài này" (a Lesson batch from this lesson only) and "Học vượt" (S1.3)
 * on locked items. Keys: Enter learn · ← → previous/next lesson · ↑ ↓ move · Esc back.
 */
import { type CurriculumLesson, LESSON_ENTRY_KINDS } from '@nihongo/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
import { Section } from '@/components/common/Panel';
import { Pill } from '@/components/common/Pill';
import { JlptBadge } from '@/components/common/RegisterTag';
import { Ring } from '@/components/common/Ring';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { GridBackdrop } from '@/components/common/StudyCard';
import type { Tone } from '@/components/common/tone';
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

const STATUS_TONE: Record<string, Tone | undefined> = {
  learned: 'matcha',
  learning: 'sora',
  available: 'kihada',
};

function StatusTag({ status, itemId }: Pick<Entry, 'status' | 'itemId'>) {
  // not learnable: built but unreviewed → draft (S17 / S8.2); not built → no content yet
  if (status === null)
    return <span className="text-xs text-muted-foreground">{itemId ? t.draft : t.pending}</span>;
  return (
    <Pill tone={STATUS_TONE[status]}>
      {status === 'locked' && <span aria-hidden="true">🔒&nbsp;</span>}
      {vi.item.status[status] ?? status}
    </Pill>
  );
}

/** "Học vượt" on a locked entry (S1.3). */
function Unlock({ entry }: { entry: Entry }) {
  const unlock = useUnlockItemMutation();
  const { itemId } = entry;
  if (entry.status !== 'locked' || !itemId) return null;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={unlock.isPending}
        onClick={() => unlock.mutate(itemId)}
      >
        {t.unlock}
      </Button>
      {unlock.isError && <span className="text-sm text-destructive">⚠ {t.unlockError}</span>}
    </>
  );
}

/** A kanji on its 田字格 square; the square is the link. */
function KanjiTile({ entry }: { entry: Entry }) {
  const square = (
    <>
      <GridBackdrop className="size-full" />
      <JapaneseText study className="relative text-4xl leading-none">
        {entry.label}
      </JapaneseText>
    </>
  );
  const box = 'relative grid size-20 place-items-center rounded-xl';
  return (
    <li className="flex flex-col items-center gap-2 rounded-lg p-3 text-center">
      {entry.itemId ? (
        <Link
          {...{ [ROW]: '' }}
          to={ROUTES.item(entry.itemId)}
          className={cn(box, 'card-link', entry.status === 'locked' && 'opacity-60')}
        >
          {square}
        </Link>
      ) : (
        <span className={cn(box, 'opacity-60')}>{square}</span>
      )}
      <span className="line-clamp-2 min-h-5 text-sm" title={entry.meaning ?? undefined}>
        {entry.reading && <JapaneseText className="mr-2">{entry.reading}</JapaneseText>}
        <span className="text-muted-foreground">{entry.meaning}</span>
      </span>
      <StatusTag status={entry.status} itemId={entry.itemId} />
      <Unlock entry={entry} />
    </li>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const japanese = entry.kind !== 'rule';
  const label = japanese ? (
    <JapaneseText className="text-lg">{entry.label}</JapaneseText>
  ) : (
    entry.label
  );
  return (
    <li
      className={cn(
        'grid items-center gap-x-4 border-b py-2.5 last:border-b-0',
        japanese
          ? 'grid-cols-[minmax(5rem,auto)_minmax(0,1fr)_auto] sm:grid-cols-[12rem_minmax(0,1fr)_auto]'
          : 'grid-cols-[minmax(0,1fr)_0_auto]',
      )}
    >
      {entry.itemId ? (
        <Link
          {...{ [ROW]: '' }}
          to={entry.kind === 'rule' ? ROUTES.rule(entry.itemId) : ROUTES.item(entry.itemId)}
          className="tap underline-offset-4 hover:underline focus-visible:underline"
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
      <span className="flex flex-wrap items-center justify-end gap-2 text-sm">
        <Unlock entry={entry} />
        <StatusTag status={entry.status} itemId={entry.itemId} />
      </span>
    </li>
  );
}

function StepButton({
  label,
  to,
  path,
  go,
}: {
  label: string;
  to: string | null | undefined;
  path: string;
  go: (to: string | null | undefined) => void;
}) {
  return (
    <Button
      variant="outline"
      aria-label={label}
      title={label}
      disabled={!to}
      onClick={() => go(to)}
      className="size-11 rounded-full px-0"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Button>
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
    <article className="flex flex-col gap-6">
      <nav className="flex items-center justify-between gap-4 text-sm">
        <Link
          to={ROUTES.curriculumLevel(d.level)}
          className="tap text-muted-foreground hover:text-foreground"
        >
          ← {t.back(d.level)} <Kbd className="ml-1 hidden sm:inline-flex">Esc</Kbd>
        </Link>
        <span className="flex gap-1">
          <StepButton label={t.prevLesson} to={d.prevId} path="M10 3.5 5.5 8l4.5 4.5" go={go} />
          <StepButton label={t.nextLesson} to={d.nextId} path="M6 3.5 10.5 8 6 12.5" go={go} />
        </span>
      </nav>

      <PageHead
        title={
          <>
            <span className="mb-1.5 flex flex-wrap items-center gap-2 text-sm">
              {t.lesson(d.number)}
              <JlptBadge level={d.level} />
              {!d.reviewed && <span className="font-normal">· {t.draft}</span>}
            </span>
            {d.title}
          </>
        }
        intro={[
          t.summary.learned(c.learned),
          t.summary.available(c.available),
          c.locked > 0 && t.summary.locked(c.locked),
          c.pending > 0 && t.summary.pending(c.pending),
        ]
          .filter(Boolean)
          .join(' · ')}
        art={
          <Ring value={c.total === 0 ? 0 : c.learned / c.total} size={104}>
            <span className="text-center leading-tight text-tab-ink tabular-nums">
              <span className="block text-2xl font-bold">{c.learned}</span>
              <span className="text-xs">/ {c.total}</span>
            </span>
          </Ring>
        }
      >
        {canLearn ? (
          <Button className="self-start" onClick={() => navigate(ROUTES.lessonOf(d.id))}>
            {t.learnThis}
            <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
              ↵
            </Kbd>
          </Button>
        ) : (
          <p className="max-w-[60ch] text-sm">{t.nothingToLearn}</p>
        )}
      </PageHead>

      {LESSON_ENTRY_KINDS.map((kind) => {
        const list = d.entries.filter((e) => e.kind === kind);
        if (list.length === 0) return null;
        return (
          <Section
            key={kind}
            title={
              <>
                {t.kinds[kind]}{' '}
                <span className="font-normal tabular-nums text-muted-foreground">
                  ({list.length})
                </span>
              </>
            }
          >
            {kind === 'kanji' ? (
              <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-6">
                {list.map((e) => (
                  <KanjiTile key={e.itemId ?? e.label} entry={e} />
                ))}
              </ul>
            ) : (
              <ul className="flex flex-col">
                {list.map((e) => (
                  <EntryRow key={`${e.kind}:${e.itemId ?? e.label}`} entry={e} />
                ))}
              </ul>
            )}
          </Section>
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
