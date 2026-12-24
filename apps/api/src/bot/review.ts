/**
 * /review in Telegram (business.md §8.1c level 2, specs.md S15.1): the oldest due cards, typed
 * answers (or buttons for choice cards), graded by the same answerCard as the web app.
 * R17: the card's last_review is remembered when asked; if the web app answered it meanwhile
 * the bot drops that card. The session counts for the streak when it ends (S3.1).
 */
import { userSchema } from '@nihongo/db';
import { ryuStage, SUB_TELLS_ANSWER } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import type { Bot, Context } from 'grammy';
import { InlineKeyboard } from 'grammy';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { buildQuestion, type Question } from '../services/questions';
import { answerCard, dueReviews, overrideReview, refOf } from '../services/reviews';
import { answeredToday, readState, recordCompletion } from '../services/streak';
import { getTelegramSettings } from '../services/telegram-settings';
import { bold, esc, HTML } from './format';
import {
  type BotSession,
  deleteSession,
  isStale,
  loadSession,
  type ReviewData,
  saveSession,
} from './sessions';
import { T } from './texts';

/** S12: cards per Telegram session, 5–50 (Settings). */
const botSessionSize = (ctx: ServiceContext) => getTelegramSettings(ctx, true).botSessionSize;

/** Cards that need sound cannot be asked in a chat. */
/** No dictation by chat; never a real-talk phrase – sensitive, it stays on the web (S11, S13). */
const askable = (ctx: ServiceContext) => (q: Question) =>
  q.cardType !== 'listening-dictation' &&
  ctx.index.personalPhrases.get(q.itemId)?.origin !== 'real-talk';

const chatOf = (c: Context) => String(c.chat?.id ?? '');

function cardRow(ctx: ServiceContext, cardId: string) {
  return ctx.user.select().from(userSchema.cards).where(eq(userSchema.cards.id, cardId)).get();
}

function questionOf(ctx: ServiceContext, cardId: string): Question | null {
  const card = cardRow(ctx, cardId);
  if (!card || card.suspended) return null;
  return buildQuestion(ctx, refOf(card));
}

function label(q: Question): string {
  if (q.inputMode === 'choice' && q.cardType !== 'culture-quiz') return T.cardType.choice ?? '';
  if (q.cardType === 'kanji-reading') {
    return T.cardType[q.prompt.asking === 'kun' ? 'kanji-reading-kun' : 'kanji-reading-on'] ?? '';
  }
  return T.cardType[q.cardType] ?? '';
}

/** Sends the current question; returns false when the queue is empty. */
async function ask(c: Context, ctx: ServiceContext, s: BotSession<ReviewData>): Promise<boolean> {
  while (s.current) {
    const q = questionOf(ctx, s.current);
    if (q && askable(ctx)(q)) {
      s.data.lastReview = cardRow(ctx, q.cardId)?.lastReview ?? null;
      s.data.choices = q.inputMode === 'choice' ? q.choices : undefined;
      s.data.firstAttempt = undefined;
      saveSession(ctx, s);
      const total = s.data.answered + s.queue.length + 1;
      const lines = [
        `${esc(T.review.progress(s.data.answered + 1, total))} · ${esc(label(q))}`,
        bold(q.prompt.text),
        q.prompt.sub && !SUB_TELLS_ANSWER.includes(q.cardType) ? esc(q.prompt.sub) : '',
      ].filter(Boolean);
      const keyboard =
        q.inputMode === 'choice' && q.choices
          ? q.choices.reduce(
              (kb, choice, i) => kb.text(`${i + 1}. ${choice}`, `rv:${i}`).row(),
              new InlineKeyboard(),
            )
          : undefined;
      await c.reply(lines.join('\n'), { ...HTML, reply_markup: keyboard });
      return true;
    }
    s.current = s.queue.shift() ?? null;
  }
  return false;
}

/** Ends a session: summary + streak (S3.1, S3.7). */
async function finish(c: Context, ctx: ServiceContext, s: BotSession<ReviewData>, note?: string) {
  deleteSession(ctx, s.chatId);
  const lines = [note, T.review.done(s.data.right, s.data.answered)].filter(Boolean) as string[];
  if (s.data.answered > 0) lines.push(...streakLines(ctx));
  await c.reply(lines.join('\n'));
}

/** Records the study day and words the celebration (S3.7) – shared with /quiz. */
export function streakLines(ctx: ServiceContext): string[] {
  const today = ctx.studyDay(ctx.now());
  if (!answeredToday(ctx, today)) return [];
  const cel = recordCompletion(ctx, today);
  if (!cel) return [];
  const state = readState(ctx);
  const stage = ryuStage(state.current, state.best, state.sleeping);
  return [
    T.celebrate.stamp,
    cel.woke ? T.celebrate.woke : '',
    cel.stage ? T.celebrate.stage(T.stages[stage] ?? stage) : '',
    cel.rank ? T.celebrate.rank(cel.rank) : '',
    cel.ticket ? T.celebrate.ticket : '',
    cel.secretTitle ? T.celebrate.secret : '',
    T.celebrate.streak(state.current),
  ].filter(Boolean);
}

