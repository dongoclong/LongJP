/**
 * Roadmap M6 (part 1): Mining – paste, split on this machine, add the unknown word, find it first
 * in the lesson queue. Dictionary rows: MINING_DICT of the API test fixture (テストゴ is synthetic).
 * AI is off in e2e: no "Giải thích câu" button.
 */
import { expect, test } from '@playwright/test';

test('mining: paste → split → add the new word → it heads the lesson queue', async ({ page }) => {
  await page.goto('/mining');
  await page.getByLabel('Dán email / ticket / spec tiếng Nhật').fill('テストゴの会議。');
  await page.keyboard.press('Control+Enter');

  const fresh = page.getByRole('checkbox', { name: /テストゴ/ });
  await expect(fresh).toBeChecked({ timeout: 30_000 }); // the tokenizer loads its dictionary once
  await expect(page.getByRole('checkbox', { name: /会議/ })).not.toBeChecked(); // already queued
  await expect(page.getByRole('button', { name: /Giải thích câu/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Thêm 1 từ vào hàng học' }).click();
  await expect(page.getByText(/Đã thêm 1 từ mới/)).toBeVisible();

  const next = await (await page.request.get('/api/lessons/next')).json();
  expect(next.batch.itemIds[0]).toBe('v:9100001');
});
