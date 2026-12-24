/** Simple commands: /start /help /today /tip /streak (specs.md S15.1). Read-only. */
import type { Bot } from 'grammy';
import type { ServiceContext } from '../context';
import { getDashboard } from '../services/dashboard';
import { getStreak } from '../services/streak';
import { testsDue } from '../services/tests';
import { getTips } from '../services/tips';
import { bold, esc, HTML } from './format';
import { T } from './texts';

export function registerInfoCommands(bot: Bot, ctx: ServiceContext): void {
  bot.command('start', (c) => c.reply(T.start));
  bot.command('help', (c) => c.reply(T.help));

  bot.command('today', (c) => {
    const d = getDashboard(ctx);
    const due = testsDue(ctx);
    const s = getStreak(ctx);
    return c.reply(
      T.today({
        due: d.reviews.dueNow,
        lessons: d.lessons.available,
        kanjiTest: due.kanji.due,
        mock: due.mock && T.mockName(due.mock.kind, due.mock.level),
        quiz: due.sessionQuiz.available,
        streak: s.current,
        done: s.todayCompleted,
      }),
    );
  });

  bot.command('tip', (c) => {
    const tip = getTips(ctx).tipOfDay;
    if (!tip) return c.reply(T.noTip);
    const lines = [bold(tip.title), esc(tip.explanationVi)];
    if (tip.stats) lines.push(esc(T.tipWrong(tip.stats.wrong, tip.stats.answers)));
    return c.reply(lines.join('\n\n'), HTML);
  });

  bot.command('streak', (c) => {
    const s = getStreak(ctx);
    return c.reply(
      T.streak({
        current: s.current,
        best: s.best,
        tickets: s.tickets,
        rank: s.rank,
        next: s.nextRank ? { title: s.nextRank.title, left: s.nextRank.from - s.best } : null,
        sleeping: s.stage === 'sleeping',
      }),
    );
  });
}
