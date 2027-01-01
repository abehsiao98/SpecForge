import { updateVersioned } from '../../../infrastructure/db/rows.ts'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { toContract } from '../to-contract.ts'

export const route: RouteFactory = ({ db }) =>
  operation('updateProbeItem', async ({ c, params, body, answer }) => {
    const { version, remindAt, ...fields } = body
    const changed = { ...fields, remindAt: remindAt === null ? null : new Date(remindAt) }
    const told = '這個項目已經被別人改過'
    const row = await updateVersioned(db, probeItems, params.id, version, changed, told)
    return row === undefined ? c.notFound() : answer(toContract(row))
  })
