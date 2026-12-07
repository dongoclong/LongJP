/**
 * Drafts Vietnamese meanings for JMdict words that have none yet (specs.md S16 phần 2), one
 * batch at a time: `--level` (default N5), `--limit` (default 100). Prints the word count and a
 * token estimate first; only sends with `--yes`. Words that already have a draft or a reviewed
 * meaning are skipped. Drafts go to content/overrides/meanings-vi/<level>.yaml as
 * `source: ai-draft`, `reviewed: false` – Long reviews them on the "Duyệt nghĩa" screen.
 * Only dictionary data (word, reading, English glosses) is sent – nothing personal (S11).
 *
 *   pnpm content:draft-vi -- --level N5 --limit 100          # estimate only
 *   pnpm content:draft-vi -- --level N5 --limit 100 --yes    # send
 */
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import Database from 'better-sqlite3';
import { z } from 'zod';
import {
  appendDrafts,
  BATCH_SIZE,
  batchPrompt,
  cleanMeanings,
  estimateTokens,
  existingKeys,
  type MeaningCandidate,
  type MeaningDraft,
  pickCandidates,
  SYSTEM_PROMPT,
} from './lib/meanings-vi';
import { contentDir, dataDir, repoRoot } from './lib/paths';

const DEFAULT_MODEL = 'claude-haiku-5-5';

const { values } = parseArgs({
  // `pnpm content:draft-vi -- --level N5` passes the `--` through
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    level: { type: 'string', default: 'N5' },
    limit: { type: 'string', default: '100' },
    yes: { type: 'boolean', default: false },
  },
});
const level = values.level?.toUpperCase() as JlptLevel;
const limit = Number(values.limit);
if (!JLPT_LEVELS.includes(level))
  throw new Error(`--level must be one of ${JLPT_LEVELS.join(', ')}`);
if (!Number.isInteger(limit) || limit < 1 || limit > 2000) {
  throw new Error('--limit must be a whole number 1–2000');
}

const envFile = path.join(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const dbFile = path.join(process.env.DATA_DIR ?? dataDir, 'content.db');
if (!existsSync(dbFile)) throw new Error(`${dbFile} not found – run pnpm content:build`);
const db = new Database(dbFile, { readonly: true });
const rows = (
  db
    .prepare(
      `select v.form, v.reading, v.meanings_en as meaningsEn, v.pos
       from vocab v join items i on i.id = v.item_id
       where i.jlpt_level = ? and v.meanings_vi is null and i.deprecated = 0
       order by i.sort_key`,
    )
    .all(level) as { form: string; reading: string; meaningsEn: string; pos: string }[]
).map(
  (r): MeaningCandidate => ({
    form: r.form,
    reading: r.reading,
    meaningsEn: JSON.parse(r.meaningsEn) as string[],
    pos: JSON.parse(r.pos) as string[],
  }),
);
db.close();

const dir = path.join(contentDir, 'overrides', 'meanings-vi');
const words = pickCandidates(rows, existingKeys(dir), limit);
const est = estimateTokens(words);
console.log(
  `${level}: ${rows.length} words without a Vietnamese meaning in content.db; ${words.length} in this batch (others already drafted or over --limit).`,
);
console.log(
  `Estimate: ${est.requests} request(s), ~${est.inputTokens} input + ~${est.outputTokens} output tokens (model ${process.env.AI_MODEL || DEFAULT_MODEL}).`,
);
if (words.length === 0) process.exit(0);
if (!values.yes) {
  console.log('Nothing sent. Add --yes to send this batch.');
  process.exit(0);
}
if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set (.env)');

const replySchema = z.object({
  words: z.array(z.object({ n: z.number().int(), meaningsVi: z.array(z.string()) })),
});
const client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
const model = process.env.AI_MODEL || DEFAULT_MODEL;
mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${level.toLowerCase()}.yaml`);

let written = 0;
let missing = 0;
let usedIn = 0;
let usedOut = 0;
for (let i = 0; i < words.length; i += BATCH_SIZE) {
  const batch = words.slice(i, i + BATCH_SIZE);
  const response = await client.messages.parse({
    model,
    max_tokens: 4000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: batchPrompt(batch) }],
    output_config: { format: zodOutputFormat(replySchema) },
  });
  usedIn += response.usage.input_tokens;
  usedOut += response.usage.output_tokens;
  const byN = new Map((response.parsed_output?.words ?? []).map((w) => [w.n, w.meaningsVi]));
  const drafts: MeaningDraft[] = [];
  batch.forEach((w, k) => {
    const meaningsVi = cleanMeanings(byN.get(k + 1) ?? []);
    if (meaningsVi.length === 0) missing += 1;
    else drafts.push({ form: w.form, reading: w.reading, meaningsVi });
  });
  appendDrafts(file, drafts); // after every batch: an interrupted run keeps what it got
  written += drafts.length;
  console.log(`  ${Math.min(i + BATCH_SIZE, words.length)}/${words.length}`);
}
console.log(
  `Wrote ${written} draft(s) to ${path.relative(repoRoot, file)}${missing ? `; ${missing} word(s) got no answer` : ''}. Used ${usedIn} input + ${usedOut} output tokens.`,
);
console.log('Review them on the "Duyệt nghĩa" screen (Cài đặt → Duyệt nghĩa).');
