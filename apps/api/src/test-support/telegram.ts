/**
 * A bot with a fake Telegram API for tests: no network, every outgoing call is recorded, and
 * updates are fed in with handleUpdate. Chat ids are synthetic.
 */
import type { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { createBot } from '../bot';
import type { ServiceContext } from '../context';
import type { WritingAi } from '../services/writing';

export const LONG_CHAT = 1001;
export const STRANGER_CHAT = 2002;

export interface SentCall {
  method: string;
  payload: Record<string, unknown>;
}

export function fakeBot(ctx: ServiceContext, ai?: WritingAi) {
  const calls: SentCall[] = [];
  const bot: Bot = createBot(
    ctx,
    { TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_ALLOWED_CHAT_ID: String(LONG_CHAT) },
    {
      botInfo: {
        id: 42,
        is_bot: true,
        first_name: 'Ryu',
        username: 'ryu_test_bot',
        can_join_groups: false,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
        can_connect_to_business: false,
        has_main_web_app: false,
        has_topics_enabled: false,
        allows_users_to_create_topics: false,
      } as never,
      ...(ai && { ai }),
    },
  );
  let messageId = 100;
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    const p = payload as { chat_id?: number; text?: string };
    const result =
      method === 'sendMessage' || method === 'editMessageText'
        ? {
            message_id: ++messageId,
            date: 0,
            chat: { id: p.chat_id ?? LONG_CHAT, type: 'private' },
            text: p.text,
          }
        : true;
    return { ok: true, result } as never;
  });

  let updateId = 0;
  const base = (chatId: number) => ({
    chat: { id: chatId, type: 'private' as const, first_name: 'Long' },
    from: { id: chatId, is_bot: false, first_name: 'Long' },
    date: Math.floor(ctx.now().getTime() / 1000),
  });

  /** Long (or someone else) sends a text; returns the texts the bot replied with. */
  async function say(text: string, chatId = LONG_CHAT): Promise<string[]> {
    const before = calls.length;
    const isCommand = text.startsWith('/');
    const update: Update = {
      update_id: ++updateId,
      message: {
        message_id: ++messageId,
        ...base(chatId),
        text,
        ...(isCommand && {
          entities: [{ type: 'bot_command', offset: 0, length: text.split(' ')[0]?.length ?? 0 }],
        }),
      },
    } as Update;
    await bot.handleUpdate(update);
    return texts(calls.slice(before));
  }

  /** Long presses an inline button. */
  async function press(data: string, chatId = LONG_CHAT): Promise<string[]> {
    const before = calls.length;
    await bot.handleUpdate({
      update_id: ++updateId,
      callback_query: {
        id: String(++updateId),
        from: base(chatId).from,
        chat_instance: 'x',
        data,
        message: { message_id: messageId, ...base(chatId), text: '' },
      },
    } as Update);
    return texts(calls.slice(before));
  }

  const texts = (list: SentCall[]) =>
    list
      .filter((c) => c.method === 'sendMessage' || c.method === 'editMessageText')
      .map((c) => String(c.payload.text ?? ''));

  /** Inline keyboard of the last message sent. */
  function lastButtons(): { text: string; callback_data: string }[] {
    const last = [...calls].reverse().find((c) => c.method === 'sendMessage');
    const markup = last?.payload.reply_markup as
      | { inline_keyboard?: { text: string; callback_data: string }[][] }
      | undefined;
    return markup?.inline_keyboard?.flat() ?? [];
  }

  return { bot, calls, say, press, lastButtons };
}
