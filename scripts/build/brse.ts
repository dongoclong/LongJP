/**
 * BrSE IT terms by project stage (content/brse/terms.yaml, specs.md S19, brse-competency 5.1).
 * Each written form is looked up in JMdict (reading and meanings come from there – never written
 * by hand). A word already built from a JLPT list gets track `brse` and the stage tag; any other
 * word becomes a vocab item of track `brse` (group two of S8.1). Not found / ambiguous → reported.
 */
import type { JlptLevel } from '@nihongo/shared';
import type { BrseTermsContent } from '@nihongo/shared/content';
import type { BuildState } from './model';
import type { VocabCandidate } from './vocab';
import type { WordIndex } from './word-index';

export const BRSE_TAG = 'it';

export interface BrseTerm {
  form: string;
  entSeq: number;
  tag: string;
}

export interface BrseResolution {
  terms: BrseTerm[];
  notFound: string[];
  ambiguous: string[];
}

/** Pure: written forms → JMdict entries (one per form, first stage wins for a repeated word). */
export function resolveBrseTerms(
  content: BrseTermsContent | null,
  index: WordIndex,
): BrseResolution {
  const out: BrseResolution = { terms: [], notFound: [], ambiguous: [] };
  const seen = new Set<number>();
  for (const stage of content?.stages ?? []) {
    for (const form of stage.terms) {
      const r = index.resolve(form, '', { strict: false });
      if (r.entSeq === null) {
        out.notFound.push(form);
        continue;
      }
      if (r.status === 'ambiguous') {
        out.ambiguous.push(`${form} (${r.candidates.join(', ')})`);
        continue;
      }
      if (seen.has(r.entSeq)) continue;
      seen.add(r.entSeq);
      out.terms.push({ form, entSeq: r.entSeq, tag: stage.tag });
    }
  }
  return out;
}

/** Candidates for words not built yet; words already built get track brse + the stage tag. */
export function applyBrseTerms(
  state: BuildState,
  resolution: BrseResolution,
  levelBySeq: Map<number, JlptLevel>,
): VocabCandidate[] {
  const candidates: VocabCandidate[] = [];
  resolution.terms.forEach((t, i) => {
    const id = `v:${t.entSeq}`;
    const item = state.items.get(id);
    if (item) {
      state.items.set(id, {
        ...item,
        tracks: [...new Set([...item.tracks, 'brse' as const])],
        tags: [...new Set([...item.tags, BRSE_TAG, t.tag])],
      });
      return;
    }
    candidates.push({
      form: t.form,
      reading: '', // the build takes JMdict's reading
      level: levelBySeq.get(t.entSeq) ?? null,
      listOrder: 500_000 + i,
      entSeq: t.entSeq,
      tracks: ['brse'],
      tags: [BRSE_TAG, t.tag],
    });
  });
  for (const f of resolution.notFound) state.report.warnings.push(`BrSE term ${f}: not in JMdict`);
  for (const f of resolution.ambiguous)
    state.report.warnings.push(
      `BrSE term ${f}: several JMdict entries – add it as a vocab override`,
    );
  return candidates;
}
