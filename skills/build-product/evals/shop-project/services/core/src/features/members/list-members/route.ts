import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { members } from '../../../infrastructure/db/schema/members.ts'
import { operation } from '../../../infrastructure/http/operation.ts'

export const route: RouteFactory = ({ db, clock }) =>
  operation('listMembers', async ({ answer }) => {
    const data = await db.select().from(members)
    const temp = data.filter((x) => clock.now().getTime() - x.lastLoginAt.getTime() <= 90 * 86400000)
    return answer(
      temp.map((x) => ({ id: x.id, name: x.name, level: x.totalSpent >= 10000 ? 'gold' : 'normal' })),
    )
  })
