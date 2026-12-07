/**
 * Bot level 3 (business.md §8.1c, specs.md S16 phần 2): talking with the AI in Telegram.
 * - /ask <question>: free question, answered in Vietnamese. The question is redacted first
 *   (settings.redactTerms, S11) – Long may have pasted something from work.
 * - /roleplay: the next role-play of the writing queue (same service, same FSRS card as the web
 *   screen), played by message; /end closes it. Without AI: model line + hint after each turn,
 *   then Tốt/Tạm/Chưa buttons.
 * Never touches Mining or real-talk data (S11).
 */
import type { RoleplayReview, SelfRating, WritingAttempt } from '@nihongo/shared';
import { type Bot, type Context, InlineKeyboard } from 'grammy';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { fromLearnerAnswer, redact } from '../providers/ai/safe-text';
import { recordUsage, usedToday } from '../providers/ai/usage';
import { getSetting } from '../services/settings';
import {
  finishRoleplay,
  nextExercise,
  roleplayTurn,
  selfGradeExercise,
  startRoleplay,
  type WritingAi,
} from '../services/writing';
import { bold, esc, HTML, shortDay } from './format';
import { type ChatData, deleteSession, loadSession, saveSession } from './sessions';
import { T } from './texts';

/** Telegram allows 4096 characters per message. */
const MAX_TEXT = 3500;
const chatOf = (c: Context) => String(c.chat?.id ?? '');
const clip = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

async function ask(c: Context, ctx: ServiceContext, ai: WritingAi, question: string) {
  if (!question) return c.reply(T.chat.askUsage);
  if (!ai.provider) return c.reply(T.chat.aiOff);
  if (usedToday(ctx) >= ai.dailyLimit) return c.reply(T.chat.limit);
  const r = redact(question, getSetting<string[]>(ctx, 'redactTerms') ?? []);
  const hidden = r.hidden.reduce((n, h) => n + h.count, 0);
  try {
    const { result, usage } = await ai.provider.answerQuestion(fromLearnerAnswer(r.text));
    recordUsage(ctx, usage);
    const lines = [clip(result.answer_vi), '', T.chat.aiNote, hidden ? T.chat.hidden(hidden) : ''];
    return c.reply(lines.filter((l, i) => l || i === 1).join('\n'));
  } catch (err) {
    console.error('ai ask failed:', (err as Error).name); // never the question (S11)
    return c.reply(T.chat.failed);
  }
}

const selfButtons = (attemptId: number) =>
  new InlineKeyboard()
    .text(T.chat.self.good ?? 'good', `rg:${attemptId}:good`)
    .text(T.chat.self.ok ?? 'ok', `rg:${attemptId}:ok`)
    .text(T.chat.self['not-yet'] ?? 'not-yet', `rg:${attemptId}:not-yet`);

const doneLine = (ctx: ServiceContext, a: WritingAttempt) =>
  [
    a.rating ? (T.chat.rating[a.rating] ?? a.rating) : '',
    a.nextDue ? T.chat.nextDue(shortDay(ctx.studyDay(new Date(a.nextDue)))) : '',
  ]
    .filter(Boolean)
    .join(' · ');

function reviewText(review: RoleplayReview): string {
  const lines = [
    `${bold(T.chat.review)} · ${esc(T.chat.verdict[review.verdict] ?? review.verdict)}`,
    esc(review.summary_vi),
    ...review.issues.map((i) => `• ${esc(i.text_vi)}`),
  ];
  if (review.better.length > 0) {
    lines.push('', esc(T.chat.better));
    for (const b of review.better) lines.push(`${esc(b.original)} → ${bold(b.suggestion_ja)}`);
  }
  return clip(lines.join('\n'));
}

