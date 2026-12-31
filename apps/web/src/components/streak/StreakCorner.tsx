/**
 * The streak next to the week (design.md §5.2): Ryū-chan, "7日" and whether today counts, linking to
 * the streak page. Its room is kept, so nothing moves when it loads.
 */
import { Link } from 'react-router';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useStreakQuery } from './api';
import { RyuChan } from './Stickers';

export function StreakCorner() {
  const { data } = useStreakQuery();
  if (!data) return <span className="h-16 w-50" />;
  return (
    <Link
      to={ROUTES.streak}
      title={vi.nav.streak}
      className="flex min-h-16 shrink-0 items-center gap-3 whitespace-nowrap underline-offset-4 hover:underline"
    >
      <RyuChan stage={data.stage} size={64} />
      <span className="flex flex-col">
        <span lang="ja" className="text-2xl leading-tight font-bold tabular-nums">
          {vi.streak.days(data.current)}
        </span>
        <span className="text-sm text-muted-foreground">
          {data.todayCompleted ? vi.streak.todayDone : vi.streak.todayNot}
        </span>
      </span>
    </Link>
  );
}
