/**
 * pnpm content:build [--accept-ids] – rebuilds data/content.db from scratch (architecture.md §5).
 * Sources: .cache/sources (pnpm content:download) + content/ (YAML, lists). Writes to a temp file
 * and renames at the end, so a failed build never leaves a half-written content.db behind.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { contentDbPath, contentSchemaSqlFile, loadRootEnv } from '@nihongo/db';
import Database from 'better-sqlite3';
import { assembleContent, BUILD_ITEM_LEVELS } from './build/assemble';
import { loadAuthoredContent } from './build/authored';
import { checkIdSnapshot, formatSnapshot, parseSnapshot } from './build/checks';
import { insertDictionary } from './build/dictionary';
import {
  authoredExercises,
  type ExerciseRow,
  levelIndex,
  translationExercises,
  type VocabForLevels,
} from './build/exercises';
import {
  writeExercises,
  writeJlptQuestions,
  writeKanjiRef,
  writeSentences,
  writeState,
} from './build/insert';
import { resolveHanViet } from './build/kanji';
import { loadJlptLists, resolveListRow } from './build/lists';
import { bankQuestionRows } from './build/questions';
import {
  linkSentences,
  loadTatoeba,
  loadTatoebaVie,
  type VocabForSentences,
} from './build/sentences';
import { loadJmdict, loadKanjidic, loadKradfile, loadUnihan } from './build/sources';
import { WordIndex } from './build/word-index';
import { contentDir } from './lib/paths';
import { readLock } from './lib/sources-lock';

function time<T>(label: string, fn: () => T): T {
  const start = performance.now();
  const result = fn();
  console.log(`  ${label} (${((performance.now() - start) / 1000).toFixed(1)}s)`);
  return result;
}

const acceptIds = process.argv.includes('--accept-ids');
const snapshotFile = path.join(contentDir, 'ids.snapshot.txt');

loadRootEnv();
console.log('Building content.db');
const authored = time('load content/ YAML', () => loadAuthoredContent(contentDir));
const jmdict = time('load JMdict', () => loadJmdict());
const index = time('index words', () => new WordIndex(jmdict.words));
const lists = time('resolve JLPT lists', () => loadJlptLists(contentDir, index));
const kanjidic = time('load KANJIDIC2', () => loadKanjidic());
const kradfile = time('load KRADFILE', () => loadKradfile());
const unihan = time('load Unihan', () => loadUnihan());

const state = time('assemble items', () =>
  assembleContent(authored, {
    index,
    words: index.bySeq,
    lists,
    kanjidic: kanjidic.chars,
    kradfile,
    unihan,
  }),
);
const tatoeba = time('load Tatoeba', () => loadTatoeba());
const sentenceBuild = tatoeba
  ? time('link example sentences', () =>
      linkSentences(
        [...(state.rows.get('vocab')?.entries() ?? [])].map(
          ([itemId, row]) => ({ itemId, ...row }) as unknown as VocabForSentences,
        ),
        tatoeba.indexLines,
        tatoeba.sentenceText,
      ),
    )
  : null;
if (!sentenceBuild) {
  state.report.warnings.push(
    'Tatoeba not downloaded – no example sentences (run pnpm content:download)',
  );
}
// Việt → Nhật and Nhật → Việt exercises from Tatoeba jpn–vie pairs (specs.md S16 phần 2, S18 G3)
const vie = time('load Tatoeba jpn–vie', () => loadTatoebaVie());
const exercises: ExerciseRow[] =
  tatoeba && vie
    ? time('translation exercises', () =>
        translationExercises(
          tatoeba.indexLines,
          tatoeba.sentenceText,
          vie,
          levelIndex(
            [...(state.rows.get('vocab')?.entries() ?? [])].map(([id, row]) => ({
              ...(row as unknown as Omit<VocabForLevels, 'level'>),
              level: state.items.get(id)?.jlptLevel ?? null,
            })),
          ),
        ),
      )
    : [];
if (!vie) {
  state.report.warnings.push(
    'Tatoeba jpn–vie not downloaded – no translation exercises (run pnpm content:download)',
  );
}

// JLPT question bank (specs.md S19 "Chi tiết (g)") – not items, so outside the ID snapshot
const jlptQuestions = bankQuestionRows(authored.questions, {
  resolveWord: (form, reading) => resolveListRow(index, { form, reading, note: '' }).entSeq,
  isBuilt: (id) => state.items.has(id),
  warn: (m) => state.report.warnings.push(m),
  error: (m) => state.report.errors.push(m),
});

const previousIds = existsSync(snapshotFile)
  ? parseSnapshot(readFileSync(snapshotFile, 'utf8'))
  : null;
const idDiff = checkIdSnapshot(state, acceptIds ? null : previousIds, authored.migrations);

const r = state.report;
for (const w of r.warnings) console.warn(`  ! ${w}`);
if (r.errors.length > 0) {
  for (const e of r.errors) console.error(`  ✗ ${e}`);
  console.error(`\nBuild failed with ${r.errors.length} error(s); content.db was not changed.`);
  process.exit(1);
}

const nonEmpty = (list: string[]) => (list.length > 0 ? list : null);

// --- write content.db ---------------------------------------------------------------------------
const target = contentDbPath();
const temp = `${target}.building`;
mkdirSync(path.dirname(target), { recursive: true });
if (existsSync(temp)) rmSync(temp);
const sqlite = new Database(temp);
sqlite.pragma('journal_mode = OFF');
sqlite.pragma('synchronous = OFF');
sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));
time('dictionary tables', () => insertDictionary(sqlite, jmdict.words, lists.levelBySeq));
time('item tables', () => writeState(sqlite, state));
if (sentenceBuild) time('sentence tables', () => writeSentences(sqlite, sentenceBuild, vie));
time('exercises', () =>
  writeExercises(sqlite, [...exercises, ...authoredExercises(authored.exercises)]),
);
time('JLPT questions', () => writeJlptQuestions(sqlite, jlptQuestions));
time('kanji reference', () => {
  const learnable = new Set(
    [...state.items.values()].filter((i) => i.type === 'kanji').map((i) => i.id.slice(2)),
  );
  writeKanjiRef(
    sqlite,
    [...kanjidic.chars.values()]
      .filter((k) => (k.frequency !== null && k.frequency <= 2500) || learnable.has(k.char))
      .map((k) => ({
        char: k.char,
        onReadings: k.on,
        kunReadings: k.kun,
        components: kradfile.get(k.char) ?? [],
        strokeCount: k.strokeCount,
        frequency: k.frequency,
        // study card Hán Việt for kanji outside the learning set (specs.md S20); no overrides here
        hanViet: nonEmpty(resolveHanViet(k.char, { unihan, kanjidic: k }).values),
      })),
  );
});

const move = sqlite.prepare(
  'insert into content_migrations (migration_id, from_id, to_id) values (?, ?, ?)',
);
for (const m of authored.migrations)
  for (const pair of [...m.renames, ...m.merges]) move.run(m.id, pair.from, pair.to);

const lock = readLock();
const info = sqlite.prepare('insert into build_info (key, value) values (?, ?)');
info.run('jmdict', `${jmdict.version} (${jmdict.dictDate})`);
info.run('kanjidic2', `${kanjidic.version} (${kanjidic.dictDate})`);
info.run('unihan', lock.sources.find((s) => s.id === 'unihan')?.url ?? '');
info.run('jlpt_lists', `${lock.jlptLists.repo}@${lock.jlptLists.commit}`);
for (const source of lock.sources.filter((s) => s.rolling)) {
  info.run(source.id, `${source.url} (${source.downloadedAt ?? 'unknown date'})`);
}
info.run('item_levels', BUILD_ITEM_LEVELS.join(','));
time('vacuum', () => sqlite.exec('vacuum'));
sqlite.close();
renameSync(temp, target);

// --- report -------------------------------------------------------------------------------------
const countBy = (type: string) => [...state.items.values()].filter((i) => i.type === type).length;
const reportFile = path.join(path.dirname(target), 'content-build-report.json');
const vocabWithoutSentence = sentenceBuild?.vocabWithoutSentence ?? [];
writeFileSync(
  reportFile,
  `${JSON.stringify({ ...r, idsAdded: idDiff.added, vocabWithoutSentence }, null, 2)}\n`,
);

console.log(`\n✓ ${target}`);
console.log(
  `  items: ${state.items.size} (kanji ${countBy('kanji')}, vocab ${countBy('vocab')}, rule ${countBy('rule')}, grammar ${countBy('grammar')}, other ${state.items.size - countBy('kanji') - countBy('vocab') - countBy('rule') - countBy('grammar')})`,
);
console.log(
  `  JLPT questions: ${jlptQuestions.length} (reviewed ${jlptQuestions.filter((q) => q.reviewed).length})`,
);
console.log(`  Hán Việt sources: ${JSON.stringify(r.hanVietSources)}`);
console.log(
  `  kanji missing Hán Việt: ${r.kanjiMissingHanViet.length}${r.kanjiMissingHanViet.length ? ` (${r.kanjiMissingHanViet.join(' ')})` : ''}`,
);
console.log(
  `  vocab without reviewed Vietnamese meaning: ${r.vocabWithoutVi} (English is shown – specs.md S8.2)`,
);
console.log(
  `  list rows not found in JMdict: ${r.listNotFound.length}${r.listNotFound.length ? ` (${r.listNotFound.join(', ')})` : ''}`,
);
console.log(
  `  list rows skipped as cross-paired source variants (same form resolved on another row): ${r.listCrossPaired.length}`,
);
console.log(
  `  list rows matched to several entries (lowest common ent_seq taken): ${r.listAmbiguous.length}`,
);
console.log(`  unreviewed overrides skipped: ${r.skippedUnreviewedOverrides.length}`);
if (sentenceBuild) {
  console.log(
    `  Tatoeba sentences: ${sentenceBuild.sentences.length} (vocab with a sentence ${countBy('vocab') - vocabWithoutSentence.length}, without ${vocabWithoutSentence.length})`,
  );
}
if (exercises.length > 0) {
  const counts = new Map<string, number>();
  for (const e of exercises)
    counts.set(e.jlptLevel ?? '–', (counts.get(e.jlptLevel ?? '–') ?? 0) + 1);
  const byLevel = [...counts].map(([level, n]) => `${level} ${n}`);
  console.log(
    `  translation exercises (Việt → Nhật + Nhật → Việt): ${exercises.length} (${byLevel.join(', ')})`,
  );
}
console.log(`  full report: ${reportFile}`);

if (acceptIds || previousIds === null) {
  if (acceptIds) {
    writeFileSync(snapshotFile, formatSnapshot(state.items.keys()));
    console.log(
      `  ✓ wrote ${path.relative(process.cwd(), snapshotFile)} (${state.items.size} IDs)`,
    );
  } else {
    console.warn(
      '  ! content/ids.snapshot.txt does not exist – run with --accept-ids once to create it.',
    );
  }
} else if (idDiff.added.length > 0) {
  console.log(
    `  ${idDiff.added.length} new ID(s) since the snapshot – run with --accept-ids to record them.`,
  );
}
