/**
 * Roadmap M4: one review session, keyboard only, covering ○ / △ / × / "âm khác" / Z.
 * Content = API test fixture (content/_examples): kanji 晴 + rule r:han-viet-nh-to-ei.
 * Expected grading comes from docs/test-cases/answer-checker.yaml (はれ → other, せ → near).
 * Needs a fresh user.db: every `playwright test` run starts a new e2e server (no --repeat-each).
 */
import { expect, type Page, test } from '@playwright/test';

const KANA_BOX = 'Gõ cách đọc (romaji tự thành kana)';
const VI_BOX = 'Gõ nghĩa tiếng Việt';

/** Position of an element once the question's entrance animation is over. */
async function settledBox(page: Page, label: string) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );
  return page.getByLabel(label).boundingBox();
}

test('review session: × then Z, ○, other, △ then ○ – keyboard only, no layout shift', async ({
  page,
  request,
}) => {
  // learn the first lesson batch (rule + 晴) – its 3 new cards are due now
  const lesson = await request.post('/api/lessons/complete', {
    data: { itemIds: ['r:han-viet-nh-to-ei', 'k:晴'] },
  });
  expect(lesson.ok()).toBe(true);

  await page.goto('/');
  await expect(page.getByText('cần ôn')).toBeVisible();
  // the primary action is "Bắt đầu ôn"; keys attach after the render – press until it opens
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/review$/, { timeout: 300 });
  }).toPass();
  const result = page.getByTestId('result');

  // 1. 晴 → meaning: wrong ×, then Z "Tôi đúng"
  const viBox = page.getByLabel(VI_BOX);
  await expect(viBox).toBeFocused();
  const boxBefore = await settledBox(page, VI_BOX);
  await page.keyboard.type('mưa to');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: 'Sai' })).toBeVisible();
  await expect(result).toContainText('Đáp án');
  expect(await settledBox(page, VI_BOX)).toEqual(boxBefore); // the result area was reserved
  await page.keyboard.press('z');
  await expect(result).toContainText('Tôi đúng');
  await page.keyboard.press('Enter');

  // 2. rule question: right first time ○
  const kanaBox = page.getByLabel(KANA_BOX);
  await expect(kanaBox).toBeFocused();
  await page.keyboard.type('i');
  await expect(kanaBox).toHaveValue('い');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: 'Đúng' })).toBeVisible();
  await page.keyboard.press('Enter');

  // 3. 晴 → On reading: Kun is "another reading", せ is near (long vowel), then right
  await expect(page.getByText('Đọc âm On')).toBeVisible();
  await expect(kanaBox).toBeFocused();
  const cardBefore = await settledBox(page, KANA_BOX);
  await page.keyboard.type('hare');
  await page.keyboard.press('Enter');
  await expect(result).toContainText('đang hỏi âm khác');
  await expect(kanaBox).toHaveValue('');
  await page.keyboard.type('se');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: 'Gần đúng' })).toBeVisible();
  await expect(result).toContainText('sai trường âm');
  await expect(kanaBox).toHaveValue('せ'); // kept to fix
  await page.keyboard.type('i');
  await page.keyboard.press('Enter');
  await expect(result).toContainText('Đúng ở lần gõ lại');
  expect(await settledBox(page, KANA_BOX)).toEqual(cardBefore);
  await page.keyboard.press('Enter');

  // end of session → the day is counted: the hanko is stamped (M5b, specs.md S3.7);
  // any key skips it without also acting on the page below
  await expect(page.getByText('Xong phiên')).toBeVisible();
  await expect(page.getByText('3 / 3 câu đúng')).toBeVisible();
  const stamp = page.getByRole('dialog', { name: 'Hôm nay đã học xong!' });
  await expect(stamp).toBeVisible();
  await page.keyboard.press('Space');
  await expect(stamp).toBeHidden();
  await expect(page).toHaveURL(/\/review$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: /1日/ })).toBeVisible();

  // the server kept every answer
  const item = await (await request.get(`/api/items/${encodeURIComponent('k:晴')}`)).json();
  const history = item.history as {
    cardType: string;
    result: string;
    rating: string;
    overridden: boolean;
  }[];
  expect(history).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ cardType: 'kanji-meaning', result: 'wrong', overridden: true }),
      expect.objectContaining({ cardType: 'kanji-reading', result: 'near', rating: 'Hard' }),
    ]),
  );
});
