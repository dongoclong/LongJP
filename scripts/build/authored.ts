/**
 * Loads content/ YAML (skipping `_*` directories) and turns authored items into rows.
 * Gate (specs.md S8.2): authored items keep `reviewed` so services can exclude unreviewed ones;
 * overrides for imported items with reviewed:false are dropped here.
 */
import type {
  BankQuestionContent,
  BrseTermsContent,
  CultureContent,
  CurriculumContent,
  ExerciseContent,
  GrammarContent,
  HanVietOverride,
  KanjiOverride,
  MigrationContent,
  PassageContent,
  PhraseContent,
  RuleContent,
  SyllabusContent,
  TemplateContent,
  VocabOverride,
} from '@nihongo/shared/content';
import { listYamlFiles, loadContentFile } from '../lib/content-files';
import { type BuildState, levelRank, pad } from './model';

export interface AuthoredContent {
  rules: { rule: RuleContent; file: string; index: number }[];
  grammar: GrammarContent[];
  phrases: PhraseContent[];
  culture: CultureContent[];
  templates: TemplateContent[];
  passages: PassageContent[];
  exercises: ExerciseContent[];
  questions: BankQuestionContent[];
  kanjiOverrides: KanjiOverride[];
  vocabOverrides: VocabOverride[];
  hanViet: HanVietOverride[];
  syllabus: SyllabusContent[];
  curriculum: CurriculumContent[];
  migrations: MigrationContent[];
  /** content/brse/terms.yaml – at most one file. */
  brseTerms: BrseTermsContent | null;
}

/** Throws with every validation problem – the build never runs on invalid content. */
export function loadAuthoredContent(contentDir: string): AuthoredContent {
  const out: AuthoredContent = {
    rules: [],
    grammar: [],
    phrases: [],
    culture: [],
    templates: [],
    passages: [],
    exercises: [],
    questions: [],
    kanjiOverrides: [],
    vocabOverrides: [],
    hanViet: [],
    syllabus: [],
    curriculum: [],
    migrations: [],
    brseTerms: null,
  };
  const problems: string[] = [];
  for (const rel of listYamlFiles(contentDir, { includeUnderscoreDirs: false })) {
    const { parsed, issues } = loadContentFile(contentDir, rel);
    problems.push(...issues.map((i) => `${i.file}: ${i.message}`));
    if (!parsed) continue;
    switch (parsed.kind) {
      case 'rules':
        parsed.data.forEach((rule, index) => {
          out.rules.push({ rule, file: rel, index });
        });
        break;
      case 'grammar':
        out.grammar.push(...parsed.data);
        break;
      case 'phrases':
        out.phrases.push(...parsed.data);
        break;
      case 'culture':
        out.culture.push(...parsed.data);
        break;
      case 'templates':
        out.templates.push(...parsed.data);
        break;
      case 'passages':
        out.passages.push(...parsed.data);
        break;
      case 'exercises':
        out.exercises.push(...parsed.data);
        break;
      case 'questions':
        out.questions.push(...parsed.data);
        break;
      case 'kanji-overrides':
        out.kanjiOverrides.push(...parsed.data);
        break;
      case 'vocab-overrides':
        out.vocabOverrides.push(...parsed.data);
        break;
      case 'han-viet':
        out.hanViet.push(...parsed.data);
        break;
      case 'syllabus':
        out.syllabus.push(parsed.data);
        break;
      case 'curriculum':
        out.curriculum.push(parsed.data);
        break;
      case 'migration':
        out.migrations.push(parsed.data);
        break;
      case 'brse-terms':
        out.brseTerms = parsed.data;
        break;
    }
  }
  if (problems.length > 0) {
    throw new Error(`content/ is invalid (run pnpm content:validate):\n${problems.join('\n')}`);
  }
  return out;
}

/**
 * Order of reviewed rules for lesson batching (specs.md S5.2): lower JLPT level first, then file
 * path, then position in the file. Returns rule ID → rank.
 */
export function ruleOrder(authored: AuthoredContent): Map<string, number> {
  const reviewed = authored.rules.filter((r) => r.rule.reviewed && !r.rule.deprecated);
  reviewed.sort(
    (a, b) =>
      levelRank(a.rule.jlptLevel).localeCompare(levelRank(b.rule.jlptLevel)) ||
      a.file.localeCompare(b.file) ||
      a.index - b.index,
  );
  return new Map(reviewed.map((r, i) => [r.rule.id, i]));
}

const authoredItemBase = (x: {
  reviewed: boolean;
  deprecated?: boolean | undefined;
  source: string;
  tags?: string[] | undefined;
  skills?: string[] | undefined;
}) => ({
  reviewed: x.reviewed,
  deprecated: x.deprecated ?? false,
  source: x.source,
  tags: x.tags ?? [],
  skills: x.skills ?? [],
});

