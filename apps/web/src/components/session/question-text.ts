/** Labels and speech text of a question (pure – unit-tested). */
import { type QuestionDto, SUB_TELLS_ANSWER } from '@nihongo/shared';
import { vi } from '@/i18n/vi';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
export const isJapanese = (text: string) => JAPANESE.test(text);

/** "Đọc âm On" … shown under the study card. */
export function cardTypeLabel(q: QuestionDto): string {
  const labels = vi.session.cardType;
  if (q.inputMode === 'choice')
    return labels[q.cardType === 'culture-quiz' ? 'culture-quiz' : 'choice'] ?? '';
  if (q.cardType === 'kanji-reading') {
    return labels[q.prompt.asking === 'kun' ? 'kanji-reading-kun' : 'kanji-reading-on'] ?? '';
  }
  return labels[q.cardType] ?? '';
}

/** What R reads aloud: the Japanese of the question, or of the answer when the prompt is not Japanese. */
export function speechText(q: QuestionDto): string | null {
  if (q.prompt.audioText) return q.prompt.audioText;
  const answer = q.check.accepted[0] ?? '';
  if (q.inputMode === 'kana' && isJapanese(answer)) return answer;
  if (isJapanese(q.prompt.text)) return q.prompt.text;
  return isJapanese(answer) ? answer : null;
}

const MEANING_CARDS: string[] = ['vocab-recall', 'vocab-writing'];
/** Glosses shown of a word (specs.md S20): JMdict can have twenty of them. */
const GLOSSES_SHOWN = 3;

/** First glosses of a joined meaning: "person; someone; somebody; …". */
export function shortMeaning(text: string): string {
  const glosses = text.split('; ');
  if (glosses.length <= GLOSSES_SHOWN) return text;
  return `${glosses.slice(0, GLOSSES_SHOWN).join('; ')}; …`;
}

/** Text and small line of the study card, long meanings cut; `after` is for the result only. */
export function shownPrompt(q: QuestionDto): { text: string; sub?: string; after?: string } {
  const { text, sub } = q.prompt;
  if (SUB_TELLS_ANSWER.includes(q.cardType)) return { text, after: sub };
  if (!MEANING_CARDS.includes(q.cardType)) return { text, sub };
  return { text: shortMeaning(text), sub: sub && shortMeaning(sub) };
}

export const shownChoice = (q: QuestionDto, choice: string) =>
  q.cardType === 'culture-quiz' ? choice : shortMeaning(choice);

/** A wrong question as one line: the Japanese to remember, then its reading / meaning / kind. */
export function missedLine(q: QuestionDto): { main: string; note: string } {
  const prompt = q.prompt.text ? shownPrompt(q).text : (q.prompt.audioText ?? '');
  const answer = q.check.accepted[0] ?? '';
  // nothing to add (dictation, a kana word): say what was asked
  if (prompt === answer) return { main: prompt, note: cardTypeLabel(q) };
  const answerFirst = isJapanese(answer) && (!isJapanese(prompt) || q.cardType === 'vocab-writing');
  return answerFirst ? { main: answer, note: prompt } : { main: prompt, note: answer };
}

/** Index of the right option of a choice question. */
export function correctChoice(q: QuestionDto): number | null {
  const i = q.choices?.findIndex((c) => q.check.accepted.includes(c)) ?? -1;
  return i >= 0 ? i : null;
}
