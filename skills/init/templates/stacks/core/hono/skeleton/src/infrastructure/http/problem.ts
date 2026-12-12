import { STATUS_CODES } from 'node:http'
import type { ProblemDetails } from '@{{PROJECT_NAME}}/contracts'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { AppError } from '../../domain/errors.ts'

type ProblemMeta = { readonly type: string; readonly title: string }

// RFC 9457 `type` and `title` per status: exactly what the .NET core answers, so a client cannot
// tell the two cores apart. Any other status falls back to `about:blank` and the reason phrase.
export const PROBLEM_META: Readonly<Record<number, ProblemMeta>> = {
  400: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1', title: 'Bad Request' },
  404: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.5', title: 'Not Found' },
  409: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.10', title: 'Conflict' },
  413: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.14', title: 'Content Too Large' },
  415: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.16',
    title: 'Unsupported Media Type',
  },
  429: { type: 'https://tools.ietf.org/html/rfc6585#section-4', title: 'Too Many Requests' },
  500: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.6.1',
    title: 'An error occurred while processing your request.',
  },
}

export type ProblemExtras = {
  readonly title?: string
  readonly detail?: string
  readonly errors?: Readonly<Record<string, readonly string[]>>
}

const copyErrors = (
  errors: Readonly<Record<string, readonly string[]>>,
): Record<string, string[]> =>
  Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, [...messages]]))

// Every error response leaves through here: `application/problem+json`, shaped by the contract.
export const problemResponse = (
  c: Context,
  status: ContentfulStatusCode,
  extras: ProblemExtras = {},
): Response => {
  const meta = PROBLEM_META[status] ?? {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
  }
  const body: ProblemDetails = {
    type: meta.type,
    title: extras.title ?? meta.title,
    status,
    ...(extras.detail === undefined ? {} : { detail: extras.detail }),
    ...(extras.errors === undefined ? {} : { errors: copyErrors(extras.errors) }),
  }
  return c.body(JSON.stringify(body), status, { 'Content-Type': 'application/problem+json' })
}

export const appErrorResponse = (c: Context, error: AppError): Response => {
  switch (error.kind) {
    case 'not_found':
      return problemResponse(c, 404, { detail: error.message })
    case 'conflict':
      return problemResponse(c, 409, { detail: error.message })
    case 'validation':
      return problemResponse(c, 400, { detail: error.message, errors: error.errors })
  }
}
