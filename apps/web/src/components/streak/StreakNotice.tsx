/** One line about what the last settle did (tickets used / streak broken) – specs.md S3.4, S3.7. */
import type { StreakResponse } from '@nihongo/shared';
import { vi } from '@/i18n/vi';

const t = vi.streak.notice;

export function StreakNotice({ notice }: { notice: StreakResponse['notice'] }) {
  if (!notice) return null;
  const days = notice.ticketDays.map((d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`);
  return (
    <p className="border-l-4 border-accent py-1 pl-4 text-sm">
      {notice.broken ? t.broken(notice.best) : t.tickets(days.join(', '))}
    </p>
  );
}
