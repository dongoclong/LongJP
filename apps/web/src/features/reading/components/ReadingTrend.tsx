/**
 * Reading speed of the last attempts (specs.md S18 G2): a single-colour line, oldest on the left
 * (design.md §5.5 "đường đơn sắc"), with the average of the last 5 as text. The points are also
 * listed for screen readers.
 */
import type { ReadingSummary } from '@nihongo/shared';
import { vi } from '@/i18n/vi';

const t = vi.reading;
const W = 240;
const H = 48;
const PAD = 4;

export function ReadingTrend({ summary }: { summary: ReadingSummary }) {
  const { trend, avgCpm } = summary;
  if (trend.length === 0) return <p className="text-sm text-muted-foreground">{t.trendEmpty}</p>;

  const max = Math.max(...trend.map((p) => p.cpm));
  const min = Math.min(...trend.map((p) => p.cpm));
  const span = Math.max(1, max - min);
  const x = (i: number) =>
    trend.length === 1 ? W / 2 : PAD + (i * (W - 2 * PAD)) / (trend.length - 1);
  const y = (cpm: number) => H - PAD - ((cpm - min) * (H - 2 * PAD)) / span;
  const points = trend.map((p, i) => `${x(i)},${y(p.cpm)}`).join(' ');

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-xs text-muted-foreground">{t.trend}</figcaption>
      <div className="flex flex-wrap items-end gap-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-12 w-60 text-primary"
          role="img"
          aria-label={t.trend}
        >
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          {trend.map((p, i) => (
            <circle key={p.attemptId} cx={x(i)} cy={y(p.cpm)} r={2} fill="currentColor" />
          ))}
        </svg>
        <span className="text-sm tabular-nums">
          {trend.at(-1)?.cpm} <span className="text-muted-foreground">{t.cpmUnit}</span>
        </span>
      </div>
      {avgCpm !== null && <p className="text-sm text-muted-foreground">{t.avg(avgCpm)}</p>}
      <ol className="sr-only">
        {trend.map((p) => (
          <li key={p.attemptId}>{t.trendPoint(p.studyDay, p.cpm, p.correct, p.total)}</li>
        ))}
      </ol>
    </figure>
  );
}