/** After a finished conversation: the AI review + rating, or the self-grade buttons. */
async function close(c: Context, ctx: ServiceContext, a: WritingAttempt) {
  if (a.status === 'done') {
    deleteSession(ctx, chatOf(c));
    if (a.review) await c.reply(reviewText(a.review), HTML);
    await c.reply(doneLine(ctx, a));
    return;
  }
  if (a.aiNotice) await c.reply(T.chat.selfMode);
  const models = a.modelTurns.map((m) => T.chat.model(m.modelJa)).join('\n');
  await c.reply([T.chat.finished, models, T.chat.selfGrade].filter(Boolean).join('\n\n'), {
    reply_markup: selfButtons(a.attemptId),
  });
}

async function startPlay(c: Context, ctx: ServiceContext, ai: WritingAi) {
  const next = nextExercise(ctx, ai, 'roleplay');
  const x = next.exercise;
  if (!x?.roleplay) return c.reply(T.chat.noRoleplay[next.reason ?? 'empty'] ?? '');
  const a = startRoleplay(ctx, ai, x.id);
  saveSession<ChatData>(ctx, {
    chatId: chatOf(c),
    mode: 'chat',
    queue: [],
    current: x.id,
    updatedAt: ctx.now().toISOString(),
    data: { attemptId: a.attemptId },
  });
  await c.reply(
    [
      T.chat.start(x.title ?? x.id, x.roleplay.userRole, x.roleplay.aiRole, x.roleplay.goalVi),
      a.mode === 'self' ? T.chat.selfMode : '',
      T.chat.howTo,
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  await c.reply(
    [x.roleplay.opening, a.nextHintVi ? T.chat.hint(a.nextHintVi) : ''].filter(Boolean).join('\n'),
  );
}

/** Long's line in a running role-play; false when no role-play is running. */
export async function chatTurn(
  c: Context,
  ctx: ServiceContext,
  ai: WritingAi,
  text: string,
): Promise<boolean> {
  const s = loadSession<ChatData>(ctx, chatOf(c));
  if (s?.mode !== 'chat') return false;
  saveSession(ctx, s); // touch: not stale while talking
  try {
    const a = await roleplayTurn(ctx, ai, s.data.attemptId, text);
    if (a.finished) {
      // AI mode: ask for the review right away; self mode: grade against the model lines
      await close(c, ctx, a.mode === 'ai' ? await finishRoleplay(ctx, ai, a.attemptId) : a);
      return true;
    }
    if (a.mode === 'ai') {
      await c.reply(a.turns?.at(-1)?.text ?? '');
    } else {
      if (a.aiNotice) await c.reply(T.chat.selfMode);
      const model = a.modelTurns.at(-1);
      await c.reply(
        [
          model ? T.chat.model(model.modelJa) : '',
          a.nextHintVi ? T.chat.hint(a.nextHintVi) : '',
          T.chat.turnsLeft(a.turnsLeft ?? 0),
        ]
          .filter(Boolean)
          .join('\n'),
      );
    }
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    deleteSession(ctx, s.chatId);
    await c.reply(T.chat.nothing);
  }
  return true;
}

export function registerChat(bot: Bot, ctx: ServiceContext, ai: WritingAi): void {
  bot.command('ask', (c) => ask(c, ctx, ai, (c.match ?? '').trim()));

  bot.command('roleplay', (c) => startPlay(c, ctx, ai));

  bot.command('end', async (c) => {
    const s = loadSession<ChatData>(ctx, chatOf(c));
    if (s?.mode !== 'chat') return c.reply(T.chat.nothing);
    try {
      await close(c, ctx, await finishRoleplay(ctx, ai, s.data.attemptId));
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      if (err.code === 'ROLEPLAY_EMPTY') return c.reply(T.chat.noTurn);
      deleteSession(ctx, s.chatId);
      return c.reply(T.chat.nothing);
    }
  });

  bot.callbackQuery(/^rg:(\d+):(good|ok|not-yet)$/, async (c) => {
    await c.answerCallbackQuery();
    try {
      const a = selfGradeExercise(ctx, Number(c.match[1]), c.match[2] as SelfRating);
      deleteSession(ctx, chatOf(c));
      await c.reply(doneLine(ctx, a));
    } catch (err) {
      if (!(err instanceof AppError)) throw err; // pressed twice: already graded
    }
  });
}
