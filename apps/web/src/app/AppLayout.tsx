/**
 * App shell (design.md §5.1): a 96px rail on the left from 1024px, full height, bottom bar below.
 * The open tab's flavor (§2.3) colors its nav item and is passed down as data-tone (--tab-*).
 * Every destination has a visible shortcut ("g d", "g r"…), shown in the tooltip.
 */
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Kbd } from '@/components/common/Kbd';
import { Slider } from '@/components/common/Slider';
import type { Tone } from '@/components/common/tone';
import { TabToneContext } from '@/components/common/tone-context';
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
  'relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md py-1 leading-tight transition-colors duration-[var(--dur-fast)] lg:flex-none lg:py-2.5';

const NAV = [
  {
    key: 'today',
    to: ROUTES.dashboard,
    label: vi.nav.today,
    hotkey: 'g d',
    phone: true,
    tone: 'matcha',
  },
  {
    key: 'review',
    to: ROUTES.review,
    label: vi.nav.review,
    hotkey: 'g r',
    phone: true,
    tone: 'matcha',
  },
  // "Học" opens the curriculum (specs.md S17); "Học mới" on Today still takes the head of the queue
  {
    key: 'lesson',
    to: ROUTES.curriculum,
    label: vi.nav.lesson,
    hotkey: 'g l',
    phone: true,
    tone: 'matcha',
  },
  {
    key: 'speaking',
    to: ROUTES.speaking,
    label: vi.nav.speaking,
    hotkey: 'g n',
    phone: true,
    tone: 'sakura',
  },
  {
    key: 'stats',
    to: ROUTES.stats,
    label: vi.nav.stats,
    hotkey: 'g t',
    phone: false,
    tone: 'kihada',
  },
  {
    key: 'writing',
    to: ROUTES.writing,
    label: vi.nav.writing,
    hotkey: 'g w',
    phone: false,
    tone: 'matcha',
  },
  {
    key: 'reading',
    to: ROUTES.reading,
    label: vi.nav.reading,
    hotkey: 'g o',
    phone: false,
    tone: 'fuji',
  },
  {
    key: 'mining',
    to: ROUTES.mining,
    label: vi.nav.mining,
    hotkey: 'g m',
    phone: false,
    tone: 'sora',
  },
  {
    key: 'settings',
    to: ROUTES.settings,
    label: vi.nav.settings,
    hotkey: 'g s',
    phone: false,
    tone: 'plain',
  },
] as const;
const MORE = NAV.filter((n) => !n.phone);

/** Screens outside the nav that still belong to a flavor (design.md §2.3). */
const EXTRA_TONES: readonly [string, Tone][] = [
  ['/tests', 'kihada'],
  [ROUTES.mock, 'kihada'],
  [ROUTES.streak, 'kihada'],
  // opened from Đọc, same flavor (§2.3)
  [ROUTES.culture, 'fuji'],
  [ROUTES.meanings, 'plain'],
  [ROUTES.contentReview, 'plain'],
];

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

export function toneOf(pathname: string): Tone {
  return (
    NAV.find((n) => isUnder(pathname, n.to))?.tone ??
    EXTRA_TONES.find(([to]) => isUnder(pathname, to))?.[1] ??
    'matcha'
  );
}

/** Vietnamese name with the Japanese one under it (Long 2026-12-20: icons alone are not enough). */
function NavLabel({ vi: label, ja }: { vi: string; ja: string | undefined }) {
  return (
    <span className="flex flex-col items-center whitespace-nowrap">
      <span className="text-[11px] font-semibold sm:text-xs">{label}</span>
      {ja && (
        <span lang="ja" className="font-ja text-[10px] opacity-70">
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
  const parent = Object.keys(PARENT).find((p) => isUnder(pathname, p));
  const active = NAV.find((n) => isUnder(parent ? (PARENT[parent] ?? '') : pathname, n.to))?.key;
  const inMore = MORE.some((n) => n.key === active);
  const tone = toneOf(pathname);

  return (
    <TabToneContext value={tone}>
      <div data-tone={tone} className="min-h-dvh lg:pl-24">
        <nav
          aria-label={vi.nav.label}
          className="app-nav fixed inset-x-0 bottom-0 z-10 flex h-[calc(4rem+env(safe-area-inset-bottom))] gap-1 border-t bg-card px-1.5 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:inset-y-0 lg:right-auto lg:h-auto lg:w-24 lg:flex-col lg:overflow-y-auto lg:border-t-0 lg:border-r lg:px-2 lg:py-4"
        >
          {/* one highlight that slides to the open tab and takes its flavor (§7.1) */}
          <Slider active={`${active}-${moreOpen}`} className="rounded-md bg-tab-bg" />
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
                !n.phone && 'max-sm:hidden',
                n.key === active && !moreOpen
                  ? 'text-tab-ink'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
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
              'sm:hidden',
              moreOpen || inMore ? 'text-tab-ink' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
              {ICONS.more}
            </svg>
            <NavLabel vi={vi.nav.more} ja={vi.nav.ja.more} />
          </button>
        </nav>
        {moreOpen && (
          <div
            id="nav-more"
            className="sheet-in fixed inset-x-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 rounded-lg bg-card p-2 shadow-[0_8px_32px_rgb(60_40_30/0.18)] sm:hidden"
          >
            <ul className="flex flex-col">
              {MORE.map((n) => (
                <li key={n.key}>
                  <NavLink
                    to={n.to}
                    onFocus={() => prefetchRoute(queryClient, n.to)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm',
                        isActive ? 'bg-tab-bg text-tab-ink' : 'text-foreground hover:bg-muted',
                      )
                    }
                  >
                    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                      {ICONS[n.key]}
                    </svg>
                    <span className="flex-1">
                      {n.label}{' '}
                      <span lang="ja" className="font-ja text-xs text-muted-foreground">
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
        <main className="mx-auto max-w-[1040px] px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {/* each page fades in (design.md §7.1); only opacity, nothing moves */}
          <div key={pathname} className="page-in">
            <Outlet />
          </div>
        </main>
        {/* a session left with Esc celebrates here (specs.md S3.7) */}
        <CelebrationHost />
      </div>
    </TabToneContext>
  );
}
