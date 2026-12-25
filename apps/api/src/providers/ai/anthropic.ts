/**
 * AiProvider on the Claude API (@anthropic-ai/sdk). Model from AI_MODEL (default
 * claude-haiku-5-5, specs.md S16). One retry and AI_TIMEOUT_MS per attempt (S7.1); the reply is
 * parsed and validated with zod by the SDK – anything else counts as an error (S7.1).
 * Prompts are never logged (S11).
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { Register } from '@nihongo/shared';
import type { z } from 'zod';
import {
  type AiProvider,
  type AiResult,
  aiGradeSchema,
  askAnswerSchema,
  type RoleplayScenario,
  type RoleplayTurn,
  roleplayReplySchema,
  roleplayReviewSchema,
  type SpokenTask,
  sentenceExplanationSchema,
  spokenReviewSchema,
  type WritingTask,
} from './provider';

export const DEFAULT_AI_MODEL = 'claude-haiku-5-5';

const LEARNER =
  'The learner is Vietnamese, a software engineer studying Japanese (JLPT N5–N2) to work as a bridge SE in Japan.';

const EXPLAIN_SYSTEM = [
  'You explain one Japanese sentence to a Vietnamese learner (JLPT N5–N2, a software engineer).',
  'Answer in Vietnamese. Give: a natural Vietnamese translation; the important words with',
  'reading (hiragana) and Vietnamese meaning; the grammar patterns used, each explained briefly;',
  'one line on the register (written/spoken, polite/casual) and where the sentence would be used.',
  'Parts in ［］ were hidden for privacy – treat them as placeholders and do not guess them.',
].join(' ');

/** business.md §6 – what each register means, for the prompts. */
const REGISTER_EN: Record<Register, string> = {
  'formal-written': 'formal written Japanese (business email, spec, report)',
  'business-spoken': 'spoken business Japanese with keigo (meetings, phone calls with clients)',
  'business-chat': 'business chat (Slack/Teams with colleagues: polite but short)',
  casual: 'casual spoken Japanese (close colleagues, friends)',
  neutral: 'standard です/ます Japanese',
};

const EXERCISE_EN: Record<WritingTask['kind'], string> = {
  translate: 'translate Vietnamese into Japanese',
  'translate-ja': 'translate Japanese into Vietnamese',
  register: 'rewrite the Japanese sentence in the target register',
  email: 'write an email/message for the situation',
};

const GRADE_SYSTEM = [
  `You grade a free written answer in a Japanese writing exercise. ${LEARNER}`,
  'Verdict: "correct" = meaning complete, grammar right, register right (small stylistic',
  'differences are fine – many answers are correct, the model answers are only examples);',
  '"near" = one small, fixable mistake (a particle, a conjugation, one wrong word, register',
  'slightly off); "wrong" = meaning missing or several mistakes.',
  'issues: each problem, `type` one of grammar | vocabulary | register | meaning | missing-point |',
  'spelling, `text_vi` explained briefly in Vietnamese. suggestion_ja: a natural corrected version',
  "close to the learner's own words. register_ok: whether the register fits the target.",
].join(' ');

/** S18 G3: the answer is Vietnamese – graded on meaning and terms, not on Japanese. */
const GRADE_JA_VI_SYSTEM = [
  `You grade a Vietnamese translation of a Japanese text, written by the learner. ${LEARNER}`,
  'Verdict: "correct" = every main point is there, the key terms (IT/business) are translated',
  'right and the Vietnamese reads naturally (wording may differ from the model translations –',
  'they are only examples); "near" = one small, fixable mistake (one point slightly off, one',
  'term wrong); "wrong" = a main point missing or wrong, or several mistakes.',
  'issues: each problem, `type` one of meaning | missing-point | terminology | vocabulary |',
  'grammar | spelling, `text_vi` explained briefly in Vietnamese (quote the Japanese part).',
  "suggestion_ja: despite its name, the corrected VIETNAMESE translation, close to the learner's",
  'own words. register_ok: whether the Vietnamese tone fits the kind of text (a client email is',
  'not written like a chat with friends).',
].join(' ');

const ROLEPLAY_SYSTEM = (s: RoleplayScenario) =>
  [
    `You play a role in a Japanese conversation practice. ${LEARNER}`,
    `Your role: ${s.aiRole}. The learner plays: ${s.userRole}.`,
    `Situation (Vietnamese): ${s.promptVi}. The learner's goal (Vietnamese): ${s.goalVi}.`,
    `Speak only Japanese, in your character, register: ${REGISTER_EN[s.register]}.`,
    'Keep each reply short (1–3 sentences) and natural, at a level the learner can follow.',
    'Do not correct the learner during the conversation. Set done=true when the goal is reached',
    `or the learner has used all ${s.maxTurns} turns; your reply may then close the conversation.`,
  ].join(' ');

const REVIEW_SYSTEM = (s: RoleplayScenario) =>
  [
    `You review a finished Japanese role-play. ${LEARNER}`,
    `The learner played: ${s.userRole}; the partner: ${s.aiRole}. Goal (Vietnamese): ${s.goalVi}.`,
    `Target register for the learner: ${REGISTER_EN[s.register]}.`,
    'verdict: "correct" = goal reached with natural Japanese; "near" = goal reached with some',
    'mistakes; "wrong" = goal not reached or many mistakes. summary_vi: 2–3 sentences in',
    'Vietnamese. issues: grammar, keigo/register, vocabulary problems (text_vi in Vietnamese).',
    'better: for each learner turn worth improving, `turn` = its number (1 = first learner turn),',
    '`original` = the learner text, `suggestion_ja` = a more natural sentence.',
  ].join(' ');

