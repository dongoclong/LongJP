/**
 * Copies the downloaded tanos lists (.cache/sources/jlpt-lists) into content/lists/ as
 * n<k>-kanji.txt and n<k>-vocab.tsv. Run after `pnpm content:download`; commit the result.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  formatKanjiList,
  formatVocabList,
  kanjiListHeader,
  levelFromNumber,
  parseSourceKanjiCsv,
  parseSourceVocabCsv,
  vocabListHeader,
} from './lib/jlpt-lists';
import { contentDir, sourcesDir } from './lib/paths';
import { jlptListFiles, readLock } from './lib/sources-lock';

const lock = readLock();
const outDir = path.join(contentDir, 'lists');
mkdirSync(outDir, { recursive: true });

for (const list of jlptListFiles(lock)) {
  const level = levelFromNumber(list.level);
  const text = readFileSync(path.join(sourcesDir, list.file), 'utf8');
  const { license, commit } = lock.jlptLists;
  if (list.kind === 'vocab') {
    const rows = parseSourceVocabCsv(text);
    const noReading = rows.filter((r) => !r.reading).length;
    writeFileSync(
      path.join(outDir, `n${list.level}-vocab.tsv`),
      formatVocabList(vocabListHeader(level, license, commit), rows),
    );
    console.log(`${level} vocab: ${rows.length} rows (${noReading} without a usable reading)`);
  } else {
    const chars = parseSourceKanjiCsv(text);
    writeFileSync(
      path.join(outDir, `n${list.level}-kanji.txt`),
      formatKanjiList(kanjiListHeader(level, license, commit), chars),
    );
    console.log(`${level} kanji: ${chars.length}`);
  }
}
