/** Trend of one kind of test (specs.md S10.2 "Xu hướng") – the test result and the Stats screen. */
import type { TestTrend } from '@nihongo/shared';
import { TrendLine } from '@/components/common/TrendLine';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';

const t = vi.tests.trend;
const dayMonth = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });

export const trendTitle = (trend: TestTrend) =>
  [vi.tests.kind[trend.kind], trend.jlptLevel].filter(Boolean).join(' ');

export function TestTrendChart({ trend }: { trend: TestTrend }) {
  return (
    <TrendLine
      label={t.label(trendTitle(trend))}
      points={trend.points.map((p) => ({
        key: p.id,
        to: ROUTES.test(p.id),
        share: p.max === 0 ? 0 : p.value / p.max,
        value: `${p.value}/${p.max}`,
        date: dayMonth.format(new Date(p.finishedAt)),
      }))}
      {...(trend.passShare !== null && { mark: { share: trend.passShare, label: t.pass } })}
    />
  );
}
