/**
 * Content of one item – the lesson card and the top of the item/rule pages (design.md §5.4, §5.5):
 * one left-aligned reading column, big text first, sections split by a rule line + small title.
 */
import type { ItemDetailDto } from '@nihongo/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Furigana } from '@/components/common/Furigana';
import { JapaneseText } from '@/components/common/JapaneseText';
import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { hanVietText, splitKun } from './format';

const t = vi.item;

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t pt-4">
      <h2 className="mb-2 text-sm text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** Link to an item or rule page, showing its label (the ID when unknown). */
export function ItemLink({
  id,
  labels,
  className,
}: {
  id: string;
  labels: Record<string, string>;
  className?: string;
}) {
  const label = labels[id] ?? id;
  const to = id.startsWith('r:') ? ROUTES.rule(id) : ROUTES.item(id);
  return (
    <Link to={to} className={cn('text-primary underline-offset-4 hover:underline', className)}>
      {id.startsWith('r:') ? label : <JapaneseText>{label}</JapaneseText>}
    </Link>
  );
}

function Kun({ reading }: { reading: string }) {
  const { stem, okurigana } = splitKun(reading);
  return (
    <span>
      {stem}
      {okurigana && <span className="text-muted-foreground">{okurigana}</span>}
    </span>
  );
}

function Meaning({ vi: viMeanings, en }: { vi: string[] | null; en: string[] }) {
  if (viMeanings && viMeanings.length > 0)
    return <p className="text-lg">{viMeanings.join(', ')}</p>;
  return (
    <p className="text-lg">
      {en.join(', ')} <span className="text-sm text-muted-foreground">({t.meaningEn})</span>
    </p>
  );
}

/** Big text + tags of an item. */
export function ItemHeading({ item, children }: { item: ItemDetailDto; children?: ReactNode }) {
  let main: ReactNode = item.id;
  if (item.kanji) {
    main = (
      <JapaneseText study className="text-study leading-none">
        {item.kanji.char}
      </JapaneseText>
    );
  } else if (item.vocab) {
    main = (
      <Furigana
        form={item.vocab.form}
        reading={item.vocab.reading}
        study
        className="text-study-word"
      />
    );
  } else if (item.grammar) {
    main = <JapaneseText className="text-2xl font-semibold">{item.grammar.pattern}</JapaneseText>;
  } else if (item.rule) {
    main = <span className="text-xl font-semibold">{item.rule.title}</span>;
  } else if (item.phrase) {
    main = <JapaneseText className="text-2xl">{item.phrase.correct}</JapaneseText>;
  }
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>{t.type[item.type] ?? item.type}</span>
        <JlptBadge level={item.jlptLevel} />
        <RegisterTag register={item.register} />
        {item.status && <span>· {t.status[item.status]}</span>}
        {item.phrase && item.phrase.origin !== 'content' && (
          <span>
            · {t.phrase.personal} ({t.phrase.origin[item.phrase.origin] ?? item.phrase.origin})
            {item.phrase.aiSuggested && ` · ${t.phrase.aiSuggested}`}
          </span>
        )}
        {children}
      </div>
      <div>{main}</div>
    </header>
  );
}

