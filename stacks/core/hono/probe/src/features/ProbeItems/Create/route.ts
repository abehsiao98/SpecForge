import { randomUUIDv7 } from 'node:crypto'
import { assertDefined } from '@{{PROJECT_NAME}}/shared/assert'
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { toContract } from '../to-contract.ts'

export const route: RouteFactory = ({ db }) =>
  operation('createProbeItem', async ({ body, answer }) => {
    const { remindAt, ...fields } = body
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
    return answer(toContract(row))
  })
