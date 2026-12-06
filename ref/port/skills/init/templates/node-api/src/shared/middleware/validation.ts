import type { z } from 'zod'
import { zValidator } from '@hono/zod-validator'
import { toProblemDetails } from '@{{PROJECT_NAME}}/core/problem-details'

/**
 * Wraps zValidator to return 400 + RFC 9457 ProblemDetails on validation failure.
 */
export const jsonValidator = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          ...toProblemDetails(400, 'One or more validation errors occurred.'),
          errors: result.error.flatten().fieldErrors,
        },
        400,
      )
    }
  })
