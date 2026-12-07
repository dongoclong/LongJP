import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { lockFile } from './paths';

export const JLPT_LEVEL_NUMBERS = [1, 2, 3, 4, 5] as const;

const sourceSchema = z.object({
  id: z.enum([
    'jmdict',
    'kanjidic2',
    'kradfile',
    'unihan',
    'tatoeba-indices',
    'tatoeba-sentences',
    'tatoeba-vie-sentences',
    'tatoeba-jpn-vie-links',
  ]),
  license: z.string(),
  url: z.url(),
  file: z.string(),
  sha256: z.string().nullable(),
  /**
   * Re-published under the same URL (Tatoeba, weekly): a cached file is used as is, `--update`
   * downloads it again; sha256 + downloadedAt only record which version was last downloaded (ADR 010).
   */
  rolling: z.boolean().optional(),
  downloadedAt: z.string().nullable().optional(),
});

const lockSchema = z.object({
  $comment: z.string().optional(),
  sources: z.array(sourceSchema),
  jlptLists: z.object({
    license: z.string(),
    repo: z.string(),
    commit: z.string().regex(/^[0-9a-f]{40}$/),
  }),
});

export type SourcesLock = z.infer<typeof lockSchema>;
export type SourceId = z.infer<typeof sourceSchema>['id'];

export function readLock(): SourcesLock {
  return lockSchema.parse(JSON.parse(readFileSync(lockFile, 'utf8')));
}

export function writeLock(lock: SourcesLock): void {
  writeFileSync(lockFile, `${JSON.stringify(lock, null, 2)}\n`);
}

/** Raw CSV files of the tanos lists inside Bluskyo/JLPT_Vocabulary, pinned to the locked commit. */
export function jlptListFiles(lock: SourcesLock) {
  const base = `https://raw.githubusercontent.com/${lock.jlptLists.repo}/${lock.jlptLists.commit}/data`;
  return JLPT_LEVEL_NUMBERS.flatMap((n) => [
    {
      level: n,
      kind: 'vocab' as const,
      url: `${base}/vocab/parsedData/n${n}_vocab_cleaned.csv`,
      file: `jlpt-lists/n${n}_vocab.csv`,
    },
    {
      level: n,
      kind: 'kanji' as const,
      url: `${base}/kanji/parsedData/n${n}_kanji.csv`,
      file: `jlpt-lists/n${n}_kanji.csv`,
    },
  ]);
}
