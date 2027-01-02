import type { Result } from '@{{PROJECT_NAME}}/shared/result'
import type { Executor } from './client.ts'

// Drizzle keeps what a transaction wrote unless its callback throws, and a refusal is returned:
// here err() undoes the writes as an exception does, and still reaches the caller as a value.
export const inTransaction = async <T, E>(
  db: Executor,
  run: (tx: Executor) => Promise<Result<T, E>>,
): Promise<Result<T, E>> => {
  class Refused extends Error {
    readonly refusal: Result<T, E>
    constructor(refusal: Result<T, E>) {
      super('The transaction was refused')
      this.refusal = refusal
    }
  }
  try {
    return await db.transaction(async (tx) => {
      const result = await run(tx)
      if (!result.ok) throw new Refused(result)
      return result
    })
  } catch (error) {
    if (error instanceof Refused) return error.refusal
    throw error
  }
}
