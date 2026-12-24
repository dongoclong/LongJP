/** Rule detail (business 11): explanation, examples, exceptions, its items, accuracy. */
import { Link, useParams } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { ItemProgress } from '@/components/item/ItemProgress';
import { ItemBody, ItemHeading, Section } from '@/components/item/ItemView';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useRuleQuery } from '../hooks/useRule';

const t = vi.item;

export function RulePage() {
  const { id = '' } = useParams();
  const rule = useRuleQuery(id);

  if (rule.isPending) return <DetailSkeleton />;
  if (rule.isError || !rule.data.rule) return <p className="text-destructive">⚠ {t.notFound}</p>;
  const d = rule.data;
  const r = d.rule;
  if (!r) return null;

  return (
    <article className="flex flex-col gap-6 rounded-xl bg-card p-5 shadow-soft sm:p-8">
      <ItemHeading item={d} />
      <p className="text-sm text-muted-foreground">
        {t.accuracy(d.accuracy?.correct ?? 0, d.accuracy?.total ?? 0)}
      </p>
      <ItemBody item={d} />
      {r.members.length > 0 && (
        <Section title={t.members}>
          <ul className="flex flex-col divide-y">
            {r.members.map((m) => (
              <li key={m.id} className="grid grid-cols-[4rem_1fr_auto] items-baseline gap-x-3 py-2">
                <Link
                  to={ROUTES.item(m.id)}
                  className="tap text-xl text-primary underline-offset-4 hover:underline"
                >
                  <JapaneseText>{d.labels[m.id] ?? m.id}</JapaneseText>
                </Link>
                <span className="text-sm text-muted-foreground">{m.note}</span>
                <span className="text-sm">{m.status ? t.status[m.status] : ''}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {r.question && (
        <Section title={t.question}>
          <p>{r.question.promptVi}</p>
        </Section>
      )}
      <ItemProgress item={d} />
    </article>
  );
}
