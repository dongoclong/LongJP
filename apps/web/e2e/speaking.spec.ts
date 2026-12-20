/**
 * Roadmap M6b G8a (specs.md S18): Nói → Shadowing – g n, the sentence, self-grade with a key,
 * the end of the session. The e2e server has one personal sentence (u:e2e-shadowing).
 */
import { expect, test } from '@playwright/test';

test('shadowing: g n, grade with 1, session done, new session', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /^Hôm nay/ })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('n');
  await expect(page).toHaveURL(/\/speaking$/);
  await expect(page.getByRole('heading', { name: 'Nói' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Shadowing' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText('リリースの日は変わりません。')).toBeVisible();
  await expect(page.getByText(/Câu của bạn · Họp với khách/)).toBeVisible();

  // keys attach after the render: press until the grade is saved
  await expect(async () => {
    await page.keyboard.press('1');
    await expect(page.getByText('Xong phiên: 1 câu.')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByText('Hôm nay đã luyện 1 câu')).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page.getByText(/Lần trước: Tốt/)).toBeVisible();
});
