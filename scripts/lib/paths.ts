import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const contentDir = path.join(repoRoot, 'content');
export const sourcesDir = path.join(repoRoot, '.cache', 'sources');
export const lockFile = path.join(contentDir, 'sources.lock.json');
export const dataDir = path.join(repoRoot, 'data');
