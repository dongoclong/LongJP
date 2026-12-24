/** /api/read-aloud – Đọc to & trình bày (business.md §9.2, specs.md S21). */
import {
  RECORDING_MAX_BYTES,
  RECORDING_MAX_PARTS,
  type ReadAloudAttempt,
  type ReadAloudOverview,
  type ReadAloudText,
  type RecordingsInfo,
  readAloudAttemptRequestSchema,
  readAloudPhraseRequestSchema,
  readAloudSelfGradeRequestSchema,
  readAloudTextQuerySchema,
  recordingsKeptRequestSchema,
  type SpeakingPhraseAddResponse,
} from '@nihongo/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Config } from '../config';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import type { AiProvider } from '../providers/ai/provider';
import type { PracticeAi } from '../services/ai-call';
import {
  addReadAloudPhrase,
  readAloudOverview,
  readAloudText,
  selfGradeReadAloud,
  submitReadAloud,
} from '../services/read-aloud';
import {
  audioExtension,
  deleteAllRecordings,
  readRecordingPart,
  recordingsInfo,
  saveRecordingPart,
  setRecordingsKept,
} from '../services/recordings';
import { parseJson, parseQuery } from '../validation';

const number = (raw: string, max = Number.MAX_SAFE_INTEGER) => {
  const n = z.coerce.number().int().positive().max(max).safeParse(raw);
  if (!n.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad number in the path');
  return n.data;
};

export function readAloudRoutes(
  ctx: ServiceContext,
  config: Pick<Config, 'AI_DAILY_LIMIT'>,
  provider: AiProvider | null,
) {
  const ai: PracticeAi = { provider, dailyLimit: config.AI_DAILY_LIMIT };
  return (
    new Hono()
      .get('/', (c) => c.json(readAloudOverview(ctx, ai) satisfies ReadAloudOverview))
      .get('/text', async (c) => {
        const { id, level } = parseQuery(c, readAloudTextQuerySchema);
        return c.json((await readAloudText(ctx, level, id)) satisfies ReadAloudText);
      })
      .post('/attempts', async (c) => {
        const body = await parseJson(c, readAloudAttemptRequestSchema);
        return c.json((await submitReadAloud(ctx, ai, body)) satisfies ReadAloudAttempt);
      })
      .post('/attempts/:id/self-grade', async (c) => {
        const { ok } = await parseJson(c, readAloudSelfGradeRequestSchema);
        const id = number(c.req.param('id'));
        return c.json((await selfGradeReadAloud(ctx, id, ok)) satisfies ReadAloudAttempt);
      })
      .post('/attempts/:id/phrases', async (c) => {
        const body = await parseJson(c, readAloudPhraseRequestSchema);
        const added = await addReadAloudPhrase(ctx, number(c.req.param('id')), body);
        return c.json(added satisfies SpeakingPhraseAddResponse);
      })
      // the audio itself: stays on this server (S11)
      .put(
        '/attempts/:id/recording/:part',
        bodyLimit({
          maxSize: RECORDING_MAX_BYTES,
          onError: () => {
            throw new AppError(413, 'RECORDING_TOO_LARGE', 'This recording is too large');
          },
        }),
        async (c) => {
          const id = number(c.req.param('id'));
          const part = number(c.req.param('part'), RECORDING_MAX_PARTS);
          const extension = audioExtension(c.req.header('content-type'));
          if (!extension) throw new AppError(415, 'NOT_AUDIO', 'Expected webm, mp4 or ogg audio');
          const stored = await saveRecordingPart(
            ctx,
            id,
            part,
            extension,
            await c.req.arrayBuffer(),
          );
          return c.json({ stored });
        },
      )
      .get('/attempts/:id/recording/:part', (c) => {
        const { bytes, type } = readRecordingPart(
          ctx,
          number(c.req.param('id')),
          number(c.req.param('part'), RECORDING_MAX_PARTS),
        );
        return c.body(new Uint8Array(bytes), 200, {
          'Content-Type': type,
          'Cache-Control': 'private, no-store',
        });
      })
      .get('/recordings', (c) => c.json(recordingsInfo(ctx) satisfies RecordingsInfo))
      .put('/recordings', async (c) => {
        const { kept } = await parseJson(c, recordingsKeptRequestSchema);
        return c.json(setRecordingsKept(ctx, kept) satisfies RecordingsInfo);
      })
      .delete('/recordings', (c) => c.json(deleteAllRecordings(ctx) satisfies RecordingsInfo))
  );
}
