/**
 * Read-only view of one draft (specs.md S19) – what Long checks before approving: explanation,
 * examples, questions with their answers, passage text, model answers. Fields it does not know
 * stay visible in the YAML edit box.
 */
import type { ContentDraft } from '@nihongo/shared';
import type { ReactNode } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { vi } from '@/i18n/vi';
import { QuestionPreview } from './QuestionPreview';

const t = vi.contentReview.fields;
type Json = Record<string, unknown>;

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const list = (v: unknown): Json[] =>
  Array.isArray(v) ? v.filter((x): x is Json => typeof x === 'object' && x !== null) : [];
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 border-t pt-3">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** Japanese with lang="ja"; Vietnamese/other text as it is. */
const Ja = ({ children }: { children: string }) => <JapaneseText>{children}</JapaneseText>;

export function DraftPreview({ draft }: { draft: ContentDraft }) {
  if (draft.kind === 'questions') return <QuestionPreview data={draft.data} />;
  const d = draft.data;
  const explanation = str(d.explanationVi);
  const structure = str(d.structure);
  const examples = list(d.examples);
  const exceptions = list(d.exceptions);
  const questions = list(d.questions);
  const ruleQuestion = typeof d.question === 'object' && d.question ? (d.question as Json) : null;
  // phrases also have `ja` (one sentence) – shown as the sentence below, not as a passage
  const passage = d.situation ? null : str(d.ja);
  const summary = str(d.vi);
  const prompt = str(d.promptVi);
  const source = str(d.sourceJa);
  const models = strings(d.modelAnswers);
  const terms = list(d.terms);
  const checklist = strings(d.checklist);
  const facts = strings(d.facts);
  const situation = str(d.situation);
  const sentence = typeof d.ja === 'string' && situation ? d.ja : null;
  const accepted = strings(d.accepted);
  const altRegisters = list(d.altRegisters);
  // culture stories (business 7.1)
  const story = str(d.storyVi);
  const outcome = str(d.outcomeVi);
  const lesson = str(d.lessonVi);
  const sayings = story ? list(d.phrases) : [];
  const dos = strings(d.dos);
  const donts = strings(d.donts);
  const quiz = story && typeof d.quiz === 'object' && d.quiz ? (d.quiz as Json) : null;

  return (
    <div className="flex flex-col gap-3">
      {story && (
        <Section title={t.story}>
          {str(d.titleJa) && <Ja>{String(d.titleJa)}</Ja>}
          <p className="whitespace-pre-wrap">{story}</p>
        </Section>
      )}
      {outcome && (
        <Section title={t.outcome}>
          <p className="whitespace-pre-wrap">{outcome}</p>
        </Section>
      )}
      {lesson && (
        <Section title={t.lesson}>
          <p className="whitespace-pre-wrap">{lesson}</p>
        </Section>
      )}
      {sayings.length > 0 && (
        <Section title={t.phrases}>
          <ul className="flex flex-col gap-1">
            {sayings.map((p) => (
              <li key={String(p.ja)}>
                <Ja>{String(p.ja)}</Ja>
                <span className="text-muted-foreground"> – {String(p.vi ?? '')}</span>{' '}
                <span className="text-xs text-muted-foreground">{String(p.register ?? '')}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {(dos.length > 0 || donts.length > 0) && (
        <Section title={`${t.dos} / ${t.donts}`}>
          <ul className="flex flex-col gap-0.5 text-sm">
            {dos.map((x) => (
              <li key={`do-${x}`}>✓ {x}</li>
            ))}
            {donts.map((x) => (
              <li key={`dont-${x}`}>✗ {x}</li>
            ))}
          </ul>
        </Section>
      )}
      {quiz && (
        <Section title={t.quiz}>
          <p>{String(quiz.situationVi ?? '')}</p>
          <ol className="flex list-decimal flex-col gap-0.5 pl-5 text-sm">
            {strings(quiz.choices).map((c, i) => (
              <li key={c} className={i + 1 === quiz.answer ? 'font-semibold' : undefined}>
                <Ja>{c}</Ja>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">{String(quiz.explanationVi ?? '')}</p>
        </Section>
      )}
      {situation && (
        <Section title={t.situation}>
          <p>{situation}</p>
        </Section>
      )}
      {sentence && (
        <Section title={t.sentence}>
          <JapaneseText className="text-xl">{sentence}</JapaneseText>
          {accepted.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t.accepted}: <Ja>{accepted.join(' / ')}</Ja>
            </p>
          )}
        </Section>
      )}
      {sentence && summary && (
        <Section title={t.meaning}>
          <p>{summary}</p>
        </Section>
      )}
      {altRegisters.length > 0 && (
        <Section title={t.altRegisters}>
          <ul className="flex flex-col gap-0.5">
            {altRegisters.map((a) => (
              <li key={String(a.ja)}>
                <span className="text-xs text-muted-foreground">{String(a.register)}</span>{' '}
                <Ja>{String(a.ja)}</Ja>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {structure && (
        <Section title={t.structure}>
          <Ja>{structure}</Ja>
        </Section>
      )}
      {explanation && (
        <Section title={t.explanation}>
          <p className="whitespace-pre-wrap">{explanation}</p>
        </Section>
      )}
      {prompt && (
        <Section title={t.prompt}>
          <p className="whitespace-pre-wrap">{prompt}</p>
        </Section>
      )}
      {source && (
        <Section title={t.source}>
          <JapaneseText className="whitespace-pre-wrap text-lg">{source}</JapaneseText>
        </Section>
      )}
      {passage && (
        <Section title={t.text}>
          <JapaneseText className="whitespace-pre-wrap text-lg leading-loose">
            {passage}
          </JapaneseText>
        </Section>
      )}
      {summary && !sentence && (
        <Section title={t.summary}>
          <p>{summary}</p>
        </Section>
      )}
      {examples.length > 0 && (
        <Section title={t.examples}>
          <ul className="flex flex-col gap-1">
            {examples.map((e) => (
              <li key={JSON.stringify(e)}>
                {str(e.ja) ? <Ja>{String(e.ja)}</Ja> : <Ja>{String(e.item ?? e.form ?? '')}</Ja>}
                {str(e.vi) && <span className="text-muted-foreground"> – {String(e.vi)}</span>}
                {str(e.note) && <span className="text-muted-foreground"> – {String(e.note)}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {exceptions.length > 0 && (
        <Section title={t.exceptions}>
          <ul className="flex flex-col gap-1">
            {exceptions.map((e) => (
              <li key={JSON.stringify(e)}>
                <Ja>{String(e.item ?? e.form ?? '')}</Ja>
                {str(e.note) && <span className="text-muted-foreground"> – {String(e.note)}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {ruleQuestion && (
        <Section title={t.question}>
          <p>{String(ruleQuestion.promptVi ?? '')}</p>
          <p className="text-sm">
            {t.answer}: <Ja>{strings(ruleQuestion.accepted).join(' / ')}</Ja>
          </p>
        </Section>
      )}
      {questions.length > 0 && (
        <Section title={t.questions}>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {questions.map((q) => {
              const choices = strings(q.choices);
              const answer = typeof q.answer === 'number' ? choices[q.answer - 1] : null;
              return (
                <li key={String(q.id)} className="flex flex-col gap-0.5">
                  <Ja>{String(q.sentence ?? q.promptJa ?? '')}</Ja>
                  {str(q.vi) && (
                    <span className="text-sm text-muted-foreground">{String(q.vi)}</span>
                  )}
                  {choices.length > 0 && (
                    <span className="text-sm">
                      {choices.map((c, i) => (
                        <span key={c} className={i + 1 === q.answer ? 'font-semibold' : undefined}>
                          {i > 0 && ' · '}
                          {i + 1}. <Ja>{c}</Ja>
                        </span>
                      ))}
                    </span>
                  )}
                  <span className="text-sm">
                    {t.answer}: <Ja>{answer ?? strings(q.accepted).join(' / ')}</Ja>
                  </span>
                  {list(q.nearMiss).map((n) => (
                    <span key={String(n.answer)} className="text-sm text-muted-foreground">
                      {t.nearMiss}: <Ja>{String(n.answer)}</Ja> – {String(n.hint ?? '')}
                    </span>
                  ))}
                </li>
              );
            })}
          </ol>
        </Section>
      )}
      {models.length > 0 && (
        <Section title={t.models}>
          {models.map((m) =>
            // translate-ja answers are Vietnamese; every other model answer is Japanese
            d.kind === 'translate-ja' ? (
              <p key={m} className="whitespace-pre-wrap">
                {m}
              </p>
            ) : (
              <JapaneseText key={m} className="block whitespace-pre-wrap">
                {m}
              </JapaneseText>
            ),
          )}
        </Section>
      )}
      {terms.length > 0 && (
        <Section title={t.terms}>
          <ul>
            {terms.map((x) => (
              <li key={String(x.ja)}>
                <Ja>{String(x.ja)}</Ja> → {String(x.vi)}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {facts.length > 0 && (
        <Section title={t.facts}>
          <ul className="list-disc pl-5">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Section>
      )}
      {checklist.length > 0 && (
        <Section title={t.checklist}>
          <ul className="list-disc pl-5">
            {checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