/** Readings, meanings, explanation, examples – everything taught about the item. */
export function ItemBody({
  item,
  highlight = [],
}: {
  item: ItemDetailDto;
  /** Rule members being learned right now (lesson) – drawn in Ai. */
  highlight?: string[];
}) {
  const { kanji, vocab, grammar, rule, phrase } = item;
  return (
    <div className="flex flex-col gap-4">
      {phrase && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {phrase.situation && (
            <>
              <dt className="text-muted-foreground">{t.phrase.situation}</dt>
              <dd>{phrase.situation}</dd>
            </>
          )}
          {phrase.recorded && (
            <>
              <dt className="text-muted-foreground">{t.phrase.recorded}</dt>
              <dd>{phrase.recorded}</dd>
            </>
          )}
          {phrase.vi && (
            <>
              <dt className="text-muted-foreground">{t.phrase.meaning}</dt>
              <dd>{phrase.vi}</dd>
            </>
          )}
          {phrase.altRegisters.length > 0 && (
            <>
              <dt className="text-muted-foreground">{t.phrase.otherRegisters}</dt>
              <dd className="flex flex-col gap-0.5">
                {phrase.altRegisters.map((a) => (
                  <span key={a.ja}>
                    <RegisterTag register={a.register} /> <JapaneseText>{a.ja}</JapaneseText>
                  </span>
                ))}
              </dd>
            </>
          )}
        </dl>
      )}
      {kanji && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {kanji.onReadings.length > 0 && (
              <>
                <dt className="text-sm text-muted-foreground">{t.on}</dt>
                <dd>
                  <JapaneseText className="text-lg">{kanji.onReadings.join('、')}</JapaneseText>
                </dd>
              </>
            )}
            {kanji.kunReadings.length > 0 && (
              <>
                <dt className="text-sm text-muted-foreground">{t.kun}</dt>
                <dd>
                  <JapaneseText className="text-lg">
                    {kanji.kunReadings.map((k, i) => (
                      <span key={k}>
                        {i > 0 && '、'}
                        <Kun reading={k} />
                      </span>
                    ))}
                  </JapaneseText>
                </dd>
              </>
            )}
            {kanji.hanViet.length > 0 && (
              <>
                <dt className="text-sm text-muted-foreground">{t.hanViet}</dt>
                <dd className="text-lg">{hanVietText(kanji.hanViet)}</dd>
              </>
            )}
          </dl>
          <Meaning vi={kanji.meaningsVi} en={kanji.meaningsEn} />
          {kanji.strokeCount !== null && (
            <p className="text-sm text-muted-foreground">{t.strokes(kanji.strokeCount)}</p>
          )}
        </>
      )}

      {vocab && (
        <>
          <Meaning vi={vocab.meaningsVi} en={vocab.meaningsEn} />
          {(vocab.forms.length > 1 || vocab.readings.length > 1) && (
            <p className="text-sm text-muted-foreground">
              {t.otherForms}:{' '}
              <JapaneseText>
                {[...new Set([...vocab.forms, ...vocab.readings])]
                  .filter((f) => f !== vocab.form && f !== vocab.reading)
                  .join('、')}
              </JapaneseText>
            </p>
          )}
        </>
      )}

      {grammar && (
        <>
          <p>
            <span className="text-sm text-muted-foreground">{t.structure}: </span>
            <JapaneseText>{grammar.structure}</JapaneseText>
          </p>
          <p className="whitespace-pre-line">{grammar.explanationVi}</p>
          {grammar.notes && <p className="text-sm text-muted-foreground">{grammar.notes}</p>}
          {grammar.examples.length > 0 && (
            <Section title={t.examples}>
              <ul className="flex flex-col gap-3">
                {grammar.examples.map((ex) => (
                  <li key={ex.ja}>
                    <p className="flex items-baseline gap-2">
                      <JapaneseText className="text-lg">{ex.ja}</JapaneseText>
                      <RegisterTag register={ex.register} />
                    </p>
                    <p className="text-sm text-muted-foreground">{ex.vi}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}

      {rule && (
        <>
          <p className="whitespace-pre-line">{rule.explanationVi}</p>
          {rule.members.length > 0 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-2xl">
              {rule.members.map((m) => (
                <Link
                  key={m.id}
                  to={ROUTES.item(m.id)}
                  title={m.note ?? undefined}
                  className={cn(
                    'underline-offset-4 hover:underline',
                    highlight.includes(m.id)
                      ? 'text-primary underline decoration-2'
                      : 'text-foreground',
                  )}
                >
                  <JapaneseText study>{item.labels[m.id] ?? m.id}</JapaneseText>
                </Link>
              ))}
            </p>
          )}
          <NotedItems title={t.examples} list={rule.examples} labels={item.labels} />
          <NotedItems title={t.exceptions} list={rule.exceptions} labels={item.labels} />
        </>
      )}
    </div>
  );
}

function NotedItems({
  title,
  list,
  labels,
}: {
  title: string;
  list: { item: string; note?: string }[];
  labels: Record<string, string>;
}) {
  if (list.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="flex flex-col divide-y">
        {list.map((e) => (
          <li key={e.item} className="flex items-baseline gap-3 py-2">
            <ItemLink id={e.item} labels={labels} className="text-lg" />
            {e.note && <span className="text-sm text-muted-foreground">{e.note}</span>}
          </li>
        ))}
      </ul>
    </Section>
  );
}
