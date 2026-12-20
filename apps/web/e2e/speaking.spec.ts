/**
 * Roadmap M6b G8a + G8c (specs.md S18, S13): Nói – note a real-talk session, add its phrases one by
 * one, fill in a right sentence; then shadow those sentences (g n, grade with keys). The phrases
 * also head the lesson queue (S13), so this file runs after mining.spec (shared e2e server).
 */
import { expect, test } from '@playwright/test';

test('real-talk: note a session, add phrases one by one, fill in a right sentence', async ({
  page,
}) => {
  await page.goto('/speaking');
  await page.getByRole('tab', { name: 'Buổi nói thật' }).click();
  await expect(page.getByText('Chỉ lưu trên máy này')).toBeVisible();
  await page.getByLabel('Bối cảnh').fill('Họp với khách');
  await page.getByLabel('Câu bạn ghi lại').fill('ý muốn nói: cảm ơn');
  await page.getByRole('button', { name: /Thêm câu/ }).click();
  await page.getByRole('button', { name: 'Không nói được' }).last().click();
  await page.getByLabel('Câu bạn ghi lại').last().fill('ý: xin xác nhận');
  await page
    .getByLabel(/Câu đúng/)
    .last()
    .fill('よろしくお願いいたします。');
  await page.keyboard.press('Control+Enter');

  // proposals: nothing was added by itself
  await expect(page.getByRole('heading', { name: 'Đề xuất thêm vào hàng ôn' })).toBeVisible();
  await expect(page.getByText('Không có câu nào chờ.')).toBeVisible();
  const add = page.getByRole('button', { name: 'Thêm vào hàng ôn' });
  await expect(add).toHaveCount(2);
  await add.first().click();
  await expect(page.getByText('✓ Đã thêm')).toHaveCount(1);
  // the first one has no right sentence yet → it waits
  const waiting = page.locator('section', {
    has: page.getByRole('heading', { name: 'Chờ bổ sung câu đúng' }),
  });
  await expect(waiting.getByText('ý muốn nói: cảm ơn')).toBeVisible();
  await waiting.getByLabel(/Câu đúng/).fill('ありがとうございます。');
  await waiting.getByRole('button', { name: 'Lưu câu đúng' }).click();
  await expect(page.getByText('Không có câu nào chờ.')).toBeVisible();

  await page.getByRole('button', { name: 'Thêm vào hàng ôn' }).click();
  await expect(page.getByText('✓ Đã thêm')).toHaveCount(2);
});

test('shadowing: g n, the two sentences, grade with keys, session done, new session', async ({
  page,
}) => {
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
  await expect(page.getByText('1/2')).toBeVisible();
  await expect(page.getByText(/Câu của bạn · Họp với khách/)).toBeVisible();

  // first grade by click (a repeated key press could grade the next sentence too), then a key –
  // the panel's keys are attached by now
  await page.getByRole('button', { name: /Tốt/ }).click();
  await expect(page.getByText('2/2')).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByText('Xong phiên: 2 câu.')).toBeVisible();
  await expect(page.getByText('Hôm nay đã luyện 2 câu')).toBeVisible();

  // a new session: "Chưa" comes first (Enter until the end screen's key is attached)
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Lần trước: Chưa/)).toBeVisible({ timeout: 500 });
  }).toPass();
});