/** Adds rules, grammar, phrases, culture, templates and passages to the build. */
export function addAuthoredItems(
  state: BuildState,
  authored: AuthoredContent,
  rank: Map<string, number>,
): void {
  for (const { rule, file, index } of authored.rules) {
    const order = rank.get(rule.id);
    state.addItem(
      {
        id: rule.id,
        type: 'rule',
        jlptLevel: rule.jlptLevel,
        tracks: rule.tracks,
        register: rule.register,
        ...authoredItemBase(rule),
        sortKey: `${levelRank(rule.jlptLevel)}-0-${pad(order ?? 999_999)}`,
      },
      'rules',
      {
        ruleType: rule.ruleType,
        title: rule.title,
        explanationVi: rule.explanationVi,
        component: rule.component ?? null,
        examples: rule.examples,
        exceptions: rule.exceptions,
        question: rule.question ?? null,
        fileOrder: index,
        file,
      },
    );
    // word examples (form + reading) are resolved to item IDs first – resolveRuleWords
    for (const ex of rule.examples)
      if ('item' in ex) state.addRuleItem(rule.id, ex.item, 'example', ex.note ?? null);
    for (const ex of rule.exceptions)
      if ('item' in ex) state.addRuleItem(rule.id, ex.item, 'exception', ex.note ?? null);
  }

  for (const g of authored.grammar) {
    state.addItem(
      {
        id: g.id,
        type: 'grammar',
        jlptLevel: g.jlptLevel,
        tracks: g.tracks,
        register: g.register,
        ...authoredItemBase(g),
        sortKey: `${levelRank(g.jlptLevel)}-0-${pad(g.syllabusOrder)}`,
      },
      'grammar',
      {
        pattern: g.pattern,
        structure: g.structure,
        explanationVi: g.explanationVi,
        notes: null,
        syllabusOrder: g.syllabusOrder,
        examples: g.examples,
      },
    );
    for (const id of g.requires ?? []) state.addLink(g.id, id, 'requires');
    for (const id of g.confusableWith ?? []) state.addLink(g.id, id, 'confusable');
    for (const r of g.rules ?? []) state.addRuleItem(r, g.id, 'member');
    for (const q of g.questions) {
      state.grammarQuestions.push({
        id: q.id,
        grammarId: g.id,
        sentenceWithBlank: q.sentence,
        accepted: q.accepted,
        nearMiss: q.nearMiss ?? [],
        contrastWith: q.contrastWith ?? null,
        vi: q.vi,
        register: q.register ?? null,
        reviewed: q.reviewed && g.reviewed,
      });
    }
  }

  for (const p of authored.phrases) {
    state.addItem(
      {
        id: p.id,
        type: 'phrase',
        jlptLevel: p.jlptLevel,
        tracks: p.tracks,
        register: p.register,
        ...authoredItemBase(p),
        sortKey: `${levelRank(p.jlptLevel)}-1-${p.id}`,
      },
      'phrases',
      {
        ja: p.ja,
        vi: p.vi,
        situation: p.situation,
        accepted: p.accepted ?? [],
        altRegisters: p.altRegisters ?? [],
      },
    );
    for (const id of p.requires ?? []) state.addLink(p.id, id, 'requires');
    for (const r of p.rules ?? []) state.addRuleItem(r, p.id, 'member');
  }

  for (const c of authored.culture) {
    state.addItem(
      {
        id: c.id,
        type: 'culture',
        jlptLevel: c.jlptLevel ?? null,
        tracks: c.tracks,
        register: c.register ?? 'neutral',
        ...authoredItemBase(c),
        sortKey: `${levelRank(c.jlptLevel ?? null)}-1-${c.id}`,
      },
      'culture_stories',
      {
        topic: c.topic,
        title: c.title,
        titleJa: c.titleJa ?? null,
        storyVi: c.storyVi,
        outcomeVi: c.outcomeVi ?? null,
        lessonVi: c.lessonVi,
        dialogue: c.phrases,
        dos: c.dos,
        donts: c.donts,
        phraseIds: c.phraseIds ?? [],
        quiz: c.quiz,
      },
    );
  }

  for (const t of authored.templates) {
    state.addItem(
      {
        id: t.id,
        type: 'template',
        jlptLevel: t.jlptLevel ?? null,
        tracks: t.tracks,
        register: t.register,
        ...authoredItemBase(t),
        sortKey: `${levelRank(t.jlptLevel ?? null)}-1-${t.id}`,
      },
      'templates',
      {
        docType: t.docType,
        titleVi: t.titleVi,
        structure: t.structure,
        phrases: t.phrases,
        phraseIds: t.phraseIds ?? [],
        exampleJa: t.exampleJa ?? null,
        checklist: t.checklist,
      },
    );
  }

  for (const p of authored.passages) {
    const ja = p.kind === 'reading' ? p.ja : p.lines.map((l) => l.ja).join('\n');
    state.addItem(
      {
        id: p.id,
        type: 'passage',
        jlptLevel: p.jlptLevel,
        tracks: p.tracks,
        register: p.register,
        ...authoredItemBase(p),
        sortKey: `${levelRank(p.jlptLevel)}-1-${p.id}`,
      },
      'passages',
      {
        kind: p.kind,
        ja,
        vi: p.vi ?? null,
        speakers: p.kind === 'dialogue' ? p.speakers : null,
        lines: p.kind === 'dialogue' ? p.lines : null,
        questions: p.questions,
        charCount: [...ja.replace(/\s/g, '')].length,
        audioKey: null,
      },
    );
  }
}
