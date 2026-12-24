/**
 * Writing exercises (specs.md S16 phần 2) – rows of content.db `exercises`.
 * translationExercises: from Tatoeba jpn–vie pairs, one Việt → Nhật (`translate`, the Japanese sentence
 * is the model answer) and one Nhật → Việt (`translate-ja`, S18 G3: every Vietnamese translation is a
 * model answer) per sentence. Model answers allow self-grading (self-grading when AI is off, S7.1). Level = the hardest JLPT level among the sentence's
 * words (jpn_indices headwords matched to built vocab, one-kana particles skipped); a sentence with a kanji word outside the
 * built levels, or without an index line, is left out.
 */
import type { ContentExerciseKind, JlptLevel, Register, Track } from '@nihongo/shared';
import type { ExerciseContent } from '@nihongo/shared/content';
import { levelRank, pad } from './model';
import { parseIndexLine, SENTENCE_LIMITS } from './sentences';

export interface ExerciseRow {
  id: string;
  kind: ContentExerciseKind;
  jlptLevel: JlptLevel | null;
  register: Register;
  tracks: Track[];
  title: string | null;
  promptVi: string;
  sourceJa: string | null;
  modelAnswers: string[];
  data: Record<string, unknown> | null;
  sortKey: string;
  reviewed: boolean;
  source: string;
}

export interface VocabForLevels {
  form: string;
  forms: string[];
  readings: string[];
  level: JlptLevel | null;
}

const LEVEL_ORDER: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const KANJI = /\p{Script=Han}/u;
/** です/ます endings → neutral (business §6); everything else in Tatoeba reads as casual. */
const POLITE_END =
  /(です|ます|ました|ません|でした|ましょう|ませんか|ください|下さい)(よね|ね|よ|か)?[。！？!?」』…]*$/u;

/** Headword → easiest level of a built word written that way (kana keys only for kana words). */
export function levelIndex(vocab: VocabForLevels[]): Map<string, JlptLevel> {
  const out = new Map<string, JlptLevel>();
  for (const v of vocab) {
    if (!v.level) continue;
    const keys = new Set([v.form, ...(v.forms.length > 0 ? v.forms : v.readings)]);
    for (const key of keys) {
      const known = out.get(key);
      if (!known || LEVEL_ORDER.indexOf(v.level) < LEVEL_ORDER.indexOf(known))
        out.set(key, v.level);
    }
  }
  return out;
}

export function translationExercises(
  indexLines: Iterable<string>,
  sentenceText: ReadonlyMap<number, string>,
  vie: ReadonlyMap<number, string[]>,
  levels: ReadonlyMap<string, JlptLevel>,
): ExerciseRow[] {
  const rows = new Map<number, ExerciseRow[]>();
  for (const line of indexLines) {
    const parsed = parseIndexLine(line);
    if (!parsed || rows.has(parsed.sentenceId)) continue;
    const ja = sentenceText.get(parsed.sentenceId);
    const vis = vie.get(parsed.sentenceId) ?? [];
    const vi = vis[0];
    if (!ja || !vi) continue;
    const chars = [...ja].length;
    if (chars < SENTENCE_LIMITS.minChars || chars > SENTENCE_LIMITS.maxChars) continue;
    let hardest = -1;
    let outside = false;
    for (const token of parsed.tokens) {
      // one-kana headwords are particles (は, で, ね): a kana word of a list must not set the level
      if ([...token.headword].length === 1 && !KANJI.test(token.headword)) continue;
      const level = levels.get(token.headword);
      if (level) hardest = Math.max(hardest, LEVEL_ORDER.indexOf(level));
      else if (KANJI.test(token.headword)) outside = true;
    }
    if (outside || hardest < 0) continue;
    const level = LEVEL_ORDER[hardest] as JlptLevel;
    const common = {
      jlptLevel: level,
      register: (POLITE_END.test(ja) ? 'neutral' : 'casual') as Register,
      tracks: ['jlpt'] as Track[],
      title: null,
      data: null,
      sortKey: `${levelRank(level)}-${pad(chars)}-${pad(parsed.sentenceId, 9)}`,
      reviewed: true, // imported pair, like example sentences (S8.2)
      source: `tatoeba:${parsed.sentenceId}`,
    };
    rows.set(parsed.sentenceId, [
      {
        ...common,
        id: `x:tatoeba:${parsed.sentenceId}`,
        kind: 'translate',
        promptVi: vi,
        sourceJa: null,
        modelAnswers: [ja],
      },
      {
        ...common,
        id: `x:tatoeba-ja:${parsed.sentenceId}`,
        kind: 'translate-ja',
        promptVi: '',
        sourceJa: ja,
        modelAnswers: [...new Set(vis)],
      },
    ]);
  }
  return [...rows.values()]
    .flat()
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.id.localeCompare(b.id));
}

/**
 * Authored exercises (content/exercises): kept with `reviewed` – unreviewed ones never reach Long
 * (S8.2). Ordered after the Tatoeba ones of the same level by file order.
 */
export function authoredExercises(list: ExerciseContent[]): ExerciseRow[] {
  return list
    .filter((x) => !x.deprecated)
    .map((x, i) => ({
      id: x.id,
      kind: x.kind,
      jlptLevel: x.jlptLevel,
      register: x.register,
      tracks: x.tracks,
      title: x.title,
      promptVi: x.promptVi,
      sourceJa: x.sourceJa ?? null,
      modelAnswers: x.modelAnswers ?? [],
      data:
        x.kind === 'email'
          ? { checklist: x.checklist ?? [] }
          : x.kind === 'translate-ja' && x.terms
            ? { terms: x.terms }
            : x.kind === 'roleplay' && x.roleplay
              ? { ...x.roleplay }
              : x.kind === 'present'
                ? { facts: x.facts ?? [], checklist: x.checklist ?? [] }
                : null,
      sortKey: `${levelRank(x.jlptLevel)}-a-${pad(i)}`,
      reviewed: x.reviewed,
      source: x.source,
    }));
}
