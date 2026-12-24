/**
 * In-memory index of the read-only content.db: item list, requires graph, rule membership.
 * content.db only changes on rebuild (server restart), so this is loaded once and reused.
 */
import { type ContentDb, contentSchema } from '@nihongo/db';
import { CARD_TYPES, type ItemType, type JlptLevel, normalizeKana } from '@nihongo/shared';

/** A personal phrase (S13): what Long noted and the right sentence his card asks for. */
export interface PersonalPhrase {
  origin: 'speaking' | 'read-aloud' | 'real-talk' | 'manual';
  situation: string | null;
  /** What Long noted (Japanese heard, or the Vietnamese idea he wanted to say). */
  recorded: string | null;
  correct: string;
  kind: string | null;
  /** The right sentence was suggested by AI (label kept for the card's life, S13). */
  aiSuggested: boolean;
}

export interface IndexedItem {
  id: string;
  type: ItemType;
  jlptLevel: JlptLevel | null;
  sortKey: string;
  reviewed: boolean;
  deprecated: boolean;
}

/** Item types that have cards (specs.md S5) – the only ones with a learning status. */
export const LEARNABLE_TYPES: ReadonlySet<ItemType> = new Set(
  Object.values(CARD_TYPES).map((c) => c.item),
);

export class ContentIndex {
  readonly items = new Map<string, IndexedItem>();
  /** child → items it requires */
  readonly requires = new Map<string, string[]>();
  /** item → rules it belongs to (any role) */
  readonly rulesOfItem = new Map<string, string[]>();
  /** rule → its items with role and note */
  readonly ruleMembers = new Map<string, { itemId: string; role: string; note: string | null }[]>();
  readonly confusable = new Map<string, string[]>();
  /** Personal items of user.db (specs.md S8.3, S13) – not in content.db; see services/personal.ts. */
  readonly personal = new Set<string>();
  /** Lessons of the curriculum in order (specs.md S17) and the lesson of each item in one. */
  readonly lessons: {
    id: string;
    jlptLevel: JlptLevel;
    number: number;
    title: string;
    reviewed: boolean;
  }[] = [];
  readonly lessonOf = new Map<string, string>();
  /** Project stage of the IT words (`stage-*` tag, specs.md S17, S19). */
  readonly stageOf = new Map<string, string>();
  /** Word data of personal items, built from dict_entries (services/personal.ts). */
  readonly personalVocab = new Map<string, unknown>();
  /** Personal phrases (`u:` items with a right sentence, specs.md S13) – services/personal.ts. */
  readonly personalPhrases = new Map<string, PersonalPhrase>();
  /** Words whose own spelling is their reading (アパート) – no reading card (specs.md S5). */
  readonly kanaWords = new Set<string>();
  private readonly spelling = new Map<string, string>();
  private readonly spelledAs = new Map<string, string[]>();

  constructor(db: ContentDb) {
    for (const row of db.select().from(contentSchema.items).all()) {
      this.items.set(row.id, {
        id: row.id,
        type: row.type as ItemType,
        jlptLevel: row.jlptLevel,
        sortKey: row.sortKey,
        reviewed: row.reviewed,
        deprecated: row.deprecated,
      });
      const stage = row.tags?.find((t) => t.startsWith('stage-'));
      if (stage) this.stageOf.set(row.id, stage);
    }
    const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
      const list = map.get(key);
      if (list) list.push(value);
      else map.set(key, [value]);
    };
    for (const link of db.select().from(contentSchema.itemLinks).all()) {
      if (link.kind === 'requires') push(this.requires, link.fromId, link.toId);
      if (link.kind === 'confusable') push(this.confusable, link.fromId, link.toId);
    }
    const levelOrder = (l: JlptLevel) => ['N5', 'N4', 'N3', 'N2', 'N1'].indexOf(l);
    this.lessons.push(
      ...db
        .select()
        .from(contentSchema.lessons)
        .all()
        .sort((a, b) => levelOrder(a.jlptLevel) - levelOrder(b.jlptLevel) || a.number - b.number),
    );
    for (const li of db.select().from(contentSchema.lessonItems).all()) {
      if (li.itemId && !this.lessonOf.has(li.itemId)) this.lessonOf.set(li.itemId, li.lessonId);
    }
    for (const ri of db.select().from(contentSchema.ruleItems).all()) {
      push(this.rulesOfItem, ri.itemId, ri.ruleId);
      push(this.ruleMembers, ri.ruleId, { itemId: ri.itemId, role: ri.role, note: ri.note });
    }
    const { itemId, form, readings } = contentSchema.vocab;
    for (const w of db.select({ itemId, form, readings }).from(contentSchema.vocab).all()) {
      this.putWord(w.itemId, w.form, w.readings);
    }
  }

  /** Registers the spelling of a word (content words at load, Mining words at runtime). */
  putWord(id: string, form: string, readings: string[]): void {
    if (this.spelling.has(id)) return;
    this.spelling.set(id, form);
    this.spelledAs.set(form, [...(this.spelledAs.get(form) ?? []), id]);
    if (readings.map(normalizeKana).includes(normalizeKana(form))) this.kanaWords.add(id);
  }

  /** Other words written exactly the same way (一日: いちにち / ついたち – specs.md S4.4). */
  sameSpelling(id: string): string[] {
    return (this.spelledAs.get(this.spelling.get(id) ?? '') ?? []).filter(
      (other) => other !== id && this.isLearnable(other),
    );
  }

  /** Adds or re-sorts an item at runtime (personal items, Mining "learn this next"). */
  putItem(item: IndexedItem, personal: boolean): void {
    this.items.set(item.id, item);
    if (personal) this.personal.add(item.id);
  }

  isPersonal(id: string): boolean {
    return this.personal.has(id);
  }

  /**
   * Items that can be learned: a type with cards, not deprecated, and reviewed (authored content
   * with reviewed=false never enters Lesson/Review – specs.md S8.2; imported items are reviewed).
   */
  isLearnable(id: string): boolean {
    const item = this.items.get(id);
    return !!item && LEARNABLE_TYPES.has(item.type) && item.reviewed && !item.deprecated;
  }

  learnableItems(): IndexedItem[] {
    return [...this.items.values()].filter((i) => this.isLearnable(i.id));
  }

  /**
   * Prerequisites that gate unlocking. A required item that can never be learned (unreviewed or
   * deprecated) is skipped, otherwise its children would stay locked forever.
   */
  gatingRequires(id: string): string[] {
    return (this.requires.get(id) ?? []).filter((p) => this.isLearnable(p));
  }
}
