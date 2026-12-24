/**
 * Results over time (design.md §5.5 "Kết quả test", specs.md S10.2 "Xu hướng"): one 2px line in
 * the strong Kihada, a dot per test that opens its result, the pass mark as a labelled dashed
 * line, 0–100% axis. Only the last value is printed; date and value of the others show on
 * hover/focus (and are read out by screen readers – each dot is a link).
 */
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

export interface TrendPoint {
  key: string | number;
  /** The page of this result; without one the dot only shows its value. */
  to?: string;
  /** Share of the maximum, 0–1. */
  share: number;
  /** "120/180" */
  value: string;
  date: string;
}

const DOT =
  'group absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full';

function Dot({
  to,
  label,
  style,
  children,
}: {
  to?: string;
  label: string;
  style: CSSProperties;
  children: ReactNode;
}) {
  if (to) {
    return (
      <Link to={to} aria-label={label} className={DOT} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <span role="img" aria-label={label} className={DOT} style={style}>
      {children}
    </span>
  );
}

export function TrendLine({
  label,
  points,
  mark,
}: {
  label: string;
  points: TrendPoint[];
  mark?: { share: number; label: string };
}) {
  const last = points.length - 1;
  const x = (i: number) => (last === 0 ? 50 : (i / last) * 100);
  const y = (share: number) => (1 - Math.min(1, Math.max(0, share))) * 100;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{label}</figcaption>
      {/* right: room for the last value; top: room for a label over a 100% dot */}
      <div className="relative mt-7 mr-16 ml-3 h-24">
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 border-b border-border" />
        {mark && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-dashed border-muted-foreground/60"
            style={{ top: `${y(mark.share)}%` }}
          />
        )}
        {last > 0 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 size-full overflow-visible text-kihada"
          >
            <polyline
              points={points.map((p, i) => `${x(i)},${y(p.share)}`).join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        <ol>
          {points.map((p, i) => (
            <li key={p.key}>
              <Dot
                to={p.to}
                label={`${p.date}: ${p.value}`}
                style={{ left: `${x(i)}%`, top: `${y(p.share)}%` }}
              >
                <span className="size-2 rounded-full bg-kihada ring-2 ring-card transition-transform duration-[var(--dur-fast)] group-hover:scale-150 group-focus-visible:scale-150" />
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute z-10 whitespace-nowrap text-xs font-semibold tabular-nums',
                    i === last
                      ? 'left-full'
                      : 'bottom-full rounded-md bg-foreground px-1.5 py-0.5 text-background opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                  )}
                >
                  {i !== last && `${p.date} · `}
                  {p.value}
                </span>
              </Dot>
            </li>
          ))}
        </ol>
      </div>
      <p
        aria-hidden="true"
        className="mr-16 ml-3 flex justify-between gap-3 text-xs tabular-nums text-muted-foreground"
      >
        <span>{points[0]?.date}</span>
        {mark && (
          <span className="flex items-center gap-1.5">
            <span className="w-5 border-t border-dashed border-muted-foreground" />
            {mark.label}
          </span>
        )}
        {last > 0 && <span>{points[last]?.date}</span>}
      </p>
    </figure>
  );
}
