import { zListProbeItemsQuery, zListProbeItemsResponse } from '@{{PROJECT_NAME}}/contracts/zod'
import { and, desc, eq, gte } from 'drizzle-orm'
import { Hono } from 'hono'
import { readPage } from '../../../infrastructure/db/paging.ts'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { respond } from '../../../infrastructure/http/respond.ts'
import { validate } from '../../../infrastructure/http/validate.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'

export const route: RouteFactory = ({ db }) =>
  new Hono().get('/probe-items', validate('query', zListProbeItemsQuery), async (c) => {
    const query = c.req.valid('query')
    const page = await readPage(db, probeItems, query, {
      where: and(
        query.status === undefined ? undefined : eq(probeItems.status, query.status),
        query.updatedSince === undefined
          ? undefined
          : gte(probeItems.updatedAt, new Date(query.updatedSince)),
        query.minQuantity === undefined ? undefined : gte(probeItems.quantity, query.minQuantity),
        query.name === undefined ? undefined : eq(probeItems.name, query.name),
      ),
      orderBy: [desc(probeItems.updatedAt)],
    })
    return respond(c, zListProbeItemsResponse, page)
  })
