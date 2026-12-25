/**
 * Recordings of read-aloud attempts (specs.md S21, S11): one folder per attempt under
 * data/recordings, one file per sentence. They stay on Long's own server – never committed, sent to
 * the AI or logged – and only the latest attempts of each text are kept.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { userSchema } from '@nihongo/db';
import { RECORDINGS_KEPT, type RecordingsInfo } from '@nihongo/shared';
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getSetting, setSetting } from './settings';

export const RECORDINGS_KEPT_KEY = 'recordingsKept';

const TYPES: Record<string, string> = {
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
};
const t = userSchema.readAloudAttempts;

/** File extension for an uploaded audio type ("audio/webm;codecs=opus"); null = not accepted. */
export function audioExtension(contentType: string | undefined): string | null {
  const type = contentType?.split(';')[0]?.trim().toLowerCase();
  return Object.entries(TYPES).find(([, v]) => v === type)?.[0] ?? null;
}

export function recordingsKept(ctx: ServiceContext): number {
  const value = getSetting<unknown>(ctx, RECORDINGS_KEPT_KEY);
  const n = typeof value === 'number' && Number.isInteger(value) ? value : RECORDINGS_KEPT.default;
  return Math.min(RECORDINGS_KEPT.max, Math.max(RECORDINGS_KEPT.min, n));
}

const folder = (dir: string, attemptId: number) => path.join(dir, String(attemptId));

function partFiles(ctx: ServiceContext, attemptId: number): { part: number; file: string }[] {
  const dir = ctx.recordingsDir && folder(ctx.recordingsDir, attemptId);
  if (!dir || !existsSync(dir)) return [];
  return readdirSync(dir)
    .flatMap((name) => {
      const m = /^(\d+)\.(\w+)$/.exec(name);
      return m && TYPES[m[2] as string] ? [{ part: Number(m[1]), file: path.join(dir, name) }] : [];
    })
    .sort((a, b) => a.part - b.part);
}

export const recordingParts = (ctx: ServiceContext, attemptId: number) =>
  partFiles(ctx, attemptId).map((p) => p.part);

/** Removes the files of attempts; their scores stay. */
function forget(ctx: ServiceContext, ids: number[]): void {
  for (const id of ids) {
    if (ctx.recordingsDir) {
      rmSync(folder(ctx.recordingsDir, id), { recursive: true, force: true });
    }
    ctx.user.update(t).set({ recordingFile: null }).where(eq(t.id, id)).run();
  }
}

/** Drops the recordings beyond the newest `kept` attempts of each text (or of one text). */
export function pruneRecordings(ctx: ServiceContext, textId?: string): void {
  const kept = recordingsKept(ctx);
  const rows = ctx.user
    .select({ id: t.id, textId: t.passageId })
    .from(t)
    .where(and(isNotNull(t.recordingFile), textId ? eq(t.passageId, textId) : undefined))
    .orderBy(desc(t.id))
    .all();
  const seen = new Map<string, number>();
  forget(
    ctx,
    rows
      .filter((r) => {
        const n = (seen.get(r.textId) ?? 0) + 1;
        seen.set(r.textId, n);
        return n > kept;
      })
      .map((r) => r.id),
  );
}

/** Stores one part; false when Long keeps no recordings. */
export async function saveRecordingPart(
  ctx: ServiceContext,
  attemptId: number,
  part: number,
  extension: string,
  bytes: ArrayBuffer,
): Promise<boolean> {
  const row = ctx.user.select().from(t).where(eq(t.id, attemptId)).get();
  if (!row) throw new AppError(404, 'ATTEMPT_NOT_FOUND', `No attempt ${attemptId}`);
  if (!ctx.recordingsDir || recordingsKept(ctx) === 0) return false;
  const dir = folder(ctx.recordingsDir, attemptId);
  mkdirSync(dir, { recursive: true });
  await writeFile(path.join(dir, `${part}.${extension}`), Buffer.from(bytes));
  if (!row.recordingFile) {
    ctx.user
      .update(t)
      .set({ recordingFile: String(attemptId) })
      .where(eq(t.id, attemptId))
      .run();
    pruneRecordings(ctx, row.passageId);
  }
  return true;
}

export function readRecordingPart(ctx: ServiceContext, attemptId: number, part: number) {
  const found = partFiles(ctx, attemptId).find((p) => p.part === part);
  if (!found) throw new AppError(404, 'RECORDING_NOT_FOUND', 'This recording is not kept');
  return {
    bytes: readFileSync(found.file),
    type: TYPES[path.extname(found.file).slice(1)] as string,
  };
}

const withRecording = (ctx: ServiceContext) =>
  ctx.user.select({ id: t.id }).from(t).where(isNotNull(t.recordingFile)).all();

export function recordingsInfo(ctx: ServiceContext): RecordingsInfo {
  const rows = withRecording(ctx);
  const files = rows.flatMap((r) => partFiles(ctx, r.id));
  return {
    attempts: rows.length,
    bytes: files.reduce((sum, f) => sum + statSync(f.file).size, 0),
    kept: recordingsKept(ctx),
  };
}

export function setRecordingsKept(ctx: ServiceContext, kept: number): RecordingsInfo {
  setSetting(ctx, RECORDINGS_KEPT_KEY, kept);
  pruneRecordings(ctx);
  return recordingsInfo(ctx);
}

export function deleteAllRecordings(ctx: ServiceContext): RecordingsInfo {
  forget(
    ctx,
    withRecording(ctx).map((r) => r.id),
  );
  return recordingsInfo(ctx);
}
