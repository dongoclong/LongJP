/**
 * IT words by project stage (specs.md S17 "Từ IT theo giai đoạn"): progress and words of each
 * stage, "Học nhóm này" (a Lesson batch from this stage only) and "Mở khóa cả nhóm" (S1.3) for
 * words still waiting for their kanji. Keys: ↑ ↓ move between words · Esc back.
 */
import type { BrseGroups } from '@nihongo/shared';
import { Link, useNavigate } from 'react-router';
import { Kbd } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
import { Section } from '@/components/common/Panel';
import { Progress } from '@/components/common/Progress';
import { Ring } from '@/components/common/Ring';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { CompactEntryRow, ROW } from '../components/EntryRow';
import { useBrseGroupsQuery, useUnlockGroupMutation } from '../hooks/useCurriculum';
import { focusSibling } from '../keyboard';

const t = vi.curriculum;
const [ESC, UP, DOWN] = ['Escape', 'ArrowUp', 'ArrowDown'];
type Group = BrseGroups['groups'][number];

function StageSection({ group }: { group: Group }) {
  const navigate = useNavigate();
  const unlock = useUnlockGroupMutation();
  const { counts: c, stage } = group;
  return (
    <Section title={t.brse.stages[stage] ?? stage}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pb-3">
        <div className="min-w-40 flex-1">
          <Progress value={c.learned} total={c.total} className="h-1.5" />
          <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">
            {[
              t.progress(c.learned, c.total),
              c.available > 0 && t.summary.available(c.available),
              c.locked > 0 && t.summary.locked(c.locked),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {c.locked > 0 && (
          <Button
            variant="ghost"
            size="sm"
            title={t.brse.unlockHint}
            disabled={unlock.isPending}
            onClick={() => unlock.mutate(stage)}
          >
            {t.brse.unlock(c.locked)}
          </Button>
        )}
        {c.available > 0 && (
          <Button size="sm" variant="outline" onClick={() => navigate(ROUTES.lessonOfStage(stage))}>
            {t.brse.learn}
          </Button>
        )}
      </div>
      {unlock.isError && <p className="text-sm text-destructive">⚠ {t.unlockError}</p>}
      <ul className="flex flex-col">
        {group.entries.map((e) => (
          <CompactEntryRow key={e.itemId ?? e.label} entry={e} />
        ))}
      </ul>
    </Section>
  );
}

export function BrsePage() {
  const navigate = useNavigate();
  const query = useBrseGroupsQuery();
  const groups = query.data?.groups ?? [];
  const sum = (key: 'learned' | 'total') => groups.reduce((n, g) => n + g.counts[key], 0);

  useHotkeys({
    [ESC]: () => navigate(ROUTES.curriculum),
    [UP]: () => focusSibling(ROW, -1),
    [DOWN]: () => focusSibling(ROW, 1),
  });

  if (query.isPending) return <DetailSkeleton />;
  return (
    <div className="flex flex-col gap-6">
      <Link
        to={ROUTES.curriculum}
        className="tap w-fit text-sm text-muted-foreground hover:text-foreground"
      >
        ← {t.title} <Kbd className="ml-1 hidden sm:inline-flex">Esc</Kbd>
      </Link>
      <PageHead
        title={t.brse.title}
        intro={t.brse.intro}
        art={
          <Ring value={sum('total') === 0 ? 0 : sum('learned') / sum('total')} size={104}>
            <span className="text-center leading-tight text-tab-ink tabular-nums">
              <span className="block text-2xl font-bold">{sum('learned')}</span>
              <span className="text-xs">/ {sum('total')}</span>
            </span>
          </Ring>
        }
      />
      {query.isError && <p className="text-destructive">⚠ {t.error}</p>}
      <div className="gap-4 md:columns-2">
        {groups.map((g) => (
          <div key={g.stage} className="break-inside-avoid pb-4">
            <StageSection group={g} />
          </div>
        ))}
      </div>
    </div>
  );
}
