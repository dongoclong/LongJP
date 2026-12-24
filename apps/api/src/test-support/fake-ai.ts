/**
 * Fake AiProvider for tests: records every text it receives (to prove what leaves the machine,
 * S11) and answers from the given handlers; a missing handler throws like a network error.
 */
import type { AiProvider, AiUsage } from '../providers/ai/provider';

export const FAKE_USAGE: AiUsage = { inputTokens: 10, outputTokens: 20 };

type Handlers = Partial<Omit<AiProvider, 'model'>>;

export function fakeAi(handlers: Handlers = {}) {
  const sent: string[] = [];
  const missing = (name: string) => () => Promise.reject(new Error(`fake AI: no ${name}`));
  const provider: AiProvider = {
    model: 'fake-model',
    explainSentence: async (text) => {
      sent.push(text);
      return (handlers.explainSentence ?? missing('explainSentence'))(text);
    },
    gradeWriting: async (task, answer) => {
      sent.push(JSON.stringify(task), answer);
      return (handlers.gradeWriting ?? missing('gradeWriting'))(task, answer);
    },
    roleplayReply: async (scenario, turns) => {
      sent.push(JSON.stringify(scenario), ...turns.map((t) => t.text));
      return (handlers.roleplayReply ?? missing('roleplayReply'))(scenario, turns);
    },
    answerQuestion: async (question) => {
      sent.push(question);
      return (handlers.answerQuestion ?? missing('answerQuestion'))(question);
    },
    reviewSpoken: async (task, transcript) => {
      sent.push(JSON.stringify(task), transcript);
      return (handlers.reviewSpoken ?? missing('reviewSpoken'))(task, transcript);
    },
    reviewRoleplay: async (scenario, turns) => {
      sent.push(JSON.stringify(scenario), ...turns.map((t) => t.text));
      return (handlers.reviewRoleplay ?? missing('reviewRoleplay'))(scenario, turns);
    },
  };
  return { provider, sent };
}
