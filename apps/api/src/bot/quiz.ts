/**
 * /quiz in Telegram = today's end-of-session quiz (specs.md S10.2, S15.1), answered with buttons
 * 1–4 and handed in after the last question. Same service as the web app (services/tests.ts).
 */
import type { TestQuestion, TestResponse } from '@nihongo/shared';
import type { Bot, Context } from 'grammy';
import { InlineKeyboard } from 'grammy';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { answerTest, createTest, finishTest, getTest, testsDue } from '../services/tests';
import { esc, HTML } from './format';
import { liveSession } from './review';
import { type BotSession, deleteSession, type QuizData, saveSession } from './sessions';
import { T } from './texts';

const chatOf = (c: Context) => String(c.chat?.id ?? '');

function questionText(q: TestQuestion, i: number, n: number): string {
  // the session quiz only has 漢字読み / 表記 questions, which always carry a prompt
  const p = q.prompt ?? { before: '', target: q.textJa ?? '', after: '', sentenceId: null };
  const sentence = `${esc(p.before)}<u><b>${esc(p.target)}</b></u>${esc(p.after)}`;
  return [
    `${esc(T.quiz.progress(i + 1, n))} · ${esc(T.quiz.type[q.questionType] ?? q.questionType)}`,
    sentence,
    p.sentenceId ? `<i>${esc(T.quiz.source(p.sentenceId))}</i>` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function sendQuestion(c: Context, ctx: ServiceContext, s: BotSession<QuizData>) {
  const res = getTest(ctx, s.data.testId);
  if (res.status !== 'open') return sendResult(c, ctx, s, res);
  const q = res.paper.questions[s.data.position];
  if (!q) return handIn(c, ctx, s);
  const keyboard = q.choices.reduce(
    (kb, choice, i) => kb.text(`${i + 1}. ${choice}`, `qz:${q.position}:${i}`).row(),
    new InlineKeyboard(),
  );
  saveSession(ctx, s);
  await c.reply(questionText(q, s.data.position, res.paper.questions.length), {
    ...HTML,
    reply_markup: keyboard,
  });
}

async function handIn(c: Context, ctx: ServiceContext, s: BotSession<QuizData>) {
  return sendResult(c, ctx, s, finishTest(ctx, s.data.testId));
}

async function sendResult(
  c: Context,
  ctx: ServiceContext,
  s: BotSession<QuizData>,
  res: TestResponse,
) {
  deleteSession(ctx, s.chatId);
  if (res.status !== 'finished') return;
  const r = res.result;
  const wrong = r.questions.filter((q) => !q.correct);
  const lines = [T.quiz.result(r.score.correct, r.score.total)];
  for (const q of wrong) {
    lines.push(
      T.quiz.wrongLine(
        q.prompt?.target ?? q.textJa ?? '',
        q.choices[q.answer] ?? '',
        q.choice === null ? null : (q.choices[q.choice] ?? null),
      ),
    );
  }
  lines.push(wrong.length === 0 ? T.quiz.allRight : r.madeDue > 0 ? T.quiz.madeDue(r.madeDue) : '');
  await c.reply(lines.filter(Boolean).join('\n'));
}

export function registerQuiz(bot: Bot, ctx: ServiceContext): void {
  bot.command('quiz', async (c) => {
    const live = await liveSession<QuizData>(c, ctx);
    if (live?.mode === 'quiz') return sendQuestion(c, ctx, live);
    if (live) deleteSession(ctx, live.chatId); // a review in progress gives way
    if (!testsDue(ctx).sessionQuiz.available) {
      await c.reply(T.quiz.none);
      return;
    }
    let res: TestResponse;
    try {
      res = createTest(ctx, 'session_quiz');
    } catch (err) {
      if (err instanceof AppError) {
        await c.reply(T.quiz.none);
        return;
      }
      throw err;
    }
    if (res.status !== 'open') return;
    const position = Math.max(
      0,
      res.paper.questions.findIndex((q) => q.choice === null),
    );
    const s: BotSession<QuizData> = {
      chatId: chatOf(c),
      mode: 'quiz',
      queue: [],
      current: null,
      updatedAt: ctx.now().toISOString(),
      data: { testId: res.paper.id, position },
    };
    await c.reply(T.quiz.start(res.paper.questions.length));
    await sendQuestion(c, ctx, s);
  });

  bot.callbackQuery(/^qz:(\d+):(\d)$/, async (c) => {
    await c.answerCallbackQuery();
    const s = await liveSession<QuizData>(c, ctx);
    const position = Number(c.match[1]);
    // a button of an earlier question (already answered) does nothing
    if (s?.mode !== 'quiz' || position !== s.data.position) return;
    answerTest(ctx, s.data.testId, { position, choice: Number(c.match[2]) });
    s.data.position += 1;
    await sendQuestion(c, ctx, s);
  });
}
