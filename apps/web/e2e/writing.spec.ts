/**
 * Roadmap M6 phần 2 (specs.md S16): Luyện viết with AI off – answer → model answer → self-grade
 * (keys 1–3) → next; role-play with model lines; an exercise without a model answer is hidden.
 * Content = WRITING_CONTENT of the API fixture (content/_examples/exercises.yaml).
 */
import { expect, test } from '@playwright/test';

test('writing: g w, register exercise self-graded, role-play without AI', async ({ page }) => {
  await page.goto('/');
  // the shell binds g-sequences once it has rendered
  await expect(page.getByRole('heading', { name: /^Hôm nay/ })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('w');
  await expect(page).toHaveURL(/\/writing$/);
  await expect(page.getByRole('heading', { name: 'Luyện viết' })).toBeVisible();
  await expect(page.getByText('AI đang tắt – xem đáp án mẫu rồi tự chấm.').first()).toBeVisible();

  // email has no model answer → hidden while AI is off (S7.1)
  await page.getByRole('tab', { name: /Email \/ chat/ }).click();
  await expect(page.getByText('1 đề cần AI để chấm')).toBeVisible();
  await expect(page.getByText('Chưa có đề nào đã duyệt cho mục này.')).toBeVisible();

  // register: answer → model answer → "2" (Tạm) → Enter → nothing left of this kind
  await page.getByRole('tab', { name: /Đổi văn phong/ }).click();
  await expect(page.getByText('それは仕様じゃない。')).toBeVisible();
  const box = page.getByRole('textbox', { name: 'Câu trả lời tiếng Nhật' });
  await box.fill('それは仕様ではないです。');
  await box.press('Enter');
  await expect(page.getByText('Đáp án mẫu', { exact: true })).toBeVisible();
  await expect(page.getByText('それは仕様ではありません。')).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.getByText(/^Tạm · Lần ôn tới/)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Đã làm hết đề của mục này')).toBeVisible();

  // role-play: Enter starts; after Long's line the model line; "3" = Chưa
  await page.getByRole('tab', { name: /Nhập vai/ }).click();
  await expect(page.getByRole('heading', { name: 'Gọi món' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('いらっしゃいませ。ご注文は？')).toBeVisible();
  await expect(page.getByText('Gợi ý: gọi món')).toBeVisible();
  const line = page.getByRole('textbox', { name: 'Câu của bạn' });
  await line.fill('コーヒーをください。');
  await line.press('Enter');
  await expect(page.getByText('コーヒーを一つください。')).toBeVisible();
  await expect(page.getByText('Hội thoại đã kết thúc.')).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByText(/^Chưa – sẽ hỏi lại sớm/)).toBeVisible();
});
