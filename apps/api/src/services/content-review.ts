/**
 * Reviewing authored drafts in the app (specs.md S19). Reads content/{rules,grammar,phrases,
 * passages,exercises,culture,questions}/*.yaml and, on approval, writes `reviewed: true` for the entry and every question of
 * it into the same file – only the text of that entry changes (comments, blank lines kept). An edited entry is checked
 * with the schema of its file kind before anything is written; its ID cannot change. Entries
 * already reviewed are never touched (CLAUDE.md). Long commits the file and runs content:build.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  type ApproveDraftResponse,
  type ContentDraft,
  type ContentDraftsResponse,
  JLPT_LEVELS,
  REVIEW_KINDS,
  type ReviewKind,
} from '@nihongo/shared';
import { CONTENT_FILE_KINDS } from '@nihongo/shared/content';
import { isMap, isSeq, parse, parseDocument, type YAMLMap } from 'yaml';
import { AppError } from '../errors';

type Json = Record<string, unknown>;

interface Located {
  kind: ReviewKind;
  /** Path under content/, forward slashes. */
  file: string;
  node: YAMLMap;
  data: Json;
  /** Whole text of the file and where the entry sits in it. */
  source: string;
  from: number;
  to: number;
  /** Column of the entry's first key (its lines are indented by this much). */
  column: number;
}

function yamlFiles(contentDir: string, kind: ReviewKind): string[] {
  const dir = path.join(contentDir, kind);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .sort()
    .map((f) => `${kind}/${f}`);
}

function* entries(contentDir: string, kind: ReviewKind): Generator<Located> {
  for (const file of yamlFiles(contentDir, kind)) {
    const source = readFileSync(path.join(contentDir, file), 'utf8');
    const doc = parseDocument(source);
    if (!isSeq(doc.contents)) continue;
    for (const node of doc.contents.items) {
      if (!isMap(node) || !node.range) continue;
      const [from, to] = node.range;
      const column = from - (source.lastIndexOf('\n', from - 1) + 1);
      yield { kind, file, node, data: node.toJSON() as Json, source, from, to, column };
    }
  }
}

const isDraft = (d: Json) => d.reviewed === false && d.deprecated !== true;

function label(kind: ReviewKind, d: Json): string {
  const s = (v: unknown) => (typeof v === 'string' && v ? v : null);
  if (kind === 'grammar') return s(d.pattern) ?? String(d.id);
  if (kind === 'phrases') return s(d.situation) ?? String(d.id);
  if (kind === 'questions')
    return (
      [s(d.type), s(d.section), s(d.sentenceJa) ?? s(d.targetJa) ?? s(d.title)]
        .filter(Boolean)
        .join(' · ') || String(d.id)
    );
  return s(d.title) ?? s(d.titleVi) ?? String(d.id);
}

/** Grammar in syllabus order; the rest from the easiest level up (no level last), then file order. */
const orderOf = (d: Json) => (typeof d.syllabusOrder === 'number' ? d.syllabusOrder : 0);
const levelOf = (d: ContentDraft) => {
  const at = (JLPT_LEVELS as readonly (string | null)[]).indexOf(d.jlptLevel);
  return at < 0 ? JLPT_LEVELS.length : at;
};

export function listDrafts(contentDir: string | null, kind: ReviewKind): ContentDraftsResponse {
  const counts = Object.fromEntries(REVIEW_KINDS.map((k) => [k, 0])) as Record<ReviewKind, number>;
  if (!contentDir || !existsSync(contentDir)) return { counts, drafts: [], available: false };
  const drafts: ContentDraft[] = [];
  for (const k of REVIEW_KINDS) {
    for (const e of entries(contentDir, k)) {
      if (!isDraft(e.data)) continue;
      counts[k] += 1;
      if (k !== kind) continue;
      drafts.push({
        id: String(e.data.id),
        kind: k,
        file: e.file,
        label: label(k, e.data),
        jlptLevel: typeof e.data.jlptLevel === 'string' ? e.data.jlptLevel : null,
        yaml: dedent(e.source.slice(e.from, e.to), e.column),
        data: e.data,
      });
    }
  }
  drafts.sort((a, b) =>
    kind === 'grammar' ? orderOf(a.data) - orderOf(b.data) : levelOf(a) - levelOf(b),
  );
  return { counts, drafts, available: true };
}

