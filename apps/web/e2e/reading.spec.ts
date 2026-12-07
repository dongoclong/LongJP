/**
 * Roadmap M6b G2 (specs.md S18): Đọc hiểu – g o, answer with keys 1–4, Enter submits, result with
 * speed, Enter → next passage; 2 new passages a day. Content = READING_CONTENT of the API fixture
 * (content/_examples/passages.yaml, plus copies of the reading passage).
 */
import { expect, test } from '@playwright/test';

test('reading: g o, keys 1–4 + Enter, result and speed, new limit', async ({ page }) => {
  await page.goto('/');
  // the shell binds g-sequences once it has rendered
  await expect(page.getByRole('heading', { name: /^Hôm nay/ })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('o');
  await expect(page).toHaveURL(/\/reading$/);
  await expect(page.getByRole('heading', { name: 'Đọc hiểu' })).toBeVisible();
  await expect(page.getByText('Chưa có lần đọc nào')).toBeVisible();
  await expect(page.getByText('山田さんは何をお願いしていますか。')).toBeVisible();
  await expect(page.getByRole('timer')).toContainText('gợi ý');

  // the right answers of the example: 2 (ボタンを追加すること), 3 (水曜日)
  await page.keyboard.press('2');
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await expect(page.getByText('2/2 câu đúng')).toBeVisible();
  await expect(page.getByText(/Tốc độ đọc: \d+ chữ\/phút/)).toBeVisible();
  await expect(page.getByText(/Đúng hết · Lần ôn tới/)).toBeVisible();
  await expect(page.getByText(/Trung bình 5 lần gần nhất: \d+ chữ\/phút/)).toBeVisible();

  // second new passage: one wrong → Again
  await page.keyboard.press('Enter');
  await expect(page.getByText('Bài mới hôm nay: 1/2')).toBeVisible();
  await expect(page.getByText('2/2 câu đúng')).toBeHidden();
  // the new panel binds 1–4 after it renders: press until the first pick shows
  const first = page.getByRole('button', { name: '1 リリースの日を変えること' });
  await expect(async () => {
    await page.keyboard.press('1');
    await expect(first).toHaveAttribute('aria-pressed', 'true', { timeout: 200 });
  }).toPass();
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await expect(page.getByText('1/2 câu đúng')).toBeVisible();
  await expect(page.getByText(/Sai câu nào → sẽ đọc lại sớm/)).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page.getByText('Hết bài mới hôm nay')).toBeVisible();
});
