import type { ItemDetailDto } from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getItemDetail } from '../services/items';
import { itemCards, itemHistory, ruleAccuracy } from '../services/progress';

/** GET /api/items/:id and GET /api/rules/:id (a rule is an item of type "rule"). */
export function itemRoutes(ctx: ServiceContext, type?: 'rule') {
  return new Hono().get('/:id', (c) => {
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
}
