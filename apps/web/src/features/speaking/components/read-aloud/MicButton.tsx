/**
 * The big round record button with its sound wave (design.md §5.5 "Speaking / Read-aloud"). The
 * wave moves bars with transform only, straight from the loudness (no re-render); with reduced
 * motion it stays still and the label says that it records.
 */
import { type RefObject, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const BARS = [0.45, 0.7, 1, 0.8, 0.55];

function Wave({ level }: { level: RefObject<number> }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let shown = 0;
    const draw = () => {
      // speech sits around 0.02–0.2: spread it over the height, fall back slowly
      shown = Math.max(Math.min(1, level.current * 7), shown * 0.9);
      const bars = ref.current?.children ?? [];
      for (let i = 0; i < bars.length; i++) {
        (bars[i] as HTMLElement).style.transform =
          `scaleY(${0.12 + 0.88 * shown * (BARS[i % BARS.length] ?? 1)})`;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [level]);
  return (
    <span ref={ref} aria-hidden="true" className="flex h-10 items-center gap-1">
      {BARS.map((h) => (
        <span key={h} className="h-full w-1.5 scale-y-[0.12] rounded-full bg-sakura" />
      ))}
    </span>
  );
}

export function MicButton({
  on,
  label,
  level,
  disabled,
  onClick,
}: {
  on: boolean;
  label: string;
  level: RefObject<number>;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <div className={cn('transition-opacity', !on && 'opacity-0')}>
        <Wave level={level} />
      </div>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onClick}
        className="grid size-20 shrink-0 cursor-pointer place-items-center rounded-full bg-sakura text-white shadow-soft outline-none transition-transform duration-[var(--dur-fast)] hover:brightness-105 focus-visible:ring-[3px] focus-visible:ring-ring active:scale-95 disabled:cursor-default disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="size-9" aria-hidden="true" fill="none">
          {on ? (
            <path
              d="M5 12h13M12.5 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="3.5" width="6" height="10.5" rx="3" fill="currentColor" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
            </g>
          )}
        </svg>
      </button>
      <div className={cn('transition-opacity', !on && 'opacity-0')}>
        <Wave level={level} />
      </div>
    </div>
  );
}
