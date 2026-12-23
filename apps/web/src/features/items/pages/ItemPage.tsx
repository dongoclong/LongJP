/** Item detail (business 11): readings, meaning, related rules, foundations, confusables, history. */
import { useParams } from 'react-router';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { ItemProgress } from '@/components/item/ItemProgress';
import { ItemBody, ItemHeading, ItemLink, Section } from '@/components/item/ItemView';
import { vi } from '@/i18n/vi';
import { useItemQuery } from '../hooks/useItem';

const t = vi.item;

export function ItemPage() {
  const { id = '' } = useParams();
  const item = useItemQuery(id);

  if (item.isPending) return <DetailSkeleton />;
  if (item.isError) return <p className="text-destructive">⚠ {t.notFound}</p>;
  const d = item.data;

  return (
    <article className="flex max-w-[70ch] flex-col gap-6">
      <ItemHeading item={d} />
      <ItemBody item={d} />
      {d.rules.length > 0 && (
        <Section title={t.rules}>
          <ul className="flex flex-col divide-y">
            {d.rules.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                <ItemLink id={r.id} labels={{ [r.id]: r.title ?? r.id }} />
                {r.note && <span className="text-sm text-muted-foreground">{r.note}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {d.requires.length > 0 && (
        <Section title={t.requires}>
          <p className="flex flex-wrap gap-x-4 text-xl">
            {d.requires.map((r) => (
              <ItemLink key={r} id={r} labels={d.labels} />
            ))}
          </p>
        </Section>
      )}
      {d.confusable.length > 0 && (
        <Section title={t.confusable}>
          <p className="flex flex-wrap gap-x-4 text-xl">
            {d.confusable.map((r) => (
              <ItemLink key={r} id={r} labels={d.labels} />
            ))}
          </p>
        </Section>
      )}
      <ItemProgress item={d} />
    </article>
  );
}
