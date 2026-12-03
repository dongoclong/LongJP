/**
 * kanji-reading card – specs.md S4.4, S8.2. Asks one kind of reading: On if the kanji has a taught
 * On reading, otherwise Kun. accepted = taught readings of that kind (all KANJIDIC2 readings of that
 * kind when there are no reviewed taughtReadings). Every other valid reading → `other`.
 */

export interface KanjiReadings {
  on: string[];
  kun: string[];
}

/** KANJIDIC2 notation → typeable kana: "は.れる" → "はれる", "-び" → "び". */
export const kanjidicReadingText = (r: string) => r.replace(/[.-]/g, '');

export function kanjiReadingQuestion(
  all: KanjiReadings,
  taught?: KanjiReadings | null,
): { asking: 'on' | 'kun'; accepted: string[]; otherValid: string[] } {
  const source = taught ?? all;
  const asking = source.on.length > 0 ? 'on' : 'kun';
  const accepted = [...new Set(source[asking].map(kanjidicReadingText))];
  const everything = [...all.on, ...all.kun, ...(taught?.on ?? []), ...(taught?.kun ?? [])];
  const otherValid = [...new Set(everything.map(kanjidicReadingText))].filter(
    (r) => !accepted.includes(r),
  );
  return { asking, accepted, otherValid };
}
