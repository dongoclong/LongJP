/**
 * App shell (design.md §5.1): words in a row on top from 768px, a bottom bar with 5 places below.
 * The open tab has a 3px rule that slides to it. Pages sit on the 1200px column (`column`).
 * Every destination has a visible shortcut ("g d", "g r"…), shown in the tooltip.
 */
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Kbd } from '@/components/common/Kbd';
import { Slider } from '@/components/common/Slider';
import { CelebrationHost } from '@/components/streak/CelebrationHost';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { prefetchRoute } from './prefetch';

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
  // a speech bubble: "Nói"
  speaking: <path d="M5 6.5h14v9H10l-4 3v-3H5Z" {...stroke} />,
  // an open book: "Đọc hiểu"
  reading: (
    <path
      d="M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5Zm0 0v12"
      {...stroke}
    />
  ),
  settings: <path d="M5 7h14M5 12h14M5 17h14" {...stroke} />,
  // three dots: "Thêm" (phones)
  more: (
    <>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" />
    </>
  ),
};

/** `phone`: one of the 4 destinations of the phone bar (design.md §5.1); the rest go under "Thêm". */
const ESC = 'Escape';
const ITEM =
  'relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 leading-tight transition-colors duration-[var(--dur-fast)] md:h-full md:flex-none md:items-start';

const NAV = [
  {
    key: 'today',
    to: ROUTES.dashboard,
    label: vi.nav.today,
    hotkey: 'g d',
    phone: true,
  },
  {
    key: 'review',
    to: ROUTES.review,
    label: vi.nav.review,
    hotkey: 'g r',
    phone: true,
  },
  // "Học" opens the curriculum (specs.md S17); "Học mới" on Today still takes the head of the queue
  {
    key: 'lesson',
    to: ROUTES.curriculum,
    label: vi.nav.lesson,
    hotkey: 'g l',
    phone: true,
  },
  {
    key: 'speaking',
    to: ROUTES.speaking,
    label: vi.nav.speaking,
    hotkey: 'g n',
    phone: true,
  },
  {
    key: 'reading',
    to: ROUTES.reading,
    label: vi.nav.reading,
    hotkey: 'g o',
    phone: false,
  },
  {
    key: 'writing',
    to: ROUTES.writing,
    label: vi.nav.writing,
    hotkey: 'g w',
    phone: false,
  },
  {
    key: 'mining',
    to: ROUTES.mining,
    label: vi.nav.mining,
    hotkey: 'g m',
    phone: false,
  },
  {
    key: 'stats',
    to: ROUTES.stats,
    label: vi.nav.stats,
    hotkey: 'g t',
    phone: false,
  },
  {
    key: 'settings',
    to: ROUTES.settings,
    label: vi.nav.settings,
    hotkey: 'g s',
    phone: false,
  },
] as const;
const MORE = NAV.filter((n) => !n.phone);

/** Pages opened from a tab keep that tab lit. */
const PARENT: Record<string, string> = {
  [ROUTES.culture]: ROUTES.reading,
  [ROUTES.mock]: ROUTES.stats,
  [ROUTES.streak]: ROUTES.stats,
  [ROUTES.meanings]: ROUTES.settings,
  [ROUTES.contentReview]: ROUTES.settings,
};

const isUnder = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

/** The nav item to light for a path: the tab itself, or the tab its page was opened from. */
export function tabOf(pathname: string): string | undefined {
  const parent = Object.keys(PARENT).find((p) => isUnder(pathname, p));
  return NAV.find((n) => isUnder(parent ? (PARENT[parent] ?? '') : pathname, n.to))?.key;
}

/** Vietnamese name with the Japanese one under it (Long 2026-12-20: icons alone are not enough). */
function NavLabel({ vi: label, ja }: { vi: string; ja: string | undefined }) {
  return (
    <span className="flex flex-col items-center whitespace-nowrap md:items-start">
      <span className="text-[11px] font-semibold sm:text-xs md:text-[15px]">{label}</span>
      {ja && (
        <span lang="ja" className="font-ja text-[10px] md:text-[11px] md:leading-snug">
          {ja}
        </span>
      )}
    </span>
  );
}

