export type ProblemDetails = {
  readonly type?: string
  readonly title: string
  readonly status: number
  readonly detail?: string
  readonly errors?: Readonly<Record<string, readonly string[] | undefined>>
}

const REASON_PHRASES: Readonly<Record<number, string>> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
}

/**
 * Constructs a RFC 9457 ProblemDetails response body.
 */
export const toProblemDetails = (status: number, detail?: string): ProblemDetails => ({
  type: `https://httpstatuses.io/${status}`,
  title: REASON_PHRASES[status] ?? 'Error',
  status,
  ...(detail !== undefined ? { detail } : {}),
})
