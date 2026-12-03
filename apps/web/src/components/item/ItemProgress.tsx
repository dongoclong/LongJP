/** Cards (FSRS state) and answer history of an item – rows with lines, not cards (design.md §4). */
import type { ItemDetailDto } from '@nihongo/shared';
import { JapaneseText } from '@/components/common/JapaneseText';
import { vi } from '@/i18n/vi';
import { formatDateTime } from './format';
import { Section } from './ItemView';

const t = vi.item;
const typeLabel = (cardType: string) => vi.session.cardType[cardType] ?? cardType;

export function ItemProgress({ item }: { item: ItemDetailDto }) {
  const cards = item.cards ?? [];
  const history = item.history ?? [];
  return (
    <>
      <Section title={t.cards}>
        {cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noCards}</p>
        ) : (
          <ul className="flex flex-col divide-y text-sm">
            {cards.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span>{typeLabel(c.cardType)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {t.due} {formatDateTime(c.due)} · {t.stability(c.stability)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t.history}>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noHistory}</p>
        ) : (
          <ul className="flex flex-col divide-y text-sm">
            {history.map((h) => (
              <li key={h.id} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-4 py-2">
                <span className="text-muted-foreground tabular-nums">
                  {formatDateTime(h.reviewedAt)}
                </span>
                <span>
                  {typeLabel(h.cardType)} · <JapaneseText>{h.answerText}</JapaneseText>
                </span>
                <span>
                  {h.overridden ? `○ ${t.overridden}` : t.result[h.result]}
                  {h.errorType && (
                    <span className="text-muted-foreground">
                      {' '}
                      · {vi.session.errorType[h.errorType]}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
