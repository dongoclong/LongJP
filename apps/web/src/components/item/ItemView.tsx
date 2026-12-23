/**
 * Content of one item – the lesson card and the top of the item/rule pages (design.md §5.4, §5.5):
 * one left-aligned reading column, big text first, sections split by a rule line + small title.
 */
import type { ItemDetailDto } from '@nihongo/shared';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { Furigana } from '@/components/common/Furigana';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Pill } from '@/components/common/Pill';
import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { TYPE_FLAVOR } from '@/components/common/tone';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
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

/** English glosses shown before "xem thêm" (specs.md S20). */
const EN_SHOWN = 3;

function Meaning({ vi: viMeanings, en }: { vi: string[] | null; en: string[] }) {
  const [all, setAll] = useState(false);
  if (viMeanings && viMeanings.length > 0)
    return <p className="text-lg">{viMeanings.join(', ')}</p>;
  const shown = all ? en : en.slice(0, EN_SHOWN);
  return (
    <p className="leading-relaxed">
      <span
        title={t.meaningEn}
        className="mr-2 rounded-full border border-input px-2 py-px align-[2px] text-xs font-semibold text-muted-foreground"
      >
        <span aria-hidden="true">EN</span>
        <span className="sr-only">{t.meaningEn}</span>
      </span>
      <span>{shown.join(', ')}</span>
      {en.length > EN_SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="ml-2 text-sm text-primary underline-offset-4 hover:underline"
        >
          {all ? t.showLess : t.showMore(en.length - EN_SHOWN)}
        </button>
      )}
    </p>
  );
}

/** One chip per kanji of the word: 暑 THỬ (several readings joined by "/"). */
function KanjiHanViet({ list }: { list: { char: string; hanViet: string[] }[] }) {
  if (list.length === 0) return null;
  return (
    <ul aria-label={t.hanViet} className="flex flex-wrap gap-2">
      {list.map((k) => (
        <li
          key={k.char}
          className="inline-flex items-baseline gap-1.5 rounded-full bg-sakura-bg px-3 py-1 text-sakura-ink"
        >
          <JapaneseText className="text-lg">{k.char}</JapaneseText>
          <span className="text-sm font-semibold tracking-wide">{hanVietText(k.hanViet, '/')}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tatoeba sentences of a word, the word underlined, each with a listen button (S20). */
function WordExamples({
  list,
}: {
  list: { id: string; ja: string; vi: string | null; start: number; length: number }[];
}) {
  if (list.length === 0) return null;
  return (
    <Section title={t.examples}>
      <ul className="flex flex-col gap-3">
        {list.map((ex) => (
          <li key={ex.id}>
            <p className="flex items-baseline gap-2">
              <JapaneseText className="text-lg">
                {ex.ja.slice(0, ex.start)}
                <span className="underline decoration-matcha decoration-2 underline-offset-4">
                  {ex.ja.slice(ex.start, ex.start + ex.length)}
                </span>
                {ex.ja.slice(ex.start + ex.length)}
              </JapaneseText>
              <button
                type="button"
                onClick={() => tts.speak(ex.ja)}
                aria-label={`${t.listen}: ${ex.ja}`}
                className="shrink-0 rounded-md px-2 text-sm text-primary hover:bg-muted"
              >
                ▶ {t.listen}
              </button>
            </p>
            {ex.vi && <p className="text-sm text-muted-foreground">{ex.vi}</p>}
          </li>
        ))}
      </ul>
    </Section>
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
  } else if (item.culture) {
    main = (
      <div className="flex flex-col gap-1">
        <span className="text-xl font-semibold">{item.culture.title}</span>
        {item.culture.titleJa && (
          <JapaneseText className="text-muted-foreground">{item.culture.titleJa}</JapaneseText>
        )}
      </div>
    );
  }
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Pill tone={TYPE_FLAVOR[item.type]}>{t.type[item.type] ?? item.type}</Pill>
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
  const { kanji, vocab, grammar, rule, phrase, culture } = item;
  return (
    <div className="flex flex-col gap-4">
      {culture && (
        <div className="flex flex-col gap-3">
          <p className="rounded-md bg-sora-bg/60 p-4 whitespace-pre-wrap">{culture.lessonVi}</p>
          <ul className="flex flex-col gap-1.5">
            {culture.phrases.map((p) => (
              <li key={p.ja} className="flex flex-col">
                <JapaneseText className="text-lg">{p.ja}</JapaneseText>
                <span className="text-sm text-muted-foreground">{p.vi}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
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
          <KanjiHanViet list={vocab.kanjiHanViet} />
          <Meaning vi={vocab.meaningsVi} en={vocab.meaningsEn} />
          <WordExamples list={vocab.examples} />
          <OtherForms
            list={[...new Set([...vocab.forms, ...vocab.readings])].filter(
              (f) => f !== vocab.form && f !== vocab.reading,
            )}
          />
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

/** "Cách viết khác" folded: opened on demand (S20). */
function OtherForms({ list }: { list: string[] }) {
  if (list.length === 0) return null;
  return (
    <details className="text-sm text-muted-foreground">
      <summary className="w-fit cursor-pointer hover:text-foreground">
        {t.otherForms} ({list.length})
      </summary>
      <JapaneseText className="mt-1 block text-base text-foreground">
        {list.join('、')}
      </JapaneseText>
    </details>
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
