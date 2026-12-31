/**
 * Level progress row (design.md §5.2, §6 Progress): label, numbers solid / learned / total, a bar
 * with the solid share over a lighter learned share.
 */
import { Progress } from './Progress';

export function ProgressRule({
  label,
  solid,
  learned,
  total,
}: {
  label: string;
  solid: number;
  learned: number;
  total: number;
}) {
  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {solid} / {learned} / {total}
        </span>
      </div>
      <Progress value={solid} secondary={learned} total={total} />
    </div>
  );
}