export function AppLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const queryClient = useQueryClient();
  useHotkeys(Object.fromEntries(NAV.map((n) => [n.hotkey, () => navigate(n.to)])));
  useHotkeys({ [ESC]: () => setMoreOpen(false) }, { enabled: moreOpen });
  // the menu closes once a destination is chosen
  // biome-ignore lint/correctness/useExhaustiveDependencies: on navigation only
  useEffect(() => setMoreOpen(false), [pathname]);
  const active = tabOf(pathname);
  const inMore = MORE.some((n) => n.key === active);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <nav
        aria-label={vi.nav.label}
        className="fixed inset-x-0 bottom-0 z-20 h-[calc(4rem+env(safe-area-inset-bottom))] border-t bg-background pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:bottom-auto md:h-16 md:border-t-0 md:border-b md:pb-0"
      >
        <div className="relative flex h-full items-stretch px-1.5 md:column md:gap-6 lg:gap-8">
          {/* one rule that slides to the open tab (§7.1): on its top edge on phones */}
          <Slider
            active={`${active}-${moreOpen}`}
            className="border-t-[3px] border-accent md:border-t-0 md:border-b-[3px]"
          />
          {NAV.map((n) => (
            <NavLink
              key={n.key}
              to={n.to}
              end={n.to === '/'}
              title={`${n.label} (${n.hotkey})`}
              onPointerEnter={() => prefetchRoute(queryClient, n.to)}
              onFocus={() => prefetchRoute(queryClient, n.to)}
              data-active={n.key === active && !moreOpen}
              className={cn(
                ITEM,
                !n.phone && 'max-md:hidden',
                n.key === active && !moreOpen
                  ? 'text-accent'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <svg viewBox="0 0 24 24" className="size-6 shrink-0 md:hidden" aria-hidden="true">
                {ICONS[n.key]}
              </svg>
              <NavLabel vi={n.label} ja={vi.nav.ja[n.key]} />
            </NavLink>
          ))}
          {/* phones: the other destinations under "Thêm" (design.md §5.1) */}
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls="nav-more"
            onClick={() => setMoreOpen((o) => !o)}
            data-active={moreOpen || inMore}
            className={cn(
              ITEM,
              'md:hidden',
              moreOpen || inMore ? 'text-accent' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
              {ICONS.more}
            </svg>
            <NavLabel vi={vi.nav.more} ja={vi.nav.ja.more} />
          </button>
        </div>
      </nav>
      {moreOpen && (
        <div
          id="nav-more"
          className="sheet-in fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t-2 border-foreground bg-background px-(--gutter) py-2 md:hidden"
        >
          <ul className="flex flex-col divide-y">
            {MORE.map((n) => (
              <li key={n.key}>
                <NavLink
                  to={n.to}
                  onFocus={() => prefetchRoute(queryClient, n.to)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 items-center gap-3 font-semibold',
                      isActive ? 'text-accent' : 'text-foreground',
                    )
                  }
                >
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                    {ICONS[n.key]}
                  </svg>
                  <span className="flex-1">
                    {n.label}{' '}
                    <span lang="ja" className="font-ja text-xs font-normal text-muted-foreground">
                      {vi.nav.ja[n.key]}
                    </span>
                  </span>
                  <Kbd>{n.hotkey}</Kbd>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      <main className="column pt-(--page-top) pb-28 md:pb-20">
        {/* each page fades in (design.md §7.1); only opacity, nothing moves */}
        <div key={pathname} className="page-in">
          <Outlet />
        </div>
      </main>
      {/* a session left with Esc celebrates here (specs.md S3.7) */}
      <CelebrationHost />
    </div>
  );
}
