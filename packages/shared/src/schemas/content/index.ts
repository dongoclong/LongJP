import { z } from 'zod';
import {
  cultureSchema,
  exerciseSchema,
  grammarSchema,
  passageSchema,
  phraseSchema,
  ruleSchema,
  templateSchema,
} from './items';
import { brseTermsSchema, curriculumSchema, migrationSchema, syllabusSchema } from './meta';
import { hanVietOverrideSchema, kanjiOverrideSchema, vocabOverrideSchema } from './overrides';
import { bankQuestionSchema } from './questions';

export * from './common';
export * from './items';
export * from './meta';
export * from './overrides';
export * from './questions';

/** Every kind of YAML file under content/, with the schema of the whole file. */
export const CONTENT_FILE_KINDS = {
  rules: z.array(ruleSchema),
  grammar: z.array(grammarSchema),
  phrases: z.array(phraseSchema),
  culture: z.array(cultureSchema),
  templates: z.array(templateSchema),
  passages: z.array(passageSchema),
  exercises: z.array(exerciseSchema),
  questions: z.array(bankQuestionSchema),
  'kanji-overrides': z.array(kanjiOverrideSchema),
  'vocab-overrides': z.array(vocabOverrideSchema),
  'han-viet': z.array(hanVietOverrideSchema),
  syllabus: syllabusSchema,
  curriculum: curriculumSchema,
  migration: migrationSchema,
  'brse-terms': brseTermsSchema,
} as const;
export type ContentFileKind = keyof typeof CONTENT_FILE_KINDS;

/**
 * Which schema applies to a YAML file, from its path relative to content/ (forward slashes).
 * `_examples/<name>.yaml` is checked by file name. Returns null for paths no schema covers.
 */
export function contentKindForPath(relativePath: string): ContentFileKind | null {
  const p = relativePath.replace(/\\/g, '/');
  if (p.startsWith('_examples/')) {
    const name = p.slice('_examples/'.length).replace(/\.ya?ml$/, '');
    const byName: Record<string, ContentFileKind> = {
      rules: 'rules',
      grammar: 'grammar',
      phrases: 'phrases',
      culture: 'culture',
      templates: 'templates',
      passages: 'passages',
      exercises: 'exercises',
      questions: 'questions',
      'kanji-overrides': 'kanji-overrides',
      'vocab-overrides': 'vocab-overrides',
      'syllabus-n5': 'syllabus',
      migration: 'migration',
    };
    return byName[name] ?? null;
  }
  if (p === 'overrides/han-viet.yaml') return 'han-viet';
  if (p === 'brse/terms.yaml') return 'brse-terms';
  const byDir: [string, ContentFileKind][] = [
    ['rules/', 'rules'],
    ['grammar/', 'grammar'],
    ['phrases/', 'phrases'],
    ['culture/', 'culture'],
    ['templates/', 'templates'],
    ['passages/', 'passages'],
    ['exercises/', 'exercises'],
    ['questions/', 'questions'],
    ['overrides/kanji/', 'kanji-overrides'],
    ['overrides/meanings-vi/', 'vocab-overrides'],
    ['syllabus/', 'syllabus'],
    ['curriculum/', 'curriculum'],
    ['migrations/', 'migration'],
  ];
  return byDir.find(([dir]) => p.startsWith(dir))?.[1] ?? null;
}
