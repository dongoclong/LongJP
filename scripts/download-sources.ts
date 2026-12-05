/**
 * Downloads imported data sources into .cache/sources (gitignored) – architecture.md §5.
 *   pnpm content:download            download what is missing, verify sha256 from content/sources.lock.json
 *   pnpm content:download --update   move jmdict-simplified + JLPT lists to their latest versions first
 *                                    and download rolling sources (Tatoeba) again
 *   pnpm content:download --refresh-rolling   only download rolling sources (Tatoeba) again
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sourcesDir } from './lib/paths';
import { jlptListFiles, readLock, type SourcesLock, writeLock } from './lib/sources-lock';

const sha256 = (buf: Uint8Array) => createHash('sha256').update(buf).digest('hex');

async function fetchBytes(url: string): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'nihongo-app-content-download' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (attempt >= 3) throw err;
      console.warn(`  retry ${attempt} after error: ${(err as Error).message}`);
    }
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await fetchBytes(url))) as T;
}

async function updateLock(lock: SourcesLock): Promise<void> {
  const release = await fetchJson<{
    tag_name: string;
    assets: { name: string; browser_download_url: string }[];
  }>('https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest');
  const assetPrefix: Record<string, string> = {
    jmdict: 'jmdict-eng-3',
    kanjidic2: 'kanjidic2-en-',
    kradfile: 'kradfile-',
  };
  for (const source of lock.sources) {
    const prefix = assetPrefix[source.id];
    if (!prefix) continue;
    const asset = release.assets.find(
      (a) => a.name.startsWith(prefix) && a.name.endsWith('.json.zip'),
    );
    if (!asset) throw new Error(`No ${prefix}*.json.zip in jmdict-simplified ${release.tag_name}`);
    if (asset.browser_download_url !== source.url) {
      source.url = asset.browser_download_url;
      source.sha256 = null;
    }
  }
  const commit = await fetchJson<{ sha: string }>(
    `https://api.github.com/repos/${lock.jlptLists.repo}/commits/main`,
  );
  lock.jlptLists.commit = commit.sha;
  console.log(
    `Updated lock: jmdict-simplified ${release.tag_name}, JLPT lists ${commit.sha.slice(0, 7)}`,
  );
}

async function main() {
  const lock = readLock();
  if (process.argv.includes('--update')) await updateLock(lock);

  mkdirSync(path.join(sourcesDir, 'jlpt-lists'), { recursive: true });

  const refreshRolling =
    process.argv.includes('--update') || process.argv.includes('--refresh-rolling');
  for (const source of lock.sources) {
    const target = path.join(sourcesDir, source.file);
    mkdirSync(path.dirname(target), { recursive: true });
    if (source.rolling && existsSync(target) && !refreshRolling) {
      if (!source.sha256) {
        source.sha256 = sha256(readFileSync(target));
        source.downloadedAt = statSync(target).mtime.toISOString().slice(0, 10);
      }
      console.log(`✓ ${source.id} (cached – rolling source, --refresh-rolling downloads it again)`);
      continue;
    }
    if (existsSync(target) && source.sha256 && sha256(readFileSync(target)) === source.sha256) {
      console.log(`✓ ${source.id} (cached)`);
      continue;
    }
    console.log(`↓ ${source.id} ${source.url}`);
    const bytes = await fetchBytes(source.url);
    const hash = sha256(bytes);
    if (source.rolling) {
      source.downloadedAt = new Date().toISOString().slice(0, 10);
    } else if (source.sha256 && source.sha256 !== hash) {
      throw new Error(`sha256 mismatch for ${source.id}: expected ${source.sha256}, got ${hash}`);
    }
    source.sha256 = hash;
    writeFileSync(target, bytes);
    console.log(`  ${(bytes.length / 1024 / 1024).toFixed(1)} MB`);
  }

  // JLPT lists are pinned by commit SHA, so the content cannot change under the same URL.
  for (const list of jlptListFiles(lock)) {
    const target = path.join(sourcesDir, list.file);
    const marker = `${target}.commit`;
    if (
      existsSync(target) &&
      existsSync(marker) &&
      readFileSync(marker, 'utf8') === lock.jlptLists.commit
    ) {
      continue;
    }
    writeFileSync(target, await fetchBytes(list.url));
    writeFileSync(marker, lock.jlptLists.commit);
  }
  console.log(`✓ JLPT lists @ ${lock.jlptLists.commit.slice(0, 7)}`);

  writeLock(lock);
  console.log(`Sources ready in ${sourcesDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
