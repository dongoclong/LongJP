/**
 * Roadmap M5: a kanji test made automatically, answered with the keyboard only, graded on hand-in.
 * Content = API test fixture (kanji 晴, 学); the e2e server sets kanjiTest.minKanji = 1.
 * The paper has no right answers, so the test answers at random and checks the result screen
 * (wrong answers → "Ôn ngay các câu sai"); due dates, 60/40 selection and S10.1 are covered by
 * apps/api/src/tests.test.ts.
 */
import { expect, test } from '@playwright/test';

test('kanji test: 1–4, flag, hand in with N + Enter, result lists wrong and flagged', async ({
  page,
  request,
}) => {
  const learned = await request.post('/api/lessons/complete', { data: { itemIds: ['k:学'] } });
  expect(learned.ok()).toBe(true);
  const created = await request.post('/api/tests', { data: { kind: 'kanji' } });
  expect(created.status()).toBe(201);
  const body = (await created.json()) as { status: string; paper: { id: number } };
  expect(body.status).toBe('open');

  await page.goto(`/tests/${body.paper.id}`);
  const choices = page.getByRole('list', { name: 'Các lựa chọn' });
  await expect(choices.getByRole('button')).toHaveCount(4);
  await expect(page.getByRole('timer')).toHaveText(/^1[12]:\d\d$/);
  await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();

  // first question: choose 2, flag it, go on; the rest stays unanswered
  await page.keyboard.press('2');
  await expect(choices.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('m');
  await expect(page.getByText('⚑ đã đánh dấu', { exact: false }).first()).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText(/^2 \/ \d+$/)).toBeVisible();

  // hand in: the dialog warns about unanswered questions, Enter confirms
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog', { name: 'Nộp bài?' });
  await expect(dialog).toContainText('chưa trả lời');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: /Test kanji · Kết quả/ })).toBeVisible();
  await expect(page.getByText(/câu đúng$/)).toBeVisible();
  // at least the unanswered ones are wrong → their cards are due now
  await expect(page.getByRole('button', { name: /Ôn ngay các câu sai/ })).toBeVisible();
  await expect(page.getByText('Câu sai và câu đánh dấu')).toBeVisible();
  await expect(page.getByText('chưa trả lời').first()).toBeVisible();

  // reopening the paper shows the result, not the questions
  await page.reload();
  await expect(page.getByRole('heading', { name: /Kết quả/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/review$/);
});
