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
          <Progress value={c.learned} total={c.total} />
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
            variant="outline"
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
    <div className="flex flex-col gap-10">
      <PageHead
        back={
          <Link to={ROUTES.curriculum} className="tap underline-offset-4 hover:underline">
            ← {t.title} <Kbd className="ml-1 hidden sm:inline-flex">Esc</Kbd>
          </Link>
        }
        title={t.brse.title}
        intro={t.brse.intro}
        figure={sum('learned')}
        figureLabel={t.ofAll(sum('total'))}
      />
      {query.isError && <p className="text-destructive">⚠ {t.error}</p>}
      <div className="gap-x-12 md:columns-2">
        {groups.map((g) => (
          <div key={g.stage} className="break-inside-avoid pb-10">
            <StageSection group={g} />
          </div>
        ))}
      </div>
    </div>
  );
}
