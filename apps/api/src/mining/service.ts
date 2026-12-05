/**
 * Mining (specs.md S8.3, S11, S16). Customer documents are split here, on this machine
 * (kuromoji); the text and the sentences stay in user.db `mining_entries`. Nothing in this folder
 * may be imported by providers/ai or bot/ (tests check it).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  katakanaToHiragana,
  type MiningAddRequest,
  type MiningAddResponse,
  type MiningParseResponse,
  type MiningWord,
} from '@nihongo/shared';
import { eq, inArray } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import type { Tokenizer } from '../providers/tokenizer';
import { addMiningWord } from '../services/personal';

const SENTENCE_END = /[。！？!?\n]/u;

/** The sentence around `at` (code-unit offset), trimmed. */
function sentenceAt(text: string, at: number): string {
  let start = at;
  while (start > 0 && !SENTENCE_END.test(text[start - 1] as string)) start--;
  let end = at;
  while (end < text.length && !SENTENCE_END.test(text[end] as string)) end++;
  if (end < text.length && text[end] !== '\n') end++; // keep the 。
  return text.slice(start, end).trim();
}

interface DictHit {
  entSeq: number;
  form: string;
  jlptLevel: MiningWord['jlptLevel'];
  meaningsEn: string[];
}

/** JMdict entry of a dictionary form: lemma + reading first; the lemma alone only if unique. */
export function lookup(ctx: ServiceContext, lemma: string, reading: string): DictHit | null {
  const s = contentSchema;
  const seqs = ctx.content
    .select({ entSeq: s.dictForms.entSeq })
    .from(s.dictForms)
    .where(eq(s.dictForms.text, lemma))
    .all()
    .map((r) => r.entSeq);
  if (seqs.length === 0) return null;
  const entries = ctx.content
    .select()
    .from(s.dictEntries)
    .where(inArray(s.dictEntries.entSeq, [...new Set(seqs)]))
    .all();
  const withReading = reading
    ? entries.filter((e) => e.kana.some((k) => katakanaToHiragana(k.text) === reading))
    : [];
  const pool = withReading.length > 0 ? withReading : entries.length === 1 ? entries : [];
  const best = [...pool].sort(
    (a, b) => Number(b.common) - Number(a.common) || a.entSeq - b.entSeq,
  )[0];
  if (!best) return null;
  // keep the spelling of the document when it is one of the entry's own spellings – a word
  // written in kana (いつも, ボタン) must not turn into a rare kanji spelling (何時も, 釦)
  const own = best.kanji.some((k) => k.text === lemma) || best.kana.some((k) => k.text === lemma);
  const form = own ? lemma : (best.kanji[0]?.text ?? best.kana[0]?.text ?? lemma);
  return {
    entSeq: best.entSeq,
    form,
    jlptLevel: best.jlptLevel,
    meaningsEn: best.senses.slice(0, 2).map((x) => x.glosses.slice(0, 3).join('; ')),
  };
}

export function parseText(
  ctx: ServiceContext,
  tokenizer: Tokenizer,
  text: string,
): MiningParseResponse {
  const words = new Map<string, MiningWord>();
  for (const t of tokenizer.tokenize(text)) {
    if (!t.content) continue;
    const reading = t.basicReading;
    const key = `${t.basic}|${reading}`;
    const seen = words.get(key);
    if (seen) {
      seen.count += 1;
      continue;
    }
    const hit = lookup(ctx, t.basic, reading);
    words.set(key, {
      lemma: t.basic,
      surface: t.surface,
      reading,
      count: 1,
      sentence: sentenceAt(text, t.start),
      entSeq: hit?.entSeq ?? null,
      form: hit?.form ?? null,
      jlptLevel: hit?.jlptLevel ?? null,
      status: hit ? 'new' : 'not-in-dictionary',
      meaningsEn: hit?.meaningsEn ?? [],
    });
  }

  // known / queued from item_progress
  const ids = [...words.values()].flatMap((w) => (w.entSeq ? [`v:${w.entSeq}`] : []));
  const progress = new Map(
    ids.length === 0
      ? []
      : ctx.user
          .select()
          .from(userSchema.itemProgress)
          .where(inArray(userSchema.itemProgress.itemId, ids))
          .all()
          .map((p) => [p.itemId, p.status]),
  );
  for (const w of words.values()) {
    if (!w.entSeq) continue;
    const status = progress.get(`v:${w.entSeq}`);
    if (status === 'learning' || status === 'learned') w.status = 'known';
    else if (ctx.index.items.has(`v:${w.entSeq}`)) w.status = 'queued';
  }
  return { words: [...words.values()] };
}

export function addWords(ctx: ServiceContext, body: MiningAddRequest): MiningAddResponse {
  const results: MiningAddResponse['results'] = [];
  for (const w of body.words) {
    const result = addMiningWord(ctx, { entSeq: w.entSeq, form: w.form, reading: w.reading });
    if (result !== 'already-learning') {
      // the context stays here, in user.db only (S11) – never copied into the item
      ctx.user
        .insert(userSchema.miningEntries)
        .values({
          sourceLabel: body.sourceLabel ?? null,
          sourceText: body.sourceText ?? null,
          surface: w.surface,
          lemma: w.lemma,
          sentence: w.sentence,
          status: result,
        })
        .run();
    }
    results.push({ entSeq: w.entSeq, result });
  }
  return { results };
}
