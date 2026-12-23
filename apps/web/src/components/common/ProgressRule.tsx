/**
 * Level progress row (design.md §5.2, §6 Progress): label in the flavor's ink, numbers
 * solid / learned / total, a 10px bar with the solid share over a lighter learned share.
 */
import { cn } from '@/lib/utils';
import { Progress } from './Progress';
import type { Tone } from './tone';

const INK: Partial<Record<Tone, string>> = {
  matcha: 'text-matcha-ink',
  sakura: 'text-sakura-ink',
  fuji: 'text-fuji-ink',
  kihada: 'text-kihada-ink',
  sora: 'text-sora-ink',
};

export function ProgressRule({
  label,
  solid,
  learned,
  total,
  tone = 'matcha',
}: {
  label: string;
  solid: number;
  learned: number;
  total: number;
  /** kanji Sakura, grammar Fuji, words Matcha (design.md §5.2). */
  tone?: Tone;
}) {
  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={cn('font-semibold', INK[tone])}>{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {solid} / {learned} / {total}
        </span>
      </div>
      <Progress value={solid} secondary={learned} total={total} tone={tone} />
    </div>
  );
}
