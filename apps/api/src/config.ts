import { DEFAULT_DAY_START_HOUR, DEFAULT_TZ_STUDY } from '@nihongo/shared';
import { z } from 'zod';

/** Empty strings in .env mean "not set". */
const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const booleanFlag = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((value) => value === 'true' || value === '1');

const intWithDefault = (fallback: number) =>
  z.preprocess(
    (value) => (value === undefined || value === '' ? fallback : value),
    z.coerce.number().int(),
  );

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
/** R18: PIN length when the app is on the internet. */
export const PUBLIC_PIN_MIN = 8;

export const configSchema = z
  .object({
    PORT: intWithDefault(3000).pipe(z.number().min(1).max(65535)),
    HOST: z.preprocess((v) => (v === '' ? undefined : v), z.string().default('127.0.0.1')),
    ACCESS_PIN: optionalString.pipe(
      z.string().min(4, 'ACCESS_PIN must have at least 4 characters').optional(),
    ),
    /**
     * Address the app is reached at from the internet (ADR 011), e.g.
     * https://longjp.japaneast.cloudapp.azure.com – set on the server only. Requires a strong PIN (R18).
     */
    PUBLIC_URL: optionalString.pipe(
      z
        .string()
        .regex(/^https:\/\/[^/\s]+\/?$/, 'PUBLIC_URL must be https://<host> (no path)')
        .optional(),
    ),
    TZ_STUDY: z.preprocess((v) => (v === '' ? undefined : v), z.string().default(DEFAULT_TZ_STUDY)),
    DAY_START_HOUR: intWithDefault(DEFAULT_DAY_START_HOUR).pipe(z.number().min(0).max(23)),
    DATA_DIR: z.preprocess((v) => (v === '' ? undefined : v), z.string().default('./data')),
    BACKUP_DIR: optionalString,
    /** content/ folder "Duyệt nội dung" writes to (default: content/ of the repo; e2e uses a copy). */
    CONTENT_DIR: optionalString,

    AI_ENABLED: booleanFlag,
    ANTHROPIC_API_KEY: optionalString,
    AI_MODEL: optionalString,
    AI_DAILY_LIMIT: intWithDefault(50).pipe(z.number().min(0)),
    AI_TIMEOUT_MS: intWithDefault(20000).pipe(z.number().min(1000)),

    TELEGRAM_ENABLED: booleanFlag,
    TELEGRAM_BOT_TOKEN: optionalString,
    TELEGRAM_ALLOWED_CHAT_ID: optionalString,

    PRONUNCIATION_PROVIDER: optionalString,
    AZURE_SPEECH_KEY: optionalString,
    AZURE_SPEECH_REGION: optionalString,
  })
  .superRefine((config, ctx) => {
    // R2: anything reachable from other machines must be protected by a PIN.
    if (!LOOPBACK_HOSTS.has(config.HOST) && !config.ACCESS_PIN) {
      ctx.addIssue({
        code: 'custom',
        path: ['ACCESS_PIN'],
        message: `HOST=${config.HOST} exposes the app to the network – set ACCESS_PIN (architecture.md R2)`,
      });
    }
    // R18: on the internet a 4-digit PIN falls to guessing within days – at least 8 characters.
    if (config.PUBLIC_URL && (config.ACCESS_PIN?.length ?? 0) < PUBLIC_PIN_MIN) {
      ctx.addIssue({
        code: 'custom',
        path: ['ACCESS_PIN'],
        message: `PUBLIC_URL is set – ACCESS_PIN needs at least ${PUBLIC_PIN_MIN} characters (architecture.md R18)`,
      });
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: config.TZ_STUDY });
    } catch {
      ctx.addIssue({
        code: 'custom',
        path: ['TZ_STUDY'],
        message: `Unknown time zone ${config.TZ_STUDY}`,
      });
    }
    // R16: the bot must never answer an unknown chat.
    if (
      config.TELEGRAM_ENABLED &&
      (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_ALLOWED_CHAT_ID)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['TELEGRAM_ENABLED'],
        message: 'TELEGRAM_ENABLED=true needs TELEGRAM_BOT_TOKEN and TELEGRAM_ALLOWED_CHAT_ID',
      });
    }
  });

export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Parses env vars; throws ConfigError listing every problem so the server refuses to start. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new ConfigError(`Invalid configuration:\n${lines.join('\n')}`);
  }
  return result.data;
}
