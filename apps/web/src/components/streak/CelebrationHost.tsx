/**
 * The celebration (business.md §10.1 UX rules, design.md §7.1 dur-celebrate): never during a
 * review, ≤ 2 s in total, any key or a click skips it. Milestones show Ryū-chan and the badge
 * reached; otherwise the daily hanko is stamped. Motion is transform/opacity only and off
 * under prefers-reduced-motion (the stamp simply appears).
 */
import { MAX_LEAVE_TICKETS, RANKS, SECRET_TITLE } from '@nihongo/shared';
import { useEffect } from 'react';
import { vi } from '@/i18n/vi';
import { JUST_SHOWN_MS } from '@/lib/just-shown';
import { useCelebrationStore } from './celebration';
import { HankoStamp, LeaveTicket, RankBadge, RyuChan, SecretTitle } from './Stickers';

const t = vi.streak.celebrate;
const DURATION_MS = 2000;

export function CelebrationHost() {
  const { celebration: c, streak, clear } = useCelebrationStore();

  useEffect(() => {
    if (!c) return;
    const timer = setTimeout(clear, DURATION_MS);
    const shownAt = performance.now();
    // capture: the key only skips the celebration, it does not also act on the page below –
    // neither on keydown nor on its keyup (a focused button fires on Space keyup)
    const swallow = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onKey = (e: KeyboardEvent) => {
      swallow(e);
      // the Enter of the last answer, pressed twice or held: the celebration was not seen yet
      if (e.repeat || performance.now() - shownAt < JUST_SHOWN_MS) return;
      const key = e.key;
      const onUp = (up: KeyboardEvent) => {
        if (up.key !== key) return;
        swallow(up);
        window.removeEventListener('keyup', onUp, { capture: true });
      };
      window.addEventListener('keyup', onUp, { capture: true });
      clear();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey, { capture: true });
    };
  }, [c, clear]);

  if (!c || !streak) return null;
  const milestone = !!(c.stage || c.rank || c.secretTitle || c.ticket || c.woke);
  const lines = [
    c.woke && t.woke,
    c.stage && t.stage(vi.streak.stage[c.stage] ?? c.stage),
    c.rank && t.rank,
    c.ticket && t.ticket,
    c.secretTitle && t.secret,
  ].filter(Boolean) as string[];

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={lines[0] ?? t.stamp}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 bg-background/90 p-6 text-center"
      onClick={clear}
      onKeyDown={clear}
    >
      {milestone ? (
        <>
          <div className="celebrate-pop">
            <RyuChan stage={streak.stage} size={140} />
          </div>
          {lines.map((l) => (
            <p key={l} className="text-xl font-semibold">
              {l}
            </p>
          ))}
          <div className="flex flex-wrap justify-center gap-3">
            {c.rank && (
              <RankBadge title={c.rank} from={RANKS.find((r) => r.title === c.rank)?.from ?? 0} />
            )}
            {c.ticket && streak.tickets <= MAX_LEAVE_TICKETS && <LeaveTicket />}
            {c.secretTitle && <SecretTitle title={SECRET_TITLE.title} />}
          </div>
        </>
      ) : (
        <>
          <div className="celebrate-stamp">
            <HankoStamp size={140} />
          </div>
          <p className="text-xl font-semibold">{t.stamp}</p>
        </>
      )}
      <p lang="ja" className="text-lg tabular-nums">
        {vi.streak.days(streak.current)}
      </p>
      <p className="text-xs text-muted-foreground">{t.skip}</p>
    </div>
  );
}
