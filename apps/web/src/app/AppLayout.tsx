/**
 * App shell (design.md §5.1): 64px icon rail on the left from 1024px, bottom bar below.
 * Every destination has a visible shortcut ("g d", "g r"…), shown in the tooltip.
 */
import type { ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { CelebrationHost } from '@/components/streak/CelebrationHost';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const ICONS: Record<string, ReactNode> = {
  // ◎ today · ◇ review · ▢ lesson · ⫶ stats · ≡ settings – the marks of the design sketch (§5.2)
  today: (
    <>
      <circle cx="12" cy="12" r="8" {...stroke} />
      <circle cx="12" cy="12" r="3.5" {...stroke} />
    </>
  ),
  review: <path d="M12 3.5 20.5 12 12 20.5 3.5 12Z" {...stroke} />,
  lesson: <rect x="4.5" y="4.5" width="15" height="15" rx="1.5" {...stroke} />,
  // horizontal bars, like the Stats screen itself (design.md §5.5)
  stats: <path d="M5 4v16M5 7.5h10M5 12h14M5 16.5h7" {...stroke} />,
  // a pickaxe-like mark: "đào từ"
  mining: <path d="M5 19 13 11M9 5c4-1 8 1 10 5M13 11l3-3" {...stroke} />,
  // a pen nib: "Luyện viết"
  writing: <path d="M5 19l3.5-1 10-10-2.5-2.5-10 10L5 19ZM14 6.5l2.5 2.5" {...stroke} />,
  // an open book: "Đọc hiểu"
  reading: (
    <path
      d="M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5Zm0 0v12"
      {...stroke}
    />
  ),
  settings: <path d="M5 7h14M5 12h14M5 17h14" {...stroke} />,
};

const NAV = [
  { key: 'today', to: ROUTES.dashboard, label: vi.nav.today, hotkey: 'g d' },
  { key: 'review', to: ROUTES.review, label: vi.nav.review, hotkey: 'g r' },
  // "Học" opens the curriculum (specs.md S17); "Học mới" on Today still takes the head of the queue
  { key: 'lesson', to: ROUTES.curriculum, label: vi.nav.lesson, hotkey: 'g l' },
  { key: 'stats', to: ROUTES.stats, label: vi.nav.stats, hotkey: 'g t' },
  { key: 'writing', to: ROUTES.writing, label: vi.nav.writing, hotkey: 'g w' },
  { key: 'reading', to: ROUTES.reading, label: vi.nav.reading, hotkey: 'g o' },
  { key: 'mining', to: ROUTES.mining, label: vi.nav.mining, hotkey: 'g m' },
  { key: 'settings', to: ROUTES.settings, label: vi.nav.settings, hotkey: 'g s' },
] as const;

export function AppLayout() {
  const navigate = useNavigate();
  useHotkeys(Object.fromEntries(NAV.map((n) => [n.hotkey, () => navigate(n.to)])));

  return (
    <div className="min-h-dvh lg:pl-16">
      <nav
        aria-label={vi.nav.label}
        className="fixed inset-x-0 bottom-0 z-10 flex h-14 border-t bg-card lg:inset-y-0 lg:right-auto lg:h-auto lg:w-16 lg:flex-col lg:gap-1 lg:border-t-0 lg:border-r lg:py-4"
      >
        {NAV.map((n) => (
          <NavLink
            key={n.key}
            to={n.to}
            end={n.to === '/'}
            title={`${n.label} (${n.hotkey})`}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] whitespace-nowrap sm:text-xs transition-colors duration-[var(--dur-fast)] lg:h-12 lg:flex-none',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              {ICONS[n.key]}
            </svg>
            <span className="lg:sr-only">{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="mx-auto max-w-[960px] px-4 pt-6 pb-24 sm:px-6 lg:pb-12">
        <Outlet />
      </main>
      {/* a session left with Esc celebrates here (specs.md S3.7) */}
      <CelebrationHost />
    </div>
  );
}