/**
 * Text of the entry with every `reviewed: false` line of it (the entry, its questions) set to true.
 * Only those words change – the file keeps its exact layout, comments and blank lines.
 */
const approveText = (text: string) => text.replace(/^(\s*-?\s*reviewed:\s*)false\b/gm, '$1true');

/** The entry's own text without its list indentation – what the edit box shows. */
function dedent(text: string, column: number): string {
  const pad = ' '.repeat(column);
  return text
    .trimEnd()
    .split('\n')
    .map((l, i) => (i > 0 && l.startsWith(pad) ? l.slice(column) : l))
    .join('\n');
}

/** Edited text put back where the entry was: every line after the first indented again. */
function indent(text: string, column: number): string {
  const pad = ' '.repeat(column);
  return text
    .trimEnd()
    .split('\n')
    .map((l, i) => (i === 0 || l === '' ? l : pad + l))
    .join('\n');
}

function snapshotIds(contentDir: string): Set<string> {
  const file = path.join(contentDir, 'ids.snapshot.txt');
  if (!existsSync(file)) return new Set();
  return new Set(
    readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#')),
  );
}

export function approveDraft(
  contentDir: string | null,
  id: string,
  editedYaml?: string,
): ApproveDraftResponse {
  if (!contentDir || !existsSync(contentDir)) {
    throw new AppError(409, 'NO_CONTENT_DIR', 'This server has no content/ folder to write to');
  }
  for (const kind of REVIEW_KINDS) {
    for (const e of entries(contentDir, kind)) {
      if (e.data.id !== id) continue;
      if (!isDraft(e.data)) {
        // reviewed content is never edited by the app (CLAUDE.md)
        throw new AppError(409, 'ALREADY_REVIEWED', `${id} is already reviewed`);
      }
      const { source, from, to, column } = e;
      const original = source.slice(from, to);
      // blank lines / comments after the entry belong to the file layout: keep them
      const tail = /\s*$/.exec(original)?.[0] ?? '';
      let replacement: string;
      if (editedYaml === undefined) {
        replacement = approveText(original);
      } else {
        let edited: unknown;
        try {
          edited = parse(editedYaml);
        } catch (err) {
          throw new AppError(400, 'VALIDATION_ERROR', `YAML: ${(err as Error).message}`);
        }
        if (typeof edited !== 'object' || edited === null || Array.isArray(edited)) {
          throw new AppError(400, 'VALIDATION_ERROR', 'The entry must be one YAML map');
        }
        if ((edited as Json).id !== id) {
          throw new AppError(400, 'VALIDATION_ERROR', `The ID must stay ${id}`);
        }
        replacement = approveText(indent(editedYaml, column)) + tail;
      }
      const next = source.slice(0, from) + replacement + source.slice(to);
      let data: unknown;
      try {
        data = parse(next);
      } catch (err) {
        throw new AppError(400, 'VALIDATION_ERROR', `YAML: ${(err as Error).message}`);
      }
      const result = CONTENT_FILE_KINDS[kind].safeParse(data);
      if (!result.success) {
        const issue = result.error.issues[0];
        const where = issue?.path.join('.') ?? '';
        throw new AppError(400, 'VALIDATION_ERROR', `${where}: ${issue?.message ?? 'invalid'}`);
      }
      writeFileSync(path.join(contentDir, e.file), next, 'utf8');
      // JLPT questions are not items: they are never in the ID snapshot (S19 "Chi tiết (g)")
      const newId = kind !== 'questions' && !snapshotIds(contentDir).has(id);
      return { id, file: e.file, newId };
    }
  }
  throw new AppError(404, 'DRAFT_NOT_FOUND', `No draft ${id}`);
}
