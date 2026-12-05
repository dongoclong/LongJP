/** Telegram bot (business.md §8.1c, specs.md S15.1) through a fake Telegram API. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createTestContext, RULE_CONTENT } from './test-support/fixture';
import { fakeBot, STRANGER_CHAT } from './test-support/telegram';

describe('R16 – only Long', () => {
  it('a stranger gets nothing back, not even for /start', async () => {
    const t = fakeBot(createTestContext(RULE_CONTENT));
    for (const text of ['/start', '/today', '/review', 'hello']) {
      expect(await t.say(text, STRANGER_CHAT)).toEqual([]);
    }
    expect(t.calls).toEqual([]);
  });

  it('bot/ never imports the Mining module (S11)', () => {
    const dir = fileURLToPath(new URL('./bot', import.meta.url));
    for (const file of readdirSync(dir)) {
      const source = readFileSync(path.join(dir, file), 'utf8');
      expect(source, file).not.toMatch(/from ['"][^'"]*mining[^'"]*['"]/i);
    }
  });
});

describe('info commands', () => {
  it('/start, /help, /today, /tip, /streak answer Long', async () => {
    const t = fakeBot(createTestContext(RULE_CONTENT));
    expect((await t.say('/start'))[0]).toContain('Ryū-chan');
    expect((await t.say('/help'))[0]).toContain('/review');
    const today = (await t.say('/today'))[0];
    expect(today).toContain('0 thẻ cần ôn');
    expect(today).toContain('hôm nay chưa học');
    const tip = (await t.say('/tip'))[0];
    expect(tip).toContain('Hán Việt tận cùng -nh');
    expect((await t.say('/streak'))[0]).toContain('Chuỗi: 0日');
  });
});
