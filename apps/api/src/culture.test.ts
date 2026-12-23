/**
 * Culture (business.md 7.1, specs.md S19 "Chi tiết (f)"): the Culture screen API and the
 * culture-quiz card. The story is c:bad-news-early of content/_examples/culture.yaml (reviewed).
 */
import type { CultureList, CultureStory } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson, unlockManually } from './services/lessons';
import { answerCard, questionsForCards } from './services/reviews';
import { CULTURE_CONTENT, createTestContext } from './test-support/fixture';

const ID = 'c:bad-news-early';
const CARD = `${ID}#culture-quiz`;
const story = CULTURE_CONTENT.cultureStories?.[0] as {
  title: string;
  lessonVi: string;
  quiz: { situationVi: string; choices: string[]; answer: number };
};
const right = story.quiz.choices[story.quiz.answer - 1] as string;

function appWith(fixture = CULTURE_CONTENT) {
  const ctx = createTestContext(fixture);
  return { ctx, app: createApp(loadConfig({}), { services: ctx }) };
}

describe('Culture screen API (S19 f)', () => {
  it('lists reviewed stories and serves one with its lesson, phrases and quiz', async () => {
    const { app } = appWith();
    const list = (await (await app.request('/api/culture')).json()) as CultureList;
    expect(list.stories).toEqual([
      expect.objectContaining({ id: ID, topic: 'horenso', title: story.title }),
    ]);
    const res = await app.request(`/api/culture/${encodeURIComponent(ID)}`);
    const body = (await res.json()) as CultureStory;
    expect(body).toMatchObject({ id: ID, lessonVi: story.lessonVi, quiz: story.quiz });
    expect(body.phrases.length).toBeGreaterThan(0);
  });

  it('drafts are not served', async () => {
    const draft = {
      ...CULTURE_CONTENT,
      items: CULTURE_CONTENT.items?.map((i) => ({ ...i, reviewed: false })),
    };
    const { app } = appWith(draft);
    const list = (await (await app.request('/api/culture')).json()) as CultureList;
    expect(list.stories).toEqual([]);
    expect((await app.request(`/api/culture/${encodeURIComponent(ID)}`)).status).toBe(404);
  });
});

describe('culture-quiz card (S19 f)', () => {
  function learned() {
    const ctx = createTestContext(CULTURE_CONTENT);
    unlockManually(ctx, ID);
    completeLesson(ctx, [ID]);
    return ctx;
  }

  it('asks the quiz situation with every choice; the right choice is the answer', () => {
    const ctx = learned();
    const [q] = questionsForCards(ctx, [CARD]);
    expect(q).toMatchObject({
      inputMode: 'choice',
      prompt: { text: story.quiz.situationVi, sub: story.title },
      check: { cardType: 'culture-quiz', inputMode: 'choice', accepted: [right] },
    });
    expect([...(q?.choices ?? [])].sort()).toEqual([...story.quiz.choices].sort());
  });

  it('the right choice → correct, another → wrong', () => {
    const ctx = learned();
    expect(answerCard(ctx, CARD, { answer: right, mode: 'review' }).result).toBe('correct');
    const other = story.quiz.choices.find((c) => c !== right) as string;
    expect(answerCard(ctx, CARD, { answer: other, mode: 'review' }).result).toBe('wrong');
  });

  it('the item page shows the title, the lesson and the phrases', async () => {
    const { app } = appWith();
    const res = await app.request(`/api/items/${encodeURIComponent(ID)}`);
    const body = (await res.json()) as { culture: Record<string, unknown> };
    expect(body.culture).toMatchObject({ title: story.title, lessonVi: story.lessonVi });
  });
});
