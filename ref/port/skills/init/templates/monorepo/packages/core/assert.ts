type AssertDefined = <T>(value: T, message: string) => asserts value is NonNullable<T>

/**
 * Asserts `value` is neither `null` nor `undefined`.
 * @throws {Error} When `value` is `null` or `undefined`.
 */
export const assertDefined: AssertDefined = (value, message) => {
  if (value === null || value === undefined) {
    throw new Error(message)
  }
}
