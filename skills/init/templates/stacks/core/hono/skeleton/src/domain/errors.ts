// Expected business failures. A route returns one through appErrorResponse instead of throwing;
// only unexpected faults throw (they become a generic 500).
export type AppError =
  | { readonly kind: 'not_found'; readonly message: string }
  | { readonly kind: 'conflict'; readonly message: string }
  | {
      readonly kind: 'validation'
      readonly message: string
      readonly errors: Readonly<Record<string, readonly string[]>>
    }

export const notFound = (message: string): AppError => ({ kind: 'not_found', message })

export const conflict = (message: string): AppError => ({ kind: 'conflict', message })

export const validationError = (
  message: string,
  errors: Readonly<Record<string, readonly string[]>>,
): AppError => ({ kind: 'validation', message, errors })
