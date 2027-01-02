import assert from 'node:assert/strict'
import { zProblemDetails } from '@{{PROJECT_NAME}}/contracts/zod'
import type { z } from 'zod'

export const problemOf = async (
  response: Response | undefined,
): Promise<z.infer<typeof zProblemDetails>> => {
  assert.ok(response, 'No response captured')
  return zProblemDetails.parse(await response.clone().json())
}
