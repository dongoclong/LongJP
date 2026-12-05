/**
 * Dashboard top-right (design.md §5.2): small Ryū-chan + "7日" + today's hanko, linking to the
 * streak page. Fixed size so the heading never moves when it loads.
 */
import { Link } from 'react-router';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useStreakQuery } from './api';
import { HankoStamp, RyuChan } from './Stickers';

export function StreakCorner() {
  const { data } = useStreakQuery();
  return (
    <Link
      to={ROUTES.streak}
      title={vi.nav.streak}
      className="flex h-14 min-w-32 items-center justify-end gap-2 rounded-md px-1 hover:bg-muted"
    >
      {data && (
        <>
          <span className="flex w-8 justify-center">
            {data.todayCompleted && <HankoStamp size={28} />}
          </span>
          <span lang="ja" className="text-lg font-semibold tabular-nums">
            {vi.streak.days(data.current)}
          </span>
          <RyuChan stage={data.stage} size={56} />
        </>
      )}
    </Link>
  );
}
