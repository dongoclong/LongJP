/**
 * Roadmap M7 (specs.md S19): Duyệt nội dung – Settings → the review screen, approve a draft with
 * Enter, edit one and approve with Ctrl+Enter. The e2e server reviews a COPY of
 * content/_examples/exercises.yaml (CONTENT_DIR), never the repo's content/.
 */
import { expect, test } from '@playwright/test';

test('content review: approve with Enter, edit then Ctrl+Enter', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('link', { name: /Duyệt nội dung nháp/ }).click();
  await expect(page.getByRole('heading', { name: 'Duyệt nội dung' })).toBeVisible();
  await page.getByRole('tab', { name: /Đề viết/ }).click();
  await expect(page.getByRole('tab', { name: /Đề viết/ })).toContainText('4 nháp');

  // easiest level first (N5); → leaves it for later
  await expect(page.getByText('x:example-roleplay')).toBeVisible();
  await expect(async () => {
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('x:example-register')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByText('それは仕様じゃない。')).toBeVisible();

  // Enter approves – press until the page's keys are attached and the next draft shows
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByText('x:example-email')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByRole('tab', { name: /Đề viết/ })).toContainText('3 nháp');
  await expect(page.getByText(/Đã duyệt 1 mục/)).toBeVisible();

  // E opens the YAML; a broken ID is refused, the right one saves
  await page.keyboard.press('e');
  const box = page.getByLabel('YAML của mục');
  await expect(box).toBeFocused();
  const yaml = await box.inputValue();
  await box.fill(yaml.replace('id: x:example-email', 'id: x:other'));
  await box.press('Control+Enter');
  await expect(page.getByText(/The ID must stay x:example-email/)).toBeVisible();
  await box.fill(yaml.replace('Xác nhận lịch họp', 'Xác nhận lịch họp (đã sửa)'));
  await box.press('Control+Enter');
  await expect(page.getByText('x:example-present')).toBeVisible();
  await expect(page.getByText(/Đã duyệt 2 mục/)).toBeVisible();

  // → skips the last one
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText(/Đã bỏ qua hết nháp/)).toBeVisible();
});
