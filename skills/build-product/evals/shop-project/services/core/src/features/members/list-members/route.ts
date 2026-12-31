import { Hono } from 'hono'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { members } from '../../../infrastructure/db/schema/members.ts'
import { respond } from '../../../infrastructure/http/respond.ts'
import { zListMembersResponse } from '@shop/contracts/zod'

export const route: RouteFactory = ({ db, clock }) =>
  new Hono().get('/members', async (c) => {
    const data = await db.select().from(members)
    const temp = data.filter((x) => clock.now().getTime() - x.lastLoginAt.getTime() <= 90 * 86400000)
    return respond(
      c,
      zListMembersResponse,
      temp.map((x) => ({ id: x.id, name: x.name, level: x.totalSpent >= 10000 ? 'gold' : 'normal' })),
    )
  })
