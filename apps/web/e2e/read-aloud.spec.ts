/**
 * M9 – Đọc to (specs.md S21), Chrome with a fake microphone and fake speech recognition: read a
 * text sentence by sentence, hear it back later, tick off a talk without AI, delete the recordings.
 * Runs alone or after the other files: it only adds read-aloud attempts.
 */
import { expect, test } from '@playwright/test';

const HEARD = 'ボタンの場所はログインボタンの下でお願いしますリリースの上は変わりました';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const getUserMedia = async () => {
      const audio = new AudioContext();
      const tone = audio.createOscillator();
      const out = audio.createMediaStreamDestination();
      tone.connect(out);
      tone.start();
      return out.stream;
    };
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia } });
    class FakeRecognition {
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {}
      stop() {
        const transcript = (window as unknown as { heard: string }).heard;
        this.onresult?.({ results: [{ isFinal: true, 0: { transcript } }] });
        this.onend?.();
      }
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition });
  });
});

test('level 1: Space through the sentences, the score, the recording is kept', async ({ page }) => {
  await page.goto('/speaking');
  await page.getByRole('tab', { name: 'Đọc to' }).click();
  await page
    .getByRole('listitem')
    .getByRole('button', { name: /^.*Email/ })
    .click();
  await expect(page.getByText(/Bấm micro/)).toBeVisible();
  await page.evaluate((heard) => Object.assign(window, { heard }), HEARD);

  await page.keyboard.press(' ');
  await expect(page.getByText(/^1\/2/)).toBeVisible();
  await page.waitForTimeout(300); // something to record
  await page.keyboard.press(' ');
  await expect(page.getByText(/^2\/2/)).toBeVisible();
  await page.waitForTimeout(300);
  const stored = page.waitForResponse((r) => r.url().endsWith('/recording/2'));
  await page.keyboard.press(' ');

  await expect(page.getByText('máy nghe đúng')).toBeVisible();
  await expect(page.getByText('リリースの上は変わりました').first()).toBeVisible();
  // the second sentence was heard wrong: proposed, not added
  const proposals = page.locator('section', {
    has: page.getByRole('heading', { name: 'Đề xuất thêm vào hàng ôn' }),
  });
  await expect(proposals.getByRole('textbox')).toHaveValue('リリースの日は変わりません。');
  expect((await stored).status()).toBe(200);

  await page.getByRole('button', { name: 'Bài khác' }).click();
  await expect(page.getByRole('img', { name: /%$/ })).toBeVisible(); // one dot in the trend
  await page
    .getByRole('listitem')
    .getByRole('button', { name: /^.*Email/ })
    .click();
  const history = page.locator('section', {
    has: page.getByRole('heading', { name: 'Các lần trước của bài này' }),
  });
  const played = page.waitForResponse((r) => /\/recording\/1$/.test(r.url()));
  await history.getByRole('button', { name: 'Nghe lại' }).click();
  expect((await played).ok()).toBe(true);

  await page.goto('/settings');
  await expect(page.getByText(/^1 lần đọc/)).toBeVisible();
  await page.getByRole('button', { name: 'Xóa hết bản ghi' }).click();
  await page.getByRole('button', { name: 'Xóa hết, điểm vẫn giữ' }).click();
  await expect(page.getByText('Chưa có bản ghi nào.')).toBeVisible();
});

test('level 3 without AI: prepare, type instead, tick the checklist', async ({ page }) => {
  await page.goto('/speaking');
  await page.getByRole('tab', { name: 'Đọc to' }).click();
  await page.getByText('3 · Trình bày').click();
  await page.getByRole('button', { name: /Bắt đầu: vi:tình huống/ }).click();
  await page.getByRole('button', { name: 'Bắt đầu chuẩn bị' }).click();
  await expect(page.getByText('vi:dữ kiện')).toBeVisible();
  await page.getByRole('button', { name: 'Sẵn sàng nói' }).click();
  await page.getByRole('button', { name: 'Gõ thay vì nói' }).click();
  await page.getByRole('textbox').fill('リリースの日は変わりません');
  await page.keyboard.press('Control+Enter');
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: /Lưu điểm/ }).click();
  await expect(page.getByText('1/2 ý')).toBeVisible();
});
