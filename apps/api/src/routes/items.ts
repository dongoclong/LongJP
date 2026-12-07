import type { ItemDetailDto, UnlockItemResponse } from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getItemDetail, itemStatuses } from '../services/items';
import { unlockManually } from '../services/lessons';
import { itemCards, itemHistory, ruleAccuracy } from '../services/progress';

/**
 * GET /api/items/:id and GET /api/rules/:id (a rule is an item of type "rule");
 * POST /api/items/:id/unlock – "học vượt" (specs.md S1.3).
 */
export function itemRoutes(ctx: ServiceContext, type?: 'rule') {
  const routes = new Hono().get('/:id', (c) => {
    const id = c.req.param('id');
    const detail = getItemDetail(ctx, id);
    if (!detail || (type && detail.type !== type)) {
      throw new AppError(
        404,
        type === 'rule' ? 'RULE_NOT_FOUND' : 'ITEM_NOT_FOUND',
        `No ${type ?? 'item'} ${id}`,
      );
    }
    return c.json({
      ...detail,
      cards: itemCards(ctx, id),
      history: itemHistory(ctx, id),
      ...(detail.type === 'rule' && { accuracy: ruleAccuracy(ctx, id) }),
    } satisfies ItemDetailDto);
  });
  if (type) return routes;
  return routes.post('/:id/unlock', (c) => {
    const id = c.req.param('id');
    unlockManually(ctx, id);
    const status = itemStatuses(ctx, [id]).get(id) ?? 'locked';
    return c.json({ itemId: id, status } satisfies UnlockItemResponse);
  });
}
