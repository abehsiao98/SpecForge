import { randomUUIDv7 } from 'node:crypto'
import { zCreateProbeItemBody, zCreateProbeItemResponse } from '@{{PROJECT_NAME}}/contracts/zod'
import { assertDefined } from '@{{PROJECT_NAME}}/shared/assert'
import { Hono } from 'hono'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { respond } from '../../../infrastructure/http/respond.ts'
import { validate } from '../../../infrastructure/http/validate.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'

export const route: RouteFactory = ({ db }) =>
  new Hono().post('/probe-items', validate('json', zCreateProbeItemBody), async (c) => {
    const { remindAt, ...fields } = c.req.valid('json')
    const [row] = await db
      .insert(probeItems)
      .values({
        ...fields,
        id: randomUUIDv7(),
        remindAt: remindAt === null ? null : new Date(remindAt),
        internalNote: 'probe',
      })
      .returning()
    assertDefined(row, 'The insert returned no row')
    return respond(c, zCreateProbeItemResponse, row, 201)
  })
