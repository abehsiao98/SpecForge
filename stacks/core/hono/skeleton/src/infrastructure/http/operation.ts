import { operations } from '@{{PROJECT_NAME}}/contracts/operations'
import type { Context } from 'hono'
import type { z } from 'zod'
import { type Answer, fit } from './respond.ts'
import { type Replacement, readBody, readParameters, replacement } from './validate.ts'

type Operations = typeof operations
type OperationId = keyof Operations

// An operation as the contract writes it.
type Written = {
  readonly method: 'get' | 'post' | 'put' | 'delete'
  readonly path: string
  readonly isPublic: boolean
  readonly status: 200 | 201 | 204
  readonly params?: z.ZodObject | undefined
  readonly query?: z.ZodObject | undefined
  readonly body?: z.ZodType
  readonly answer?: z.ZodType
}

type Read<O, Part extends string> =
  O extends Readonly<Record<Part, infer S extends z.ZodType>> ? z.output<S> : undefined

// What a handler gets: the request's values, checked and read as the contract writes them, and answer(),
// which sends the operation's success.
export type Call<Id extends OperationId> = {
  readonly c: Context
  readonly params: Read<Operations[Id], 'params'>
  readonly query: Read<Operations[Id], 'query'>
  readonly body: Operations[Id]['method'] extends 'put'
    ? Replacement<Read<Operations[Id], 'body'>>
    : Read<Operations[Id], 'body'>
  readonly answer: Operations[Id] extends { readonly answer: infer S extends z.ZodType }
    ? (value: Answer<z.input<S>>) => Response
    : () => Response
}

// What a slice serves. Where it is served is not the slice's to say.
export type Operation = {
  readonly id: OperationId
  readonly serve: (c: Context) => Promise<Response>
}

const WRITTEN: Readonly<Record<OperationId, Written>> = operations

// The contract's /items/{id} is Hono's /items/:id.
const placeOf = ({
  method,
  path,
}: Written): { readonly method: string; readonly path: string } => ({
  method: method.toUpperCase(),
  path: path.replaceAll(/\{(\w+)\}/g, ':$1'),
})

// Where Hono serves an operation.
export const routeOf = (id: OperationId): { readonly method: string; readonly path: string } =>
  placeOf(WRITTEN[id])

// The operations open to everyone (security: []), as Hono names their routes.
export const PUBLIC_ROUTES: ReadonlySet<string> = new Set(
  Object.values(WRITTEN)
    .filter(({ isPublic }) => isPublic)
    .map(placeOf)
    .map(({ method, path }) => `${method} ${path}`),
)

// Serves one operation of the contract. Its method, path, checks, fields and status all come from there.
export const operation = <Id extends OperationId>(
  id: Id,
  handle: (call: Call<Id>) => Response | Promise<Response>,
): Operation => {
  const { method, params, query, body, status, answer }: Written = WRITTEN[id]
  // The same table gives the types and the values: what was read by its schemas is of its types.
  const isCall = (call: object): call is Call<Id> => 'answer' in call
  return {
    id,
    serve: async (c) => {
      const given = readParameters(c, { params, query })
      if (!given.ok) return given.error
      const sent = body === undefined ? undefined : await readBody(c, body)
      if (sent?.ok === false) return sent.error
      const call: object = {
        c,
        ...given.value,
        body: body !== undefined && method === 'put' ? replacement(body, sent?.value) : sent?.value,
        answer: (value?: unknown) =>
          status === 204 || answer === undefined
            ? c.body(null, status)
            : c.json(fit(answer, value), status),
      }
      if (!isCall(call)) throw new Error(`${id} has nothing to answer with`)
      return handle(call)
    },
  }
}
