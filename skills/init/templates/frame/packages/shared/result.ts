type Ok<T> = { readonly ok: true; readonly value: T }
type Err<E> = { readonly ok: false; readonly error: E }
export type Result<T, E> = Ok<T> | Err<E>

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value })
export const err = <E>(error: E): Err<E> => ({ ok: false, error })

/**
 * Wraps a throwing async operation into a Result.
 */
export const tryCatchAsync = async <T, E>(
  fn: () => Promise<T>,
  mapErr: (cause: unknown) => E,
): Promise<Result<T, E>> => {
  try {
    return ok(await fn())
  } catch (cause) {
    return err(mapErr(cause))
  }
}
