import { eq } from 'drizzle-orm'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { toContract } from '../to-contract.ts'

export const route: RouteFactory = ({ db }) =>
  operation('getProbeItem', async ({ c, params, answer }) => {
    const [row] = await db.select().from(probeItems).where(eq(probeItems.id, params.id))
    return row === undefined ? c.notFound() : answer(toContract(row))
  })
