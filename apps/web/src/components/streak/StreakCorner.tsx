/**
 * Dashboard top-right chip (design.md §5.2, §6 StreakChip): today's hanko + "7日" on a white
 * rounded chip, linking to the streak page (Ryū-chan sits in the Matcha block). Fixed height and
 * no wrapping, so the heading never moves when it loads.
 */
import { Link } from 'react-router';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useStreakQuery } from './api';
import { HankoStamp } from './Stickers';

export function StreakCorner() {
  const { data } = useStreakQuery();
  // the chip grows with the number: show it once, at its real width
  if (!data) return <span className="h-11" />;
  return (
    <Link
      to={ROUTES.streak}
      title={vi.nav.streak}
      className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-card px-4 shadow-soft transition-colors duration-[var(--dur-fast)] hover:bg-muted"
    >
      {data.todayCompleted && <HankoStamp size={26} />}
      <span lang="ja" className="text-lg font-bold tabular-nums">
        {vi.streak.days(data.current)}
      </span>
      <span className="text-sm text-muted-foreground max-sm:hidden">
        {data.todayCompleted ? vi.streak.todayDone : vi.streak.todayNot}
      </span>
    </Link>
  );
}
