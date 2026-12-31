/** A row of a lesson or an IT stage: label, reading, meaning, status, "Học vượt" when locked. */
import type { CurriculumLesson } from '@nihongo/shared';
import { Link } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Pill } from '@/components/common/Pill';
import type { Tone } from '@/components/common/tone';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useUnlockItemMutation } from '../hooks/useCurriculum';

const t = vi.curriculum;
/** Marks the links ↑ ↓ move between. */
export const ROW = 'data-entry-row';

export type Entry = CurriculumLesson['entries'][number];

const STATUS_TONE: Record<string, Tone | undefined> = {
  learned: 'matcha',
  learning: 'sora',
  available: 'kihada',
};

export function StatusTag({ status, itemId }: Pick<Entry, 'status' | 'itemId'>) {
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
export function Unlock({ entry }: { entry: Entry }) {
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

/** Narrow block (IT stages): reading and meaning under the word, no "Học vượt" of its own. */
export function CompactEntryRow({ entry }: { entry: Entry }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b py-2.5 last:border-b-0">
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <Link
            {...{ [ROW]: '' }}
            to={ROUTES.item(entry.itemId ?? '')}
            className="tap underline-offset-4 hover:underline focus-visible:underline"
          >
            <JapaneseText className="text-lg">{entry.label}</JapaneseText>
          </Link>
          {entry.reading !== entry.label && (
            <JapaneseText className="text-sm">{entry.reading}</JapaneseText>
          )}
        </span>
        <span className="truncate text-sm text-muted-foreground" title={entry.meaning ?? undefined}>
          {entry.meaning}
        </span>
      </span>
      <StatusTag status={entry.status} itemId={entry.itemId} />
    </li>
  );
}

export function EntryRow({ entry }: { entry: Entry }) {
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
          ? // phones: reading and meaning go under the word, the room beside it is for the status
            'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[12rem_minmax(0,1fr)_auto]'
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
      <span
        className={cn(
          'min-w-0 truncate text-sm',
          japanese && 'max-sm:col-start-1 max-sm:row-start-2',
        )}
        title={entry.meaning ?? undefined}
      >
        {entry.reading && <JapaneseText className="mr-3">{entry.reading}</JapaneseText>}
        {entry.meaning && <span className="text-muted-foreground">{entry.meaning}</span>}
      </span>
      <span
        className={cn(
          'flex flex-wrap items-center justify-end gap-2 text-sm',
          japanese && 'max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1',
        )}
      >
        <Unlock entry={entry} />
        {/* phones: "Học vượt" already says it is locked, the room goes to the meaning */}
        <span className={cn(entry.status === 'locked' && entry.itemId && 'max-sm:hidden')}>
          <StatusTag status={entry.status} itemId={entry.itemId} />
        </span>
      </span>
    </li>
  );
}
