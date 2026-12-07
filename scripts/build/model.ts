/** In-memory result of a build, written to content.db at the end (insert.ts). */
import type { ItemType, JlptLevel, Register, Track } from '@nihongo/shared';

export interface ItemRow {
  id: string;
  type: ItemType;
  jlptLevel: JlptLevel | null;
  tracks: Track[];
  register: Register;
  skills: string[];
  tags: string[];
  sortKey: string;
  reviewed: boolean;
  deprecated: boolean;
  source: string;
}

export type LinkKind = 'requires' | 'confusable' | 'example_of' | 'related';

export interface BuildReport {
  errors: string[];
  warnings: string[];
  kanjiMissingHanViet: string[];
  hanVietSources: Record<string, number>;
  vocabWithoutVi: number;
  listNotFound: string[];
  /** Not found, but the same form resolved on another row (source cross-paired alternatives). */
  listCrossPaired: string[];
  listAmbiguous: string[];
  skippedUnreviewedOverrides: string[];
}

export class BuildState {
  readonly items = new Map<string, ItemRow>();
  /** Type-specific rows keyed by item ID (table name → rows). */
  readonly rows = new Map<string, Map<string, Record<string, unknown>>>();
  readonly links = new Map<string, { fromId: string; toId: string; kind: LinkKind }>();
  readonly ruleItems = new Map<
    string,
    { ruleId: string; itemId: string; note: string | null; role: string }
  >();
  readonly grammarQuestions: Record<string, unknown>[] = [];
  readonly syllabus: {
    jlptLevel: JlptLevel;
    kind: string;
    itemId: string | null;
    entry: string;
    order: number;
  }[] = [];
  readonly syllabusLevels: { jlptLevel: JlptLevel; complete: boolean; source: string }[] = [];
  /** Lessons of content/curriculum (specs.md S17) – not items, not in the ID snapshot. */
  readonly lessons: {
    id: string;
    jlptLevel: JlptLevel;
    number: number;
    title: string;
    reviewed: boolean;
  }[] = [];
  readonly lessonItems: {
    lessonId: string;
    /** null when the entry has no built item yet (grammar not written, word not found). */
    itemId: string | null;
    entry: string;
    kind: string;
    label: string;
    order: number;
  }[] = [];
  readonly report: BuildReport = {
    errors: [],
    warnings: [],
    kanjiMissingHanViet: [],
    hanVietSources: {},
    vocabWithoutVi: 0,
    listNotFound: [],
    listCrossPaired: [],
    listAmbiguous: [],
    skippedUnreviewedOverrides: [],
  };

  addItem(item: ItemRow, table: string, row: Record<string, unknown>): void {
    if (this.items.has(item.id)) {
      this.report.errors.push(`duplicate item ID ${item.id}`);
      return;
    }
    this.items.set(item.id, item);
    let tableRows = this.rows.get(table);
    if (!tableRows) {
      tableRows = new Map();
      this.rows.set(table, tableRows);
    }
    tableRows.set(item.id, row);
  }

  addLink(fromId: string, toId: string, kind: LinkKind): void {
    if (fromId === toId) return;
    this.links.set(`${fromId}|${toId}|${kind}`, { fromId, toId, kind });
  }

  /** An item named in a rule's examples/exceptions keeps that role and note even if an override also lists the rule. */
  addRuleItem(
    ruleId: string,
    itemId: string,
    role: 'member' | 'example' | 'exception',
    note: string | null = null,
  ): void {
    const key = `${ruleId}|${itemId}`;
    const existing = this.ruleItems.get(key);
    if (!existing || (existing.role === 'member' && role !== 'member')) {
      this.ruleItems.set(key, { ruleId, itemId, note, role });
    }
  }
}

/** N5 → "0", N4 → "1", … ; null (outside JLPT) sorts after every level (specs.md S5.2). */
export const levelRank = (level: JlptLevel | null): string =>
  level === null ? '9' : String(['N5', 'N4', 'N3', 'N2', 'N1'].indexOf(level));

export const pad = (n: number, width = 6) =>
  String(Math.max(0, Math.min(n, 10 ** width - 1))).padStart(width, '0');
