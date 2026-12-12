type AssertDefined = <T>(value: T, message: string) => asserts value is NonNullable<T>

export const assertDefined: AssertDefined = (value, message) => {
  if (value === null || value === undefined) {
    throw new Error(message)
  }
}
