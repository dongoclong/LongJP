/**
 * Preview of one JLPT bank question draft (specs.md S19 "Chi tiết (g)"): the sentence or script,
 * the choices with the right one in bold, and the explanation.
 */
import type { ReactNode } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { JlptSentence } from '@/components/common/JlptSentence';
import { vi } from '@/i18n/vi';

const t = vi.contentReview.fields;
type Json = Record<string, unknown>;

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const list = (v: unknown): Json[] =>
  Array.isArray(v) ? v.filter((x): x is Json => typeof x === 'object' && x !== null) : [];
const text = (v: unknown) => (typeof v === 'string' ? v : '');

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 border-t pt-3">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Choices({ choices, answer }: { choices: string[]; answer: number }) {
  return (
    <ol className="flex list-decimal flex-col gap-0.5 pl-5">
      {choices.map((c, i) => (
        <li key={c} className={i + 1 === answer ? 'font-semibold' : undefined}>
          <JapaneseText>{c}</JapaneseText>
          {i + 1 === answer && <span className="text-xs text-muted-foreground"> ← {t.answer}</span>}
        </li>
      ))}
    </ol>
  );
}

/** 文の組み立て: the right choice is the one in the ★ slot. */
function starAnswer(d: Json): number {
  const order = Array.isArray(d.order) ? (d.order as number[]) : [];
  const slots: string[] = text(d.sentenceJa).match(/\[(?:_|★)\]/g) ?? [];
  return order[slots.indexOf('[★]')] ?? 0;
}

export function QuestionPreview({ data: d }: { data: Json }) {
  const type = text(d.type);
  const choices = strings(d.choices);
  const speakers = new Map(list(d.speakers).map((s) => [text(s.id), text(s.name)]));
  const word = typeof d.word === 'object' && d.word ? (d.word as Json) : null;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <JapaneseText>{type}</JapaneseText>
        {d.section ? (
          <>
            {' · '}
            <JapaneseText>{text(d.section)}</JapaneseText>
          </>
        ) : null}
        {word && (
          <span className="text-muted-foreground">
            {' · '}
            {t.target}: <JapaneseText>{`${text(word.form)}【${text(word.reading)}】`}</JapaneseText>
          </span>
        )}
        {d.grammar ? (
          <span className="text-muted-foreground">
            {' · '}
            {t.target}: {text(d.grammar)}
          </span>
        ) : null}
      </p>
      {d.sentenceJa ? (
        <Section title={t.question}>
          <JlptSentence className="text-lg" text={text(d.sentenceJa)} />
        </Section>
      ) : null}
      {d.targetJa ? (
        <Section title={t.target}>
          <JapaneseText className="text-lg">{text(d.targetJa)}</JapaneseText>
        </Section>
      ) : null}
      {d.passageJa ? (
        <Section title={text(d.title) || t.text}>
          <JapaneseText className="whitespace-pre-wrap">{text(d.passageJa)}</JapaneseText>
        </Section>
      ) : null}
      {list(d.lines).length > 0 && (
        <Section title={t.script}>
          <ul className="flex flex-col gap-0.5">
            {list(d.lines).map((l) => (
              <li key={`${text(l.speaker)}:${text(l.ja)}`}>
                <span className="text-xs text-muted-foreground">
                  <JapaneseText>{speakers.get(text(l.speaker)) ?? text(l.speaker)}</JapaneseText>:{' '}
                </span>
                <JapaneseText>{text(l.ja)}</JapaneseText>
              </li>
            ))}
          </ul>
          {d.questionJa ? (
            <p>
              {t.question}: <JapaneseText>{text(d.questionJa)}</JapaneseText>
            </p>
          ) : null}
        </Section>
      )}
      {choices.length > 0 && (
        <Section title={t.choices}>
          <Choices
            choices={choices}
            answer={type === '文の組み立て' ? starAnswer(d) : Number(d.answer)}
          />
          {type === '文の組み立て' && (
            <p className="text-sm text-muted-foreground">
              {t.order}:{' '}
              <JapaneseText>
                {(Array.isArray(d.order) ? (d.order as number[]) : [])
                  .map((n) => choices[n - 1] ?? '?')
                  .join(' ')}
              </JapaneseText>
            </p>
          )}
        </Section>
      )}
      {list(d.blanks).map((b, i) => (
        <Section key={strings(b.choices).join('|')} title={`（${i + 1}）`}>
          <Choices choices={strings(b.choices)} answer={Number(b.answer)} />
        </Section>
      ))}
      <Section title={t.explanation}>
        <p className="whitespace-pre-wrap">{text(d.explanationVi)}</p>
      </Section>
    </div>
  );
}
