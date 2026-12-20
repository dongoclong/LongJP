/**
 * Roadmap M6.5 (specs.md S17): Giáo trình → lesson → "Học vượt" → "Học bài này", keyboard first.
 * Content = API test fixture + CURRICULUM_LESSONS: Bài 1 = rule r:han-viet-nh-to-ei, 晴, 晴れ
 * (locked: needs 晴) and ～ている (no content); Bài 2 = 学, 学校.
 * The e2e server is shared by every spec, so nothing is learned here – only 晴れ is unlocked,
 * which the other specs do not use.
 */
import { expect, test } from '@playwright/test';

test('curriculum: g l, ↓ Enter, ← →, Học vượt, Học bài này, Esc back', async ({ page }) => {
  await page.goto('/');
  // the shell binds g-sequences once it has rendered
  await expect(page.getByRole('heading', { name: /^Hôm nay/ })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('l');
  await expect(page).toHaveURL(/\/curriculum$/);
  await expect(page.getByRole('heading', { name: 'Giáo trình' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Tiếp tục: Bài 1 · Bài một/ })).toBeVisible();

  // ↓ focuses the first lesson, ↓ again the second; Enter opens the focused one
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/curriculum\/l(:|%3A)n5-02$/);
  await expect(page.getByRole('heading', { name: 'Bài hai' })).toBeVisible();

  // ← previous lesson
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/\/curriculum\/l(:|%3A)n5-01$/);
  await expect(page.getByRole('heading', { name: 'Bài một' })).toBeVisible();
  await expect(page.getByText('2 chờ học · 1 chưa mở · 1 nháp / chưa có nội dung')).toBeVisible();
  const row = (label: string | RegExp) => page.getByRole('listitem').filter({ hasText: label });
  await expect(row('Hán Việt tận cùng -nh')).toContainText('Chờ học');
  await expect(row('～ている')).toContainText('chờ nội dung');

  // "Học vượt" on the locked word (S1.3)
  await expect(row('晴れ')).toContainText('Chưa mở');
  await row('晴れ').getByRole('button', { name: 'Học vượt' }).click();
  await expect(row('晴れ')).toContainText('Chờ học');
  await expect(row('晴れ').getByRole('button', { name: 'Học vượt' })).toHaveCount(0);
  await expect(page.getByText('3 chờ học · 1 nháp / chưa có nội dung')).toBeVisible();

  // Enter (nothing focused) → "Học bài này": the batch starts with the rule of this lesson
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/lesson\?lesson=l(:|%3A)n5-01$/);
  await expect(page.getByText('Mẹo', { exact: true })).toBeVisible();
  await expect(page.getByText('Hán Việt tận cùng -nh → âm On tận cùng イ').first()).toBeVisible();

  // Esc leaves the lesson back to the curriculum lesson, Esc again to the level list
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/curriculum\/l(:|%3A)n5-01$/);
  await expect(page.getByRole('heading', { name: 'Bài một' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/curriculum\?level=N5$/);
});
