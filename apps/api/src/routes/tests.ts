import {
  answerTestRequestSchema,
  createTestRequestSchema,
  type MocksResponse,
  postponeTestRequestSchema,
  type TestHistory,
  type TestResponse,
  type TestsDueResponse,
  testSectionRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import {
  answerTest,
  createTest,
  finishTest,
  getTest,
  mocksOverview,
  moveSection,
  postponeTest,
  testHistory,
  testsDue,
} from '../services/tests';
import { parseJson } from '../validation';

const testId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(404, 'TEST_NOT_FOUND', 'Bad test id');
  return id;
};

/** Periodic tests (architecture.md §6, specs.md S10.2). */
export function testRoutes(ctx: ServiceContext) {
  return (
    new Hono()
      .get('/due', (c) => c.json(testsDue(ctx) satisfies TestsDueResponse))
      // JLPT mock tests (specs.md S19 "Chi tiết (h)")
      .get('/mocks', (c) => c.json(mocksOverview(ctx) satisfies MocksResponse))
      .get('/history', (c) => c.json(testHistory(ctx) satisfies TestHistory))
      .post('/postpone', async (c) => {
        const { kind } = await parseJson(c, postponeTestRequestSchema);
        return c.json(postponeTest(ctx, kind) satisfies TestsDueResponse);
      })
      .post('/', async (c) => {
        const { kind, level } = await parseJson(c, createTestRequestSchema);
        return c.json(createTest(ctx, kind, level) satisfies TestResponse, 201);
      })
      .get('/:id', (c) => c.json(getTest(ctx, testId(c.req.param('id'))) satisfies TestResponse))
      .post('/:id/answers', async (c) => {
        const body = await parseJson(c, answerTestRequestSchema);
        answerTest(ctx, testId(c.req.param('id')), body);
        return c.body(null, 204);
      })
      // full mock: lock the running part / start the next one (S19 "Chi tiết (h2)")
      .post('/:id/section', async (c) => {
        const body = await parseJson(c, testSectionRequestSchema);
        return c.json(moveSection(ctx, testId(c.req.param('id')), body) satisfies TestResponse);
      })
      .post('/:id/finish', (c) =>
        c.json(finishTest(ctx, testId(c.req.param('id'))) satisfies TestResponse),
      )
  );
}
