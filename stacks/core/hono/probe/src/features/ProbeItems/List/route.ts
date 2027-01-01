import { and, asc, desc, eq, gte, inArray, isNotNull, isNull } from 'drizzle-orm'
import { readPage } from '../../../infrastructure/db/paging.ts'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { toContract } from '../to-contract.ts'

export const route: RouteFactory = ({ db }) =>
  operation('listProbeItems', async ({ query, answer }) => {
    const noted = query.hasNote === true ? isNotNull(probeItems.note) : isNull(probeItems.note)
    const { items, total } = await readPage(db, probeItems, query, {
      where: and(
        query.status === undefined ? undefined : eq(probeItems.status, query.status),
        query.ids === undefined ? undefined : inArray(probeItems.id, query.ids),
        query.hasNote === undefined ? undefined : noted,
        query.updatedSince === undefined
          ? undefined
          : gte(probeItems.updatedAt, new Date(query.updatedSince)),
        query.minQuantity === undefined ? undefined : gte(probeItems.quantity, query.minQuantity),
        query.name === undefined ? undefined : eq(probeItems.name, query.name),
      ),
      orderBy: [query.sort === 'oldest' ? asc(probeItems.updatedAt) : desc(probeItems.updatedAt)],
    })
    return answer({ items: items.map(toContract), total })
  })
