/**
 * pnpm content:build – rebuilds data/content.db from scratch (architecture.md §5).
 * Sources: .cache/sources (pnpm content:download) + content/ (YAML, lists). Writes to a temp file
 * and renames at the end, so a failed build never leaves a half-written content.db behind.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { contentDbPath, contentSchemaSqlFile, loadRootEnv } from '@nihongo/db';
import Database from 'better-sqlite3';
import { insertDictionary } from './build/dictionary';
import { loadJlptLists } from './build/lists';
import { loadJmdict } from './build/sources';
import { WordIndex } from './build/word-index';
import { contentDir } from './lib/paths';

function time<T>(label: string, fn: () => T): T {
  const start = performance.now();
  const result = fn();
  console.log(`  ${label} (${((performance.now() - start) / 1000).toFixed(1)}s)`);
  return result;
}

loadRootEnv();
const target = contentDbPath();
const temp = `${target}.building`;
mkdirSync(path.dirname(target), { recursive: true });
if (existsSync(temp)) rmSync(temp);

const sqlite = new Database(temp);
sqlite.pragma('journal_mode = OFF');
sqlite.pragma('synchronous = OFF');
sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));

console.log('Building content.db');
const jmdict = time('load JMdict', () => loadJmdict());
const index = time('index words', () => new WordIndex(jmdict.words));
const lists = time('resolve JLPT lists', () => loadJlptLists(contentDir, index));
time('dictionary tables', () => insertDictionary(sqlite, jmdict.words, lists.levelBySeq));

const info = sqlite.prepare('insert into build_info (key, value) values (?, ?)');
info.run('jmdict', `${jmdict.version} (${jmdict.dictDate})`);

sqlite.exec('vacuum');
sqlite.close();
renameSync(temp, target);
console.log(`✓ ${target}`);