/** A stale session ends at the next message (S15.1); returns the live one or null. */
export async function liveSession<D>(
  c: Context,
  ctx: ServiceContext,
): Promise<BotSession<D> | null> {
  const s = loadSession<D>(ctx, chatOf(c));
  if (!s) return null;
  if (!isStale(ctx, s)) return s;
  if (s.mode === 'review') await finish(c, ctx, s as BotSession<ReviewData>, T.review.stale);
  else deleteSession(ctx, s.chatId);
  return null;
}

async function grade(c: Context, ctx: ServiceContext, s: BotSession<ReviewData>, answer: string) {
  const cardId = s.current;
  if (!cardId) return;
  // R17: answered on the web since we asked → drop it here
  if ((cardRow(ctx, cardId)?.lastReview ?? null) !== s.data.lastReview) {
    await c.reply(T.review.webDone);
    return next(c, ctx, s);
  }
  let out: ReturnType<typeof answerCard>;
  try {
    out = answerCard(ctx, cardId, {
      answer,
      mode: 'review',
      ...(s.data.firstAttempt !== undefined && { firstAttempt: s.data.firstAttempt }),
    });
  } catch (err) {
    if (err instanceof AppError) {
      await c.reply(err.message);
      return next(c, ctx, s);
    }
    throw err;
  }

  if (!out.graded) {
    if (out.retry && out.result === 'near') {
      s.data.firstAttempt = answer;
      saveSession(ctx, s);
      const hint = (out.errorType && T.errorType[out.errorType]) || out.hint || '';
      const lines = [T.review.near(hint)];
      if (out.otherWord) lines.push(T.review.otherWord(answer, out.otherWord));
      return c.reply(lines.join('\n'));
    }
    return c.reply(T.review.other); // other: type again, nothing saved
  }

  const right = out.rating !== 'Again';
  s.data.answered += 1;
  if (right) s.data.right += 1;
  s.data.lastLogId = out.logId;
  s.data.lastWrong = !right;
  const head =
    out.result === 'correct'
      ? s.data.firstAttempt
        ? T.review.secondTry
        : T.review.correct
      : T.review.wrong;
  const lines = [bold(head)];
  if (!right || s.data.firstAttempt) {
    lines.push(`${esc(T.review.answer)}: ${esc((out.accepted ?? []).join('、'))}`);
  }
  if (out.otherWord) lines.push(esc(T.review.otherWord(answer, out.otherWord)));
  const rule = out.rules[0];
  if (rule) lines.push(`${esc(T.review.rule)}: ${esc(rule.title)}`);
  if (!right) lines.push(esc(T.review.zHint));
  await c.reply(lines.join('\n'), HTML);
  return next(c, ctx, s);
}

async function next(c: Context, ctx: ServiceContext, s: BotSession<ReviewData>) {
  s.current = s.queue.shift() ?? null;
  if (!(await ask(c, ctx, s))) await finish(c, ctx, s);
}

export function registerReview(bot: Bot, ctx: ServiceContext): void {
  bot.command('review', async (c) => {
    const live = await liveSession<ReviewData>(c, ctx);
    if (live?.mode === 'review') {
      await ask(c, ctx, live);
      return;
    }
    if (live) deleteSession(ctx, live.chatId); // a quiz in progress gives way
    const due = dueReviews(ctx, botSessionSize(ctx) + 10);
    const ids = due.questions
      .filter(askable(ctx))
      .map((q) => q.cardId)
      .slice(0, botSessionSize(ctx));
    if (ids.length === 0) {
      await c.reply(T.review.none);
      return;
    }
    await c.reply(T.review.start(ids.length, due.total));
    const s: BotSession<ReviewData> = {
      chatId: chatOf(c),
      mode: 'review',
      current: ids[0] ?? null,
      queue: ids.slice(1),
      updatedAt: ctx.now().toISOString(),
      data: { answered: 0, right: 0, lastReview: null },
    };
    await ask(c, ctx, s);
  });

  bot.command('z', async (c) => {
    const s = await liveSession<ReviewData>(c, ctx);
    const logId = s?.mode === 'review' && s.data.lastWrong ? s.data.lastLogId : undefined;
    if (!s || !logId) {
      await c.reply(T.review.cannotOverride);
      return;
    }
    try {
      overrideReview(ctx, logId);
    } catch {
      await c.reply(T.review.cannotOverride);
      return;
    }
    s.data.right += 1;
    s.data.lastWrong = false;
    saveSession(ctx, s);
    await c.reply(T.review.overridden);
  });

  bot.callbackQuery(/^rv:(\d)$/, async (c) => {
    await c.answerCallbackQuery();
    const s = await liveSession<ReviewData>(c, ctx);
    const choice = s?.mode === 'review' ? s.data.choices?.[Number(c.match[1])] : undefined;
    if (!s || choice === undefined) return;
    await grade(c, ctx, s, choice);
  });
}

/** Plain text while a /review session runs = an answer. Returns false when no session took it. */
export async function reviewAnswer(
  c: Context,
  ctx: ServiceContext,
  text: string,
): Promise<boolean> {
  const s = await liveSession<ReviewData>(c, ctx);
  if (s?.mode !== 'review') return false;
  await grade(c, ctx, s, text);
  return true;
}

/** /stop for a review session. */
export async function stopReview(c: Context, ctx: ServiceContext): Promise<boolean> {
  const s = loadSession<ReviewData>(ctx, chatOf(c));
  if (s?.mode !== 'review') return false;
  await finish(c, ctx, s, T.stopped);
  return true;
}
