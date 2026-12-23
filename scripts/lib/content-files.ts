import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CONTENT_FILE_KINDS,
  type ContentFileKind,
  contentKindForPath,
} from '@nihongo/shared/content';
import { parse } from 'yaml';
import type { z } from 'zod';

export interface ContentIssue {
  file: string;
  message: string;
}

export type ParsedContentFile = {
  [K in ContentFileKind]: { file: string; kind: K; data: z.infer<(typeof CONTENT_FILE_KINDS)[K]> };
}[ContentFileKind];

/** All YAML files under content/, as paths relative to content/ with forward slashes, sorted. */
export function listYamlFiles(contentDir: string, options: { includeUnderscoreDirs: boolean }) {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        // Build ignores every directory starting with "_" (e.g. _examples) – architecture.md §5.
        if (entry.name.startsWith('_') && !options.includeUnderscoreDirs) continue;
        walk(full);
      } else if (/\.ya?ml$/.test(entry.name)) {
        out.push(path.relative(contentDir, full).split(path.sep).join('/'));
      }
    }
  };
  walk(contentDir);
  return out.sort();
}

function formatPath(issuePath: PropertyKey[]): string {
  return issuePath
    .map((part, i) =>
      typeof part === 'number' ? `[${part}]` : `${i === 0 ? '' : '.'}${String(part)}`,
    )
    .join('');
}

/** Parses and validates one file. Never throws: problems come back as issues. */
export function loadContentFile(
  contentDir: string,
  relativePath: string,
): { parsed?: ParsedContentFile; issues: ContentIssue[] } {
  const kind = contentKindForPath(relativePath);
  if (!kind) {
    return {
      issues: [
        {
          file: relativePath,
          message: 'no schema for this location (see content/_examples/README.md)',
        },
      ],
    };
  }
  let raw: unknown;
  try {
    raw = parse(readFileSync(path.join(contentDir, relativePath), 'utf8'));
  } catch (err) {
    return { issues: [{ file: relativePath, message: `YAML syntax: ${(err as Error).message}` }] };
  }
  const result = CONTENT_FILE_KINDS[kind].safeParse(raw);
  if (!result.success) {
    return {
      issues: result.error.issues.map((issue) => ({
        file: relativePath,
        message: `${formatPath(issue.path) || '(root)'}: ${issue.message}`,
      })),
    };
  }
  return {
    parsed: { file: relativePath, kind, data: result.data } as ParsedContentFile,
    issues: [],
  };
}

/** IDs declared by a parsed file (items + YAML question IDs), for duplicate detection. */
export function declaredIds(file: ParsedContentFile): string[] {
  switch (file.kind) {
    case 'rules':
    case 'phrases':
    case 'culture':
    case 'templates':
    case 'exercises':
    case 'questions':
      return file.data.map((x) => x.id);
    case 'grammar':
    case 'passages':
      return file.data.flatMap((x) => [x.id, ...x.questions.map((q) => q.id)]);
    case 'migration':
      return [`migration:${file.data.id}`];
    case 'syllabus':
      return [`syllabus:${file.data.level}`];
    case 'curriculum':
      return [`curriculum:${file.data.level}`];
    case 'brse-terms':
      return ['brse-terms'];
    case 'kanji-overrides':
    case 'han-viet':
      return file.data.map((x) => `${file.kind}:${x.item}`);
    case 'vocab-overrides':
      return file.data.map((x) => `vocab-override:${x.form}|${x.reading}`);
  }
}

/** Validates every file; duplicate IDs are checked separately inside real content and inside _examples. */
export function validateContentTree(contentDir: string): {
  files: ParsedContentFile[];
  issues: ContentIssue[];
} {
  const files: ParsedContentFile[] = [];
  const issues: ContentIssue[] = [];
  for (const rel of listYamlFiles(contentDir, { includeUnderscoreDirs: true })) {
    const { parsed, issues: fileIssues } = loadContentFile(contentDir, rel);
    issues.push(...fileIssues);
    if (parsed) files.push(parsed);
  }

  const seen = new Map<string, string>();
  for (const file of files) {
    const scope = file.file.startsWith('_') ? '_' : 'content';
    for (const id of declaredIds(file)) {
      const key = `${scope}|${id}`;
      const first = seen.get(key);
      if (first)
        issues.push({ file: file.file, message: `duplicate ID ${id} (first in ${first})` });
      else seen.set(key, file.file);
    }
  }
  return { files, issues };
}
