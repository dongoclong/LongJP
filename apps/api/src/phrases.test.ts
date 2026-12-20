/**
 * Content phrases (specs.md S19, S4.4): phrase-recall cards graded on the server. The phrase is
 * p:otesuu-desu-ga-kakunin of content/_examples/phrases.yaml (reviewed by Long).
 */
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson, unlockManually } from './services/lessons';
import { answerCard, questionsForCards } from './services/reviews';
import { createTestContext, PHRASE_CONTENT } from './test-support/fixture';

const ID = 'p:otesuu-desu-ga-kakunin';
const CARD = `${ID}#phrase-recall`;
const row = PHRASE_CONTENT.phrases?.[0] as {
  ja: string;
  vi: string;
  situation: string;
  altRegisters: { register: string; ja: string }[];
};

function learned() {
  const ctx = createTestContext(PHRASE_CONTENT);
  unlockManually(ctx, ID);
  completeLesson(ctx, [ID]);
  // a stand-in for kuromoji: readings are the text itself
  ctx.sentenceReading = (text) => text;
  return ctx;
}

describe('content phrase-recall (S19)', () => {
  it('asks the situation with the meaning; the sentence and the other registers are the check', () => {
    const ctx = learned();
    const [q] = questionsForCards(ctx, [CARD]);
    expect(q).toMatchObject({
      inputMode: 'ime',
      prompt: { text: row.situation, sub: row.vi },
      check: { cardType: 'phrase-recall', accepted: [row.ja], altRegisters: row.altRegisters },
    });
  });

  it('grades as S4.4: the sentence → correct, another register → near, else wrong', () => {
    const ctx = learned();
    expect(answerCard(ctx, CARD, { answer: row.ja, mode: 'review' }).result).toBe('correct');
    const casual = row.altRegisters.find((a) => a.register === 'casual')?.ja ?? '';
    const near = answerCard(ctx, CARD, { answer: casual, mode: 'review' });
    expect(near).toMatchObject({ result: 'near', errorType: 'wrong-register' });
  });

  it('the item page shows the phrase, its meaning and the other registers', async () => {
    const ctx = learned();
    const app = createApp(loadConfig({}), { services: ctx });
    const res = await app.request(`/api/items/${encodeURIComponent(ID)}`);
    const body = (await res.json()) as { type: string; phrase: Record<string, unknown> };
    expect(body.type).toBe('phrase');
    expect(body.phrase).toMatchObject({
      origin: 'content',
      situation: row.situation,
      correct: row.ja,
      vi: row.vi,
      altRegisters: row.altRegisters,
    });
  });
});
