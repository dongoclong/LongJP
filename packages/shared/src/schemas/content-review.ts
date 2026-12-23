/**
 * /api/content-review – reviewing authored drafts inside the app (specs.md S19). Approving writes
 * `reviewed: true` into the YAML file under content/ (comments kept); Long commits the file.
 */
import { z } from 'zod';

/** Kinds of content/ files the screen reviews, in tab order. */
export const REVIEW_KINDS = [
  'rules',
  'grammar',
  'phrases',
  'passages',
  'exercises',
  'culture',
  'questions',
] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

export const contentDraftSchema = z.object({
  id: z.string(),
  kind: z.enum(REVIEW_KINDS),
  /** Path under content/, forward slashes. */
  file: z.string(),
  /** Short title: rule title, grammar pattern, exercise title, or the ID. */
  label: z.string(),
  jlptLevel: z.string().nullable(),
  /** The entry as YAML – what the edit box starts from. */
  yaml: z.string(),
  /** The entry as data – for the preview. */
  data: z.record(z.string(), z.unknown()),
});
export type ContentDraft = z.infer<typeof contentDraftSchema>;

export const contentDraftsResponseSchema = z.object({
  /** Drafts left per kind. */
  counts: z.record(z.enum(REVIEW_KINDS), z.number().int()),
  drafts: z.array(contentDraftSchema),
  /** false when this server has no content/ folder to write to (e.g. the VM, ADR 011). */
  available: z.boolean(),
});
export type ContentDraftsResponse = z.infer<typeof contentDraftsResponseSchema>;

export const contentDraftsQuerySchema = z.object({ kind: z.enum(REVIEW_KINDS) });

export const approveDraftRequestSchema = z
  .object({
    id: z.string().min(1),
    /** Edited YAML of the entry; left out = approve as it is. */
    yaml: z.string().min(1).max(50_000).optional(),
  })
  .strict();
export type ApproveDraftRequest = z.infer<typeof approveDraftRequestSchema>;

export const approveDraftResponseSchema = z.object({
  id: z.string(),
  file: z.string(),
  /** true when the ID is new to content/ids.snapshot.txt – build with --accept-ids. */
  newId: z.boolean(),
});
export type ApproveDraftResponse = z.infer<typeof approveDraftResponseSchema>;
