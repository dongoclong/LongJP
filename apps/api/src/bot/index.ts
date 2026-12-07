/**
 * Telegram bot (business.md §8.1c, ADR 009): runs inside the API process with long polling, only
 * when TELEGRAM_ENABLED=true. It is one more interface like the web app: it calls the same
 * services and never grades on its own. R16: the allow-list middleware comes first.
 * Must not import the Mining module (S11) – a test checks the imports of this folder.
 */
import { Bot, type BotConfig, type Context } from 'grammy';
import type { Config } from '../config';
import type { ServiceContext } from '../context';
import type { AiProvider } from '../providers/ai/provider';
import type { WritingAi } from '../services/writing';
import { chatTurn, registerChat } from './chat';
import { registerInfoCommands } from './commands';
import { allowOnly } from './guard';
import { registerQuiz } from './quiz';
import { registerReview, reviewAnswer, stopReview } from './review';
import { startScheduler } from './scheduler';
import { deleteSession, loadSession } from './sessions';
import { T } from './texts';

const RETRY_MS = 60_000;

export interface BotOptions {
  /** Tests: skip getMe and capture the Telegram API calls. */
  botInfo?: BotConfig<Context>['botInfo'];
  /** Level 3 (/ask, /roleplay); without a provider /ask says AI is off, role-play is self-graded. */
  ai?: WritingAi;
}

export function createBot(
  ctx: ServiceContext,
  config: Pick<Config, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_ALLOWED_CHAT_ID'>,
  options: BotOptions = {},
): Bot {
  const bot = new Bot(config.TELEGRAM_BOT_TOKEN ?? '', { botInfo: options.botInfo });
  bot.use(allowOnly(config.TELEGRAM_ALLOWED_CHAT_ID ?? ''));
  registerInfoCommands(bot, ctx);
  registerReview(bot, ctx);
  registerQuiz(bot, ctx);
  registerChat(bot, ctx, options.ai ?? { provider: null, dailyLimit: 0 });

  bot.command('stop', async (c) => {
    if (await stopReview(c, ctx)) return;
    const chatId = String(c.chat?.id ?? '');
    if (loadSession(ctx, chatId)) {
      deleteSession(ctx, chatId);
      await c.reply(T.stopped);
      return;
    }
    await c.reply(T.nothingToStop);
  });

  // plain text: the answer to the running session, else a hint
  bot.on('message:text', async (c) => {
    if (c.message.text.startsWith('/')) return;
    if (await reviewAnswer(c, ctx, c.message.text)) return;
    if (await chatTurn(c, ctx, options.ai ?? { provider: null, dailyLimit: 0 }, c.message.text)) {
      return;
    }
    await c.reply(T.review.noSession);
  });
  bot.catch((err) => console.error('telegram bot error:', err.message));
  return bot;
}

/** Starts long polling; network errors are logged and retried by grammY, never crash the server. */
export function startBot(ctx: ServiceContext, config: Config, ai: AiProvider | null): Bot {
  const bot = createBot(ctx, config, { ai: { provider: ai, dailyLimit: config.AI_DAILY_LIMIT } });
  const chatId = config.TELEGRAM_ALLOWED_CHAT_ID ?? '';
  // proactive messages only ever go to Long's chat (R16)
  startScheduler(
    ctx,
    { send: async (text) => void (await bot.api.sendMessage(chatId, text)) },
    config.TZ_STUDY,
  );
  void bot.api
    .setMyCommands([
      { command: 'review', description: 'Ôn thẻ đến hạn' },
      { command: 'quiz', description: 'Quiz cuối buổi' },
      { command: 'today', description: 'Hôm nay cần làm gì' },
      { command: 'tip', description: 'Mẹo hôm nay' },
      { command: 'streak', description: 'Chuỗi ngày học' },
      { command: 'ask', description: 'Hỏi AI về tiếng Nhật' },
      { command: 'roleplay', description: 'Nhập vai bằng tin nhắn' },
      { command: 'end', description: 'Kết thúc nhập vai' },
      { command: 'stop', description: 'Dừng phiên' },
    ])
    .catch((err: Error) => console.error('telegram setMyCommands failed:', err.message));
  // no network at boot (R15: the app starts with the machine) → try again every minute;
  // a wrong token (401/404) is a config error and stops for good
  const run = () =>
    bot
      .start({ onStart: (me) => console.log(`Telegram bot @${me.username} polling`) })
      .catch((err: Error & { error_code?: number }) => {
        const fatal = err.error_code === 401 || err.error_code === 404;
        console.error(
          `telegram polling stopped: ${err.message}${fatal ? '' : ' – retrying in 60 s'}`,
        );
        if (!fatal) setTimeout(run, RETRY_MS).unref();
      });
  run();
  return bot;
}
