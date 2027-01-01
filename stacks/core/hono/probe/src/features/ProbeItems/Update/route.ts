import {
  zUpdateProbeItemBody,
  zUpdateProbeItemPath,
  zUpdateProbeItemResponse,
} from '@{{PROJECT_NAME}}/contracts/zod'
import { Hono } from 'hono'
import { updateVersioned } from '../../../infrastructure/db/rows.ts'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { respond } from '../../../infrastructure/http/respond.ts'
import { replacement, validate } from '../../../infrastructure/http/validate.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'

export const route: RouteFactory = ({ db }) =>
  new Hono().put(
    '/probe-items/:id',
    validate('param', zUpdateProbeItemPath),
    validate('json', replacement(zUpdateProbeItemBody)),
    async (c) => {
      const { id } = c.req.valid('param')
      const { version, remindAt, ...fields } = c.req.valid('json')
      const changed = { ...fields, remindAt: remindAt === null ? null : new Date(remindAt) }
      const told = '這個項目已經被別人改過'
      const row = await updateVersioned(db, probeItems, id, version, changed, told)
      return row === undefined ? c.notFound() : respond(c, zUpdateProbeItemResponse, row)
    },
  )
