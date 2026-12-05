/**
 * R16: the very first middleware. Only TELEGRAM_ALLOWED_CHAT_ID gets anything back; every other
 * chat (strangers, groups the bot was added to) is ignored without a reply.
 */
import type { Context, MiddlewareFn } from 'grammy';

export function allowOnly(chatId: string): MiddlewareFn<Context> {
  return async (ctx, next) => {
    if (String(ctx.chat?.id ?? '') !== chatId) return;
    await next();
  };
}
