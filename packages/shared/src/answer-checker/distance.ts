/** Edit distance and character diff (by code point, so kana/kanji count as one). */

export function levenshtein(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (x[i - 1] === y[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[y.length] ?? 0;
}

/** Character error rate of `given` against `expected` (0 = identical). */
export function cer(expected: string, given: string): number {
  const length = [...expected].length;
  if (length === 0) return given.length === 0 ? 0 : 1;
  return levenshtein(expected, given) / length;
}

export interface DiffSegment {
  /** equal: in both · missing: in expected only · extra: in given only */
  op: 'equal' | 'missing' | 'extra';
  text: string;
}

/** Longest-common-subsequence diff of expected vs given, adjacent segments merged. */
export function diffChars(expected: string, given: string): DiffSegment[] {
  const x = [...expected];
  const y = [...given];
  const lcs: number[][] = Array.from({ length: x.length + 1 }, () =>
    new Array<number>(y.length + 1).fill(0),
  );
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      const row = lcs[i] as number[];
      row[j] =
        x[i] === y[j]
          ? (lcs[i + 1]?.[j + 1] ?? 0) + 1
          : Math.max(lcs[i + 1]?.[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  const out: DiffSegment[] = [];
  const push = (op: DiffSegment['op'], text: string) => {
    const last = out.at(-1);
    if (last?.op === op) last.text += text;
    else out.push({ op, text });
  };
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      push('equal', x[i] as string);
      i++;
      j++;
    } else if (
      j < y.length &&
      (i >= x.length || (lcs[i]?.[j + 1] ?? 0) >= (lcs[i + 1]?.[j] ?? 0))
    ) {
      push('extra', y[j] as string);
      j++;
    } else {
      push('missing', x[i] as string);
      i++;
    }
  }
  return out;
}
