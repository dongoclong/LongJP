/** Small display helpers for item content (pure). */
const viDate = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: 'numeric',
  month: 'numeric',
  timeZone: 'UTC',
});
const viDateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** "2026-12-03" → "thứ Năm, 3/12" */
export const formatStudyDay = (day: string) => viDate.format(new Date(`${day}T00:00:00Z`));
export const formatDateTime = (iso: string) => viDateTime.format(new Date(iso));

/** Hán Việt is written in capitals by convention: tình → TÌNH. */
export const hanVietText = (list: string[], separator = ', ') =>
  list.map((h) => h.toLocaleUpperCase('vi')).join(separator);

/** KANJIDIC kun reading "は.れる" → stem "は" + okurigana "れる". */
export function splitKun(reading: string): { stem: string; okurigana: string } {
  const [stem = '', okurigana = ''] = reading.split('.');
  return { stem, okurigana };
}
