import type { Context } from 'hono';
import { type ZodType, z } from 'zod';
import { AppError } from './errors';

const fail = (error: z.ZodError): never => {
  throw new AppError(400, 'VALIDATION_ERROR', z.prettifyError(error));
};

export async function parseJson<S extends ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => undefined));
  return parsed.success ? parsed.data : fail(parsed.error);
}

export function parseQuery<S extends ZodType>(c: Context, schema: S): z.output<S> {
  const parsed = schema.safeParse(c.req.query());
  return parsed.success ? parsed.data : fail(parsed.error);
}
