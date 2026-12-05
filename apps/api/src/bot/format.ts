/** Telegram HTML messages (parse_mode HTML): only <b>, <i>, <code>; everything else escaped. */
export const esc = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const bold = (text: string) => `<b>${esc(text)}</b>`;

/** "2026-12-05" → "5/12" */
export const shortDay = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

export const HTML = { parse_mode: 'HTML' } as const;
