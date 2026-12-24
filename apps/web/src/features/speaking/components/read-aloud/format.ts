import { formatRate } from '@/lib/tts-rate';

export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const times = (speed: number) => formatRate(Math.round(speed * 100) / 100);
export const mmss = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const day = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });
export const dayMonth = (at: string) => day.format(new Date(at));
/** Titles are Vietnamese, or the subject line of a Japanese text. */
export const titleLang = (title: string) =>
  /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(title) ? 'ja' : undefined;
