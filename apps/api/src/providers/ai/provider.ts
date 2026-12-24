/** AiProvider (architecture.md §7): only SafeText goes in, zod-checked JSON comes out (S7.1, S11). */
import {
  type AiGrade,
  type AskAnswer,
  aiGradeSchema,
  askAnswerSchema,
  type ExerciseKind,
  type Register,
  type RoleplayReply,
  type RoleplayReview,
  roleplayReplySchema,
  roleplayReviewSchema,
  type SentenceExplanation,
  type SpokenReview,
  sentenceExplanationSchema,
  spokenReviewSchema,
} from '@nihongo/shared';
import type { SafeText } from './safe-text';

export type {
  AiGrade,
  AskAnswer,
  RoleplayReply,
  RoleplayReview,
  SentenceExplanation,
  SpokenReview,
};
export {
  aiGradeSchema,
  askAnswerSchema,
  roleplayReplySchema,
  roleplayReviewSchema,
  sentenceExplanationSchema,
  spokenReviewSchema,
};

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiResult<T> {
  result: T;
  usage: AiUsage;
}

/** A writing exercise as the AI sees it – reviewed content/ data only (S11). */
export interface WritingTask {
  kind: Exclude<ExerciseKind, 'roleplay'>;
  /** Register Long's answer should be written in. */
  register: Register;
  promptVi: SafeText;
  sourceJa: SafeText | null;
  checklist: SafeText[];
  modelAnswers: SafeText[];
  /** translate-ja: key terms that must be translated right (S18 G3). */
  terms: { ja: SafeText; vi: SafeText }[];
}

/** A role-play scenario (content/exercises, reviewed) and the conversation so far. */
export interface RoleplayScenario {
  register: Register;
  promptVi: SafeText;
  aiRole: SafeText;
  userRole: SafeText;
  goalVi: SafeText;
  /** Long's turns allowed in total (specs.md S16 phần 2: 8). */
  maxTurns: number;
}
export interface RoleplayTurn {
  role: 'ai' | 'user';
  /** AI lines come from content/ or an earlier AI reply; user lines are Long's own text. */
  text: SafeText;
}

/** A talk Long gave (specs.md S21 levels 2–3) – what it was about, from reviewed content/ only. */
export interface SpokenTask {
  /** retell: a text read a moment ago; present: a situation with facts. */
  kind: 'retell' | 'present';
  /** The team listens in Vietnamese, everyone else in Japanese. */
  language: 'ja' | 'vi';
  register: Register;
  promptVi: SafeText | null;
  sourceJa: SafeText | null;
  facts: SafeText[];
  checklist: SafeText[];
  modelAnswers: SafeText[];
}

export interface AiProvider {
  readonly model: string;
  /** A Japanese sentence explained for a Vietnamese learner (Mining, after redaction). */
  explainSentence(sentence: SafeText): Promise<AiResult<SentenceExplanation>>;
  /** Grades a free answer: translation (either way), register transform, email (S7.1 JSON). */
  gradeWriting(task: WritingTask, answer: SafeText): Promise<AiResult<AiGrade>>;
  /** The AI's next line in a role-play. */
  roleplayReply(
    scenario: RoleplayScenario,
    turns: RoleplayTurn[],
  ): Promise<AiResult<RoleplayReply>>;
  /** Review of a finished role-play. */
  reviewRoleplay(
    scenario: RoleplayScenario,
    turns: RoleplayTurn[],
  ): Promise<AiResult<RoleplayReview>>;
  /** Review of a talk from its recognized text – never the audio (S11). */
  reviewSpoken(task: SpokenTask, transcript: SafeText): Promise<AiResult<SpokenReview>>;
  /** A free question about Japanese from Long (Telegram /ask), answered in Vietnamese. */
  answerQuestion(question: SafeText): Promise<AiResult<AskAnswer>>;
}
