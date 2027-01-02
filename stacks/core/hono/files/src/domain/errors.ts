export type AppError =
  | { readonly kind: 'not_found'; readonly message: string }
  | { readonly kind: 'forbidden'; readonly message: string }
  | { readonly kind: 'conflict'; readonly message: string }
  | {
      readonly kind: 'validation'
      readonly message: string
      readonly errors: Readonly<Record<string, readonly string[]>>
    }

export const notFound = (message: string): AppError => ({ kind: 'not_found', message })

export const forbidden = (message: string): AppError => ({ kind: 'forbidden', message })

export const conflict = (message: string): AppError => ({ kind: 'conflict', message })

export const validationError = (
  message: string,
  errors: Readonly<Record<string, readonly string[]>>,
): AppError => ({ kind: 'validation', message, errors })
