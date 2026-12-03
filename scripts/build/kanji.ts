/**
 * Kanji items from the JLPT lists + KANJIDIC2 (readings, English meanings, strokes), KRADFILE
 * (components) and Hán Việt. Hán Việt priority (architecture.md §5, specs.md S8.2):
 * reviewed override → Unihan kVietnamese → Unihan of a variant (學 for 学) → KANJIDIC2 `vietnam`
 * (last: it mixes in Nôm readings).
 */
import type { JlptLevel } from '@nihongo/shared';
import type { HanVietOverride, KanjiOverride } from '@nihongo/shared/content';
import { type BuildState, levelRank, pad } from './model';
import type { KanjidicChar, UnihanData } from './sources';

export interface HanVietResult {
  values: string[];
  source: string | null;
}

const lower = (values: string[]) => [...new Set(values.map((v) => v.toLocaleLowerCase('vi')))];

export function resolveHanViet(
  char: string,
  sources: { override?: string[]; unihan: UnihanData; kanjidic?: KanjidicChar },
): HanVietResult {
  if (sources.override && sources.override.length > 0)
    return { values: sources.override, source: 'override' };
  const direct = sources.unihan.vietnamese.get(char);
  if (direct && direct.length > 0) return { values: lower(direct), source: 'unihan' };
  for (const variant of sources.unihan.variants.get(char) ?? []) {
    const viaVariant = sources.unihan.vietnamese.get(variant);
    if (viaVariant && viaVariant.length > 0)
      return { values: lower(viaVariant), source: `unihan-variant:${variant}` };
  }
  if (sources.kanjidic && sources.kanjidic.vietnam.length > 0) {
    return { values: lower(sources.kanjidic.vietnam), source: 'kanjidic2' };
  }
  return { values: [], source: null };
}

export interface KanjiInputs {
  chars: { char: string; level: JlptLevel | null; groupTwo: boolean }[];
  kanjidic: Map<string, KanjidicChar>;
  kradfile: Map<string, string[]>;
  unihan: UnihanData;
  overrides: Map<string, KanjiOverride>;
  hanVietOverrides: Map<string, HanVietOverride>;
  ruleRank: Map<string, number>;
}

export function addKanjiItems(state: BuildState, input: KanjiInputs): void {
  for (const { char, level } of input.chars) {
    const id = `k:${char}`;
    const kd = input.kanjidic.get(char);
    if (!kd) {
      state.report.errors.push(`${id}: not in KANJIDIC2`);
      continue;
    }
    const override = input.overrides.get(id);
    const hanVietOverride = input.hanVietOverrides.get(id);
    const hanViet = resolveHanViet(char, {
      override: hanVietOverride?.hanViet ?? override?.hanViet,
      unihan: input.unihan,
      kanjidic: kd,
    });
    const sourceKey = hanViet.source?.split(':')[0] ?? 'missing';
    state.report.hanVietSources[sourceKey] = (state.report.hanVietSources[sourceKey] ?? 0) + 1;
    if (hanViet.values.length === 0) state.report.kanjiMissingHanViet.push(char);

    const ruleIds = override?.rules ?? [];
    const firstRule = ruleIds
      .map((r) => input.ruleRank.get(r))
      .filter((r) => r !== undefined)
      .sort((a, b) => a - b)[0];
    const sortKey =
      firstRule !== undefined
        ? `${levelRank(level)}-0-${pad(firstRule)}`
        : `${levelRank(level)}-1-${pad(kd.frequency ?? 999_999)}-${id}`;

    state.addItem(
      {
        id,
        type: 'kanji',
        jlptLevel: level,
        tracks: override?.tracks ?? ['jlpt'],
        register: override?.register ?? 'neutral',
        skills: ['reading'],
        tags: override?.tags ?? [],
        sortKey,
        reviewed: true, // imported item: learnable with source data (specs.md S8.2)
        deprecated: false,
        source: 'import',
      },
      'kanji',
      {
        char,
        onReadings: kd.on,
        kunReadings: kd.kun,
        hanViet: hanViet.values,
        hanVietSource: hanViet.source,
        meaningsVi: override?.meaningsVi ?? null,
        meaningsEn: kd.meaningsEn,
        strokeCount: kd.strokeCount,
        components: input.kradfile.get(char) ?? [],
        taughtOn: override?.taughtReadings?.on ?? null,
        taughtKun: override?.taughtReadings?.kun ?? null,
        frequency: kd.frequency,
      },
    );
    for (const r of ruleIds) state.addRuleItem(r, id, 'member');
    for (const req of override?.requires ?? []) state.addLink(id, req, 'requires');
  }
}
