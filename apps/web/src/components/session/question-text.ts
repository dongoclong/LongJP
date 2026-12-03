/** Labels and speech text of a question (pure – unit-tested). */
import type { QuestionDto } from '@nihongo/shared';
import { vi } from '@/i18n/vi';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
export const isJapanese = (text: string) => JAPANESE.test(text);

/** "Đọc âm On" … shown under the study card. */
export function cardTypeLabel(q: QuestionDto): string {
  const labels = vi.session.cardType;
  if (q.inputMode === 'choice') return labels.choice ?? '';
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

/** Index of the right option of a choice question. */
export function correctChoice(q: QuestionDto): number | null {
  const i = q.choices?.findIndex((c) => q.check.accepted.includes(c)) ?? -1;
  return i >= 0 ? i : null;
}
