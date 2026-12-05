import {
  type MiningAddResponse,
  type MiningParseResponse,
  miningAddRequestSchema,
  miningParseRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getTokenizer } from '../providers/tokenizer';
import { parseJson } from '../validation';
import { addWords, parseText } from './service';

/** POST /api/mining/parse, POST /api/mining/add (architecture.md §6, specs.md S8.3). */
export function miningRoutes(ctx: ServiceContext) {
  return new Hono()
    .post('/parse', async (c) => {
      const { text } = await parseJson(c, miningParseRequestSchema);
      const tokenizer = await getTokenizer();
      return c.json(parseText(ctx, tokenizer, text) satisfies MiningParseResponse);
    })
    .post('/add', async (c) => {
      const body = await parseJson(c, miningAddRequestSchema);
      return c.json(addWords(ctx, body) satisfies MiningAddResponse);
    });
}