const SPOKEN_SYSTEM = (t: SpokenTask) =>
  [
    `You review a short talk the learner gave aloud. ${LEARNER}`,
    t.kind === 'retell'
      ? 'The learner read a Japanese document once and then explained it from memory'
      : 'The learner had one minute to prepare a talk from a situation and a few facts',
    t.language === 'vi'
      ? 'in Vietnamese, for the development team in Vietnam.'
      : `in Japanese. Expected register: ${REGISTER_EN[t.register]}.`,
    'The text comes from speech recognition: ignore missing punctuation, kanji choice and small',
    'recognition slips; judge what was said, not how it is written.',
    'points: exactly one entry per checklist point, in the same order – ok = the talk covers it',
    'correctly, note_vi = one short Vietnamese sentence saying what was there or missing. Numbers,',
    'dates and names that differ from the source are mistakes: name them.',
    'issues: grammar, vocabulary, register or structure problems (text_vi in Vietnamese).',
    t.language === 'vi'
      ? 'better: always an empty list.'
      : 'better: at most 4 sentences worth improving – `original` as said, `suggestion_ja` = natural spoken Japanese close to it.',
    'summary_vi: 2–3 encouraging, concrete sentences in Vietnamese.',
  ].join(' ');

const ASK_SYSTEM = [
  `You are a patient Japanese teacher answering a question sent by chat. ${LEARNER}`,
  'Answer in Vietnamese, short (at most about 12 lines), plain text without Markdown.',
  'Japanese examples: the sentence, its reading in hiragana in parentheses when it has kanji,',
  'and a Vietnamese translation. Compare similar patterns when asked. Parts in ［］ were hidden',
  'for privacy – do not guess them. If the question is not about Japanese, Japan or working',
  'with Japanese people, answer in one line and suggest a Japanese-learning question instead.',
].join(' ');

const transcript = (turns: RoleplayTurn[]) => {
  let n = 0;
  return turns
    .map((t) => (t.role === 'user' ? `learner (turn ${++n}): ${t.text}` : `partner: ${t.text}`))
    .join('\n');
};

export function createAnthropicProvider(options: {
  apiKey?: string;
  model?: string;
  timeoutMs: number;
}): AiProvider {
  const client = new Anthropic({
    ...(options.apiKey && { apiKey: options.apiKey }),
    timeout: options.timeoutMs,
    maxRetries: 1,
  });
  const model = options.model || DEFAULT_AI_MODEL;

  async function ask<T>(
    system: string,
    user: string,
    schema: z.ZodType<T>,
    maxTokens = 2000,
  ): Promise<AiResult<T>> {
    const response = await client.messages.parse({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { format: zodOutputFormat(schema) },
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      throw new Error(`AI reply unusable (${response.stop_reason})`);
    }
    return {
      result: response.parsed_output as T,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }

  const taskText = (t: WritingTask) =>
    [
      `Exercise type: ${EXERCISE_EN[t.kind]}.`,
      t.kind === 'translate-ja'
        ? `Register of the Japanese text: ${REGISTER_EN[t.register]}.`
        : `Target register: ${REGISTER_EN[t.register]}.`,
      t.promptVi ? `Task (Vietnamese): ${t.promptVi}` : '',
      t.sourceJa
        ? `${t.kind === 'translate-ja' ? 'Japanese text to translate' : 'Sentence to rewrite'}:\n${t.sourceJa}`
        : '',
      t.terms.length > 0
        ? `Key terms (Japanese → Vietnamese):\n- ${t.terms.map((x) => `${x.ja} → ${x.vi}`).join('\n- ')}`
        : '',
      t.checklist.length > 0 ? `Points the answer must cover:\n- ${t.checklist.join('\n- ')}` : '',
      t.modelAnswers.length > 0
        ? `Model answers (examples only):\n- ${t.modelAnswers.join('\n- ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

  const spokenText = (t: SpokenTask) =>
    [
      t.promptVi ? `Situation (Vietnamese): ${t.promptVi}` : '',
      t.sourceJa ? `The document:\n${t.sourceJa}` : '',
      t.facts.length > 0 ? `Facts:\n- ${t.facts.join('\n- ')}` : '',
      `Checklist:\n${t.checklist.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
      t.modelAnswers.length > 0
        ? `A model talk (example only):\n${t.modelAnswers.join('\n---\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

  return {
    model,
    explainSentence: (sentence) => ask(EXPLAIN_SYSTEM, sentence, sentenceExplanationSchema, 4000),
    gradeWriting: (task, answer) =>
      ask(
        task.kind === 'translate-ja' ? GRADE_JA_VI_SYSTEM : GRADE_SYSTEM,
        `${taskText(task)}\n\nLearner answer:\n${answer}`,
        aiGradeSchema,
      ),
    roleplayReply: (scenario, turns) =>
      ask(
        ROLEPLAY_SYSTEM(scenario),
        `Conversation so far:\n${transcript(turns)}\n\nYour next line as the partner.`,
        roleplayReplySchema,
        800,
      ),
    reviewRoleplay: (scenario, turns) =>
      ask(
        REVIEW_SYSTEM(scenario),
        `Conversation:\n${transcript(turns)}`,
        roleplayReviewSchema,
        3000,
      ),
    reviewSpoken: (task, talk) =>
      ask(
        SPOKEN_SYSTEM(task),
        `${spokenText(task)}\n\nWhat the learner said:\n${talk}`,
        spokenReviewSchema,
        3000,
      ),
    answerQuestion: (question) => ask(ASK_SYSTEM, question, askAnswerSchema, 1500),
  };
}
