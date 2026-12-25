/**
 * pnpm --filter @nihongo/scripts run generate-curriculum <N5|N4|N3|N2>
 * Fills kanji and vocab of content/curriculum/<level>.yaml from the imported lists (specs.md S17).
 * Titles, grammar and rules written by hand are kept; only kanji/vocab are recomputed.
 * A missing file is created with numbered lessons (N5 1–25, N4 26–50, N3 1–30, N2 1–28).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { JlptLevel } from '@nihongo/shared';
import { type CurriculumContent, curriculumSchema } from '@nihongo/shared/content';
import { parse } from 'yaml';
import { allocateLessons, formatCurriculumYaml, levelWords } from './build/curriculum';
import { loadJlptLists } from './build/lists';
import { loadJmdict } from './build/sources';
import { WordIndex } from './build/word-index';
import { contentDir } from './lib/paths';

const LESSONS: Partial<Record<JlptLevel, { first: number; count: number; frame: string }>> = {
  N5: {
    first: 1,
    count: 25,
    frame: 'Minna no Nihongo I, bài 1–25 – chỉ thứ tự và tên điểm ngữ pháp',
  },
  N4: {
    first: 26,
    count: 25,
    frame: 'Minna no Nihongo II, bài 26–50 – chỉ thứ tự và tên điểm ngữ pháp',
  },
  N3: {
    first: 1,
    count: 30,
    frame: 'Điểm ngữ pháp N3 (tham chiếu Shinkanzen Master N3) – chỉ thứ tự và tên',
  },
  N2: {
    first: 1,
    count: 28,
    frame: 'Điểm ngữ pháp N2 (tham chiếu Shinkanzen Master N2) – chỉ thứ tự và tên',
  },
};

const level = process.argv[2] as JlptLevel | undefined;
const plan = level ? LESSONS[level] : undefined;
if (!level || !plan) {
  console.error('Usage: generate-curriculum <N5|N4|N3|N2>');
  process.exit(1);
}
const file = path.join(contentDir, 'curriculum', `${level.toLowerCase()}.yaml`);

let curriculum: CurriculumContent;
if (existsSync(file)) {
  curriculum = curriculumSchema.parse(parse(readFileSync(file, 'utf8')));
} else {
  curriculum = {
    level,
    frame: plan.frame,
    source: 'ai-draft',
    reviewed: false,
    lessons: Array.from({ length: plan.count }, (_, i) => ({
      number: plan.first + i,
      title: `Bài ${plan.first + i}`,
      grammar: [],
      rules: [],
      kanji: [],
      vocab: [],
    })),
  };
}

const index = new WordIndex(loadJmdict().words);
const lists = loadJlptLists(contentDir, index);
const words = levelWords(level, lists, (seq) => index.bySeq.get(seq)?.kana[0]?.text);
const allocation = allocateLessons(
  curriculum.lessons.length,
  lists.kanjiByLevel.get(level) ?? [],
  words,
);
const ordered = [...curriculum.lessons].sort((a, b) => a.number - b.number);
ordered.forEach((lesson, i) => {
  lesson.kanji = allocation.kanji[i] ?? [];
  lesson.vocab = allocation.vocab[i] ?? [];
});
curriculum.lessons = ordered;

mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(
  file,
  formatCurriculumYaml(curriculum, [
    `Giáo trình ${level} theo bài (specs.md S17). Khung: ${curriculum.frame}.`,
    'title/grammar/rules: soạn tay (ai-draft, chờ Long duyệt). kanji/vocab: `generate-curriculum` chia từ danh sách tanos',
    '(kanji đều theo thứ tự danh sách; từ vào bài sớm nhất có đủ kanji của nó) – chạy lại chỉ thay kanji/vocab.',
  ]),
);
const counts = ordered.map((l) => `${l.number}:${l.kanji.length}k/${l.vocab.length}v`).join(' ');
console.log(`✓ ${path.relative(process.cwd(), file)} – ${counts}`);
