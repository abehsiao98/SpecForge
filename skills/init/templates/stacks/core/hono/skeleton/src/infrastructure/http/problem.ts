import { STATUS_CODES } from 'node:http'
import type { ProblemDetails } from '@{{PROJECT_NAME}}/contracts'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { AppError } from '../../domain/errors.ts'

type ProblemMeta = { readonly type: string; readonly title: string }

// RFC 9457 `type` and `title` per status: ASP.NET Core's ProblemDetails table, entry for entry, so
// for these statuses a client cannot tell the two cores apart. Any other status falls back to
// `about:blank` and Node's reason phrase, as .NET falls back to its own (a few phrases differ:
// hono-api.md, 與 .NET core 的已知差異).
export const PROBLEM_META: Readonly<Record<number, ProblemMeta>> = {
  400: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1', title: 'Bad Request' },
  401: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.2', title: 'Unauthorized' },
  403: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.4', title: 'Forbidden' },
  404: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.5', title: 'Not Found' },
  405: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.6', title: 'Method Not Allowed' },
  406: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.7', title: 'Not Acceptable' },
  407: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.8',
    title: 'Proxy Authentication Required',
  },
  408: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.9', title: 'Request Timeout' },
  409: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.10', title: 'Conflict' },
  410: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.11', title: 'Gone' },
  411: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.12', title: 'Length Required' },
  412: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.13',
    title: 'Precondition Failed',
  },
  413: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.14', title: 'Content Too Large' },
  414: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.15', title: 'URI Too Long' },
  415: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.16',
    title: 'Unsupported Media Type',
  },
  416: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.17',
    title: 'Range Not Satisfiable',
  },
  417: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.18', title: 'Expectation Failed' },
  421: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.20',
    title: 'Misdirected Request',
  },
  422: { type: 'https://tools.ietf.org/html/rfc4918#section-11.2', title: 'Unprocessable Entity' },
  426: { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.22', title: 'Upgrade Required' },
  429: { type: 'https://tools.ietf.org/html/rfc6585#section-4', title: 'Too Many Requests' },
  500: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.6.1',
    title: 'An error occurred while processing your request.',
  },
  501: { type: 'https://tools.ietf.org/html/rfc9110#section-15.6.2', title: 'Not Implemented' },
  502: { type: 'https://tools.ietf.org/html/rfc9110#section-15.6.3', title: 'Bad Gateway' },
  503: { type: 'https://tools.ietf.org/html/rfc9110#section-15.6.4', title: 'Service Unavailable' },
  504: { type: 'https://tools.ietf.org/html/rfc9110#section-15.6.5', title: 'Gateway Timeout' },
  505: {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.6.6',
    title: 'HTTP Version Not Supported',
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
