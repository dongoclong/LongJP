/**
 * Reviewing AI drafts of Vietnamese meanings (specs.md S16 phần 2). Reads and edits
 * content/overrides/meanings-vi/*.yaml in place (comments kept): accept = Long's meanings +
 * `reviewed: true`, reject = the draft entry is removed. Entries already reviewed are never
 * touched. Long commits the file and runs `pnpm content:build`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { JlptLevel, MeaningDraft, MeaningDraftsResponse } from '@nihongo/shared';
import { isMap, isSeq, parseDocument, type YAMLMap } from 'yaml';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';

interface Entry {
  file: string;
  form: string;
  reading: string;
  meaningsVi: string[];
  reviewed: boolean;
}

const yamlFiles = (dir: string) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.yaml'))
        .sort()
    : [];

function readEntries(dir: string): Entry[] {
  const out: Entry[] = [];
  for (const file of yamlFiles(dir)) {
    const doc = parseDocument(readFileSync(path.join(dir, file), 'utf8'));
    if (!isSeq(doc.contents)) continue;
    for (const item of doc.contents.items) {
      if (!isMap(item)) continue;
      const e = item.toJSON() as Partial<Entry>;
      if (typeof e.form !== 'string' || typeof e.reading !== 'string') continue;
      out.push({
        file,
        form: e.form,
        reading: e.reading,
        meaningsVi: Array.isArray(e.meaningsVi) ? e.meaningsVi.map(String) : [],
        reviewed: e.reviewed === true,
      });
    }
  }
  return out;
}

function lookup(ctx: ServiceContext, form: string, reading: string) {
  return ctx.contentSqlite
    .prepare(
      `select v.item_id as itemId, v.meanings_en as meaningsEn, i.jlpt_level as jlptLevel
       from vocab v join items i on i.id = v.item_id
       where v.form = ? and v.reading = ? limit 1`,
    )
    .get(form, reading) as
    | { itemId: string; meaningsEn: string; jlptLevel: JlptLevel | null }
    | undefined;
}

export function listMeaningDrafts(
  ctx: ServiceContext,
  dir: string | null,
  level?: JlptLevel,
): MeaningDraftsResponse {
  const entries = dir ? readEntries(dir) : [];
  const drafts: MeaningDraft[] = entries
    .filter((e) => !e.reviewed)
    .map((e) => {
      const row = lookup(ctx, e.form, e.reading);
      return {
        form: e.form,
        reading: e.reading,
        meaningsVi: e.meaningsVi,
        meaningsEn: row ? (JSON.parse(row.meaningsEn) as string[]) : [],
        jlptLevel: row?.jlptLevel ?? null,
        itemId: row?.itemId ?? null,
      };
    });
  const counts = new Map<JlptLevel | null, number>();
  for (const d of drafts) counts.set(d.jlptLevel, (counts.get(d.jlptLevel) ?? 0) + 1);
  return {
    drafts: level ? drafts.filter((d) => d.jlptLevel === level) : drafts,
    counts: [...counts].map(([l, count]) => ({ level: l, count })),
    reviewed: entries.filter((e) => e.reviewed).length,
  };
}

/** Plain value of a key (the typings of parsed documents say "node"). */
const value = (m: YAMLMap<unknown, unknown>, key: string): unknown => m.get(key);

/** Finds the one draft entry for the word; refuses reviewed entries (never edited here). */
function editDraft(
  dir: string | null,
  form: string,
  reading: string,
  edit: (seq: { items: unknown[] }, item: YAMLMap, index: number) => void,
): string {
  if (!dir) throw new AppError(409, 'CONTENT_DIR_MISSING', 'No content/ folder to write to');
  for (const file of yamlFiles(dir)) {
    const full = path.join(dir, file);
    const doc = parseDocument(readFileSync(full, 'utf8'));
    if (!isSeq(doc.contents)) continue;
    const seq = doc.contents;
    const index = seq.items.findIndex(
      (it) => isMap(it) && value(it, 'form') === form && value(it, 'reading') === reading,
    );
    const item = seq.items[index];
    if (!isMap(item)) continue;
    if (value(item, 'reviewed') === true) {
      throw new AppError(409, 'ALREADY_REVIEWED', `${form} [${reading}] is already reviewed`);
    }
    edit(seq, item, index);
    writeFileSync(full, doc.toString({ lineWidth: 0 }), 'utf8');
    return file;
  }
  throw new AppError(404, 'DRAFT_NOT_FOUND', `No draft for ${form} [${reading}]`);
}

/** Long accepted (possibly edited) meanings → reviewed: true. */
export function acceptMeaningDraft(
  dir: string | null,
  body: { form: string; reading: string; meaningsVi: string[] },
): string {
  const meanings = [...new Set(body.meaningsVi.map((m) => m.trim()).filter(Boolean))];
  return editDraft(dir, body.form, body.reading, (_seq, item) => {
    const list = item.get('meaningsVi', true);
    item.set('meaningsVi', meanings);
    const next = item.get('meaningsVi', true);
    if (isSeq(next)) next.flow = isSeq(list) ? list.flow : true;
    item.set('reviewed', true);
  });
}

/** A wrong draft is removed; the word can be drafted again later. */
export function rejectMeaningDraft(
  dir: string | null,
  body: { form: string; reading: string },
): string {
  return editDraft(dir, body.form, body.reading, (seq, _item, index) => {
    seq.items.splice(index, 1);
  });
}
