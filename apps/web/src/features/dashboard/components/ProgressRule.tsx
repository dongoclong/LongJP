/**
 * Level progress bar (design.md §6 ProgressRule): 4px, grey 12% track, Wakatake for solid,
 * a lighter Wakatake for learned-not-yet-solid. Numbers: solid / learned / total.
 */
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
  const pct = (n: number) => (total === 0 ? 0 : Math.min(100, (n / total) * 100));
  return (
    <div className="grid grid-cols-[6rem_1fr_auto] items-center gap-4 py-2">
      <span className="text-sm">{label}</span>
      {/* the numbers beside it carry the information; the bar is decoration */}
      <div className="relative h-1 overflow-hidden rounded-sm bg-border" aria-hidden="true">
        <div
          className="absolute inset-y-0 left-0 bg-growth/40"
          style={{ width: `${pct(learned)}%` }}
        />
        <div className="absolute inset-y-0 left-0 bg-growth" style={{ width: `${pct(solid)}%` }} />
      </div>
      <span className="text-sm tabular-nums text-muted-foreground">
        {solid} / {learned} / {total}
      </span>
    </div>
  );
}
