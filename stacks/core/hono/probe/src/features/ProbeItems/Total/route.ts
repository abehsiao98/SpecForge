import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'

export const route: RouteFactory = ({ db }) =>
  operation('totalProbeItems', async ({ answer }) => answer({ total: await db.$count(probeItems) }))
