import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config';

describe('loadConfig', () => {
  it('applies defaults from .env.example semantics', () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      PORT: 3000,
      HOST: '127.0.0.1',
      TZ_STUDY: 'Asia/Ho_Chi_Minh',
      DAY_START_HOUR: 4,
      DATA_DIR: './data',
      AI_ENABLED: false,
      TELEGRAM_ENABLED: false,
    });
    expect(config.ACCESS_PIN).toBeUndefined();
  });

  it('treats empty values as unset', () => {
    const config = loadConfig({ ACCESS_PIN: '', PORT: '', HOST: '', AI_ENABLED: '' });
    expect(config.ACCESS_PIN).toBeUndefined();
    expect(config.PORT).toBe(3000);
    expect(config.HOST).toBe('127.0.0.1');
  });

  it('refuses HOST=0.0.0.0 without ACCESS_PIN (R2)', () => {
    expect(() => loadConfig({ HOST: '0.0.0.0' })).toThrow(ConfigError);
    expect(() => loadConfig({ HOST: '0.0.0.0', ACCESS_PIN: '' })).toThrow(/ACCESS_PIN/);
  });

  it('accepts HOST=0.0.0.0 with ACCESS_PIN', () => {
    expect(loadConfig({ HOST: '0.0.0.0', ACCESS_PIN: '482913' }).ACCESS_PIN).toBe('482913');
  });

  it('rejects a PIN shorter than 4 characters', () => {
    expect(() => loadConfig({ ACCESS_PIN: '123' })).toThrow(/at least 4/);
  });

  it('rejects an invalid port, start hour or time zone', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig({ DAY_START_HOUR: '24' })).toThrow(ConfigError);
    expect(() => loadConfig({ TZ_STUDY: 'Mars/Olympus' })).toThrow(/time zone/);
  });

  it('requires token and allowed chat id when Telegram is enabled (R16)', () => {
    expect(() => loadConfig({ TELEGRAM_ENABLED: 'true', TELEGRAM_BOT_TOKEN: 'x' })).toThrow(
      /TELEGRAM_ALLOWED_CHAT_ID/,
    );
  });
});
