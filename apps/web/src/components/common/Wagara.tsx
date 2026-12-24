/**
 * 和柄 – the traditional pattern printed on the head block of a tab (design.md §2.4): one pattern
 * per flavor, drawn in the block's own ink at a few percent, fading out under the text.
 * Decoration only: hidden from screen readers, never on white blocks or behind study text.
 */
import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';
import type { Tone } from './tone';

interface Pattern {
  width: number;
  height: number;
  draw: ReactNode;
}

const PETAL = 'M0-1C-4-4-4.6-9-1.7-12L0-10.2 1.7-12C4.6-9 4-4 0-1Z';
function Blossom({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d={PETAL} transform={`rotate(${a})`} />
      ))}
      <circle r="1.3" />
    </g>
  );
}

const PATTERNS: Record<Exclude<Tone, 'tab' | 'plain'>, Pattern> = {
  // 麻の葉 hemp leaf: grows straight and fast – learning
  matcha: {
    width: 48,
    height: 83.14,
    draw: (
      <path d="M0 0h48M0 41.57h48M0 0l24 41.57L48 0M0 83.14l24-41.57 24 41.57M24 13.86 0 0M24 13.86 48 0M24 13.86v27.71M24 69.28 0 83.14M24 69.28l24 13.86M24 69.28V41.57M0 27.71V0M0 27.71l24 13.86M48 27.71V0M48 27.71 24 41.57M0 55.43v27.71M0 55.43l24-13.86M48 55.43v27.71M48 55.43 24 41.57" />
    ),
  },
  // 小桜 small cherry blossoms: speaking
  sakura: {
    width: 64,
    height: 64,
    draw: (
      <>
        <Blossom x={16} y={17} />
        <Blossom x={48} y={49} turn={24} />
        <circle cx="48" cy="15" r="1.4" />
        <circle cx="16" cy="49" r="1.4" />
      </>
    ),
  },
  // 立涌 rising steam: lines of text, reading
  fuji: {
    width: 40,
    height: 64,
    draw: (
      <path d="M4 0C4 16 16 16 16 32S4 48 4 64M36 0c0 16-12 16-12 32s12 16 12 32M-4 0c0 16-12 16-12 32M44 0c0 16 12 16 12 32" />
    ),
  },
  // 七宝 linked rings without an end: streaks, numbers, tests
  kihada: {
    width: 48,
    height: 48,
    draw: (
      <>
        <circle cx="24" cy="24" r="24" />
        <circle cx="0" cy="0" r="24" />
        <circle cx="48" cy="0" r="24" />
        <circle cx="0" cy="48" r="24" />
        <circle cx="48" cy="48" r="24" />
      </>
    ),
  },
  // 青海波 waves of the sea: digging for words. Each scale covers the ones behind it, so the
  // rings are cut to the visible part of the scale.
  sora: {
    width: 48,
    height: 24,
    draw: (
      <>
        {[23, 16, 9].map((r) => (
          <path key={r} d={`M${24 - r} 24a${r} ${r} 0 0 1 ${2 * r} 0`} />
        ))}
        <path d="M0 1a23 23 0 0 1 11 3.6M48 1a23 23 0 0 0-11 3.6M0 8a16 16 0 0 1 5.5 1M48 8a16 16 0 0 0-5.5 1" />
      </>
    ),
  },
};

export function Wagara({ tone, className }: { tone: Tone; className?: string }) {
  const id = useId();
  const p = tone === 'tab' || tone === 'plain' ? null : PATTERNS[tone];
  if (!p) return null;
  return (
    <svg
      aria-hidden="true"
      className={cn('wagara pointer-events-none absolute inset-0 -z-10 size-full', className)}
    >
      <defs>
        <pattern id={id} width={p.width} height={p.height} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            {p.draw}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
