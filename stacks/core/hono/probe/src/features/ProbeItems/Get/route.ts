import { zGetProbeItemPath, zGetProbeItemResponse } from '@{{PROJECT_NAME}}/contracts/zod'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { respond } from '../../../infrastructure/http/respond.ts'
import { validate } from '../../../infrastructure/http/validate.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'

export const route: RouteFactory = ({ db }) =>
  new Hono().get('/probe-items/:id', validate('param', zGetProbeItemPath), async (c) => {
    const { id } = c.req.valid('param')
    const [row] = await db.select().from(probeItems).where(eq(probeItems.id, id))
    return row === undefined ? c.notFound() : respond(c, zGetProbeItemResponse, row)
  })
