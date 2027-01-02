import { $, defineConfig } from '@hey-api/openapi-ts'
import { refusalText } from '@{{PROJECT_NAME}}/shared/refusal-text'

// techstack.md: text of up to this length is one line.
const ONE_LINE = 255

// The contract's x-messages: what a user is told when a value breaks the limit of that name.
const messagesOf = (schema: object): Readonly<Record<string, string | undefined>> =>
  (schema as { readonly 'x-messages'?: Readonly<Record<string, string>> })['x-messages'] ?? {}

// The generator turns the contract's exclusiveMaximum: true into the limit itself.
type Limits = { readonly minimum?: number; readonly maximum?: number; readonly exclusiveMinimum?: number; readonly exclusiveMaximum?: number }

// A number past 2^53 breaks Zod's own limit before the contract's: it is told the contract's all the same.
const withLimits = (schema: object): Readonly<Record<string, string | undefined>> => {
  const { minimum, maximum, exclusiveMinimum, exclusiveMaximum } = schema as Limits
  const low = exclusiveMinimum ?? minimum
  const high = exclusiveMaximum ?? maximum
  const told = (code: string, limit: object) => refusalText({ code, input: 0, origin: 'number', ...limit })
  return {
    ...(low === undefined ? {} : { minimum: told('too_small', { minimum: low, inclusive: exclusiveMinimum === undefined }) }),
    ...(high === undefined ? {} : { maximum: told('too_big', { maximum: high, inclusive: exclusiveMaximum === undefined }) }),
    ...messagesOf(schema),
  }
}

type Call = { readonly args: (options: unknown) => unknown } | undefined
type Node = (ctx: never) => unknown
type Resolving = { readonly schema: object; readonly nodes: object }

const text = (message: string | undefined) => (message === undefined ? $.id('undefined') : $.literal(message))
const issueIs = (key: string, value: ReturnType<typeof text>) => $('issue').attr(key).eq(value)

// The message for a value left out, and for one that is not of the type. A number too large for its type
// is zod's too_big too. Each limit's check asks this one when the contract says nothing for it, and then
// must not hear about the type.
const noValue = ({ required, type, minimum, maximum }: Readonly<Record<string, string | undefined>>, hasPattern: boolean) => {
  if ([required, type, minimum, maximum].every((message) => message === undefined)) return undefined
  const limits = [['too_big', maximum], ['too_small', minimum], ...(hasPattern ? [['invalid_format', undefined] as const] : [])] as const
  const otherwise = limits.reduce(
    (rest, [code, message]) => $.ternary(issueIs('code', $.literal(code))).do(text(message)).otherwise(rest),
    text(type) as never,
  )
  return $.func()
    .param('issue')
    .do($.return($.ternary(issueIs('input', $.id('undefined'))).do(text(required)).otherwise(otherwise)))
}

// Each of a schema's checks says the contract's message for it; one without is told in the words of
// packages/shared/refusal-text.ts.
const say = (ctx: Resolving, limits: Readonly<Record<string, string>>, options: { readonly abort?: true } = {}): void => {
  const messages = 'max' in limits ? withLimits(ctx.schema) : messagesOf(ctx.schema)
  const nodes = ctx.nodes as Record<string, Node>
  const give = (name: string, error: unknown, abort = false): void => {
    const node = nodes[name]
    if (node === undefined || (error === undefined && !abort)) return
    const given = $.object()
    if (abort) given.prop('abort', $.literal(true))
    if (error !== undefined) given.prop('error', error as string)
    nodes[name] = (at) => (node(at) as Call)?.args(given)
  }
  for (const name of ['base', 'format']) give(name, noValue(messages, 'pattern' in ctx.schema))
  for (const [name, limit] of Object.entries(limits)) {
    const message = messages[limit]
    give(name, message === undefined ? undefined : $.literal(message), options.abort === true && name !== 'pattern')
  }
}

// Zod also takes the year 0000, which PostgreSQL does not, and a time without seconds or finer than 7 digits,
// which .NET does not. JavaScript reads a time of the years before 100 back from PostgreSQL as another year.
const STORABLE: Readonly<Record<string, string>> = {
  date: '^(?!0000)',
  'date-time': '^(?!00)[0-9-]{10}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,7})?Z$',
}

export default defineConfig({
  // The contract bundled into one file (package.json's generate): read split, every type's name
  // would start with its file's.
  input: './dist/openapi.json',
  output: { path: 'generated/', clean: true, module: { extension: '.js' } },
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    { name: '@hey-api/client-fetch', includeInEntry: true },
    // Lists are read by page. What it generates for endless scrolling has types tsc cannot write out
    // from react-query 5.109 on.
    { name: '@tanstack/react-query', infiniteQueryOptions: false },
    {
      name: 'zod',
      requests: true,
      // An int64 is a plain integer, as its TypeScript type is: the contract keeps it within 2^53-1,
      // and the default BigInt cannot go through JSON.
      $resolvers: {
        number: (ctx) => {
          ctx.utils.shouldCoerceToBigInt = () => false
          ctx.utils.maybeBigInt = (value) => ctx.$.fromValue(value)
          say(ctx, { min: 'minimum', max: 'maximum' })
          return undefined
        },
        string: (ctx) => {
          // One length, min and max alike, is two checks, each with its own message.
          ctx.nodes.length = () => undefined
          // abort: a pattern is not tried on text that is too long, which could take it minutes.
          say(ctx, { minLength: 'minLength', maxLength: 'maxLength', pattern: 'pattern' }, { abort: true })
          // techstack.md: text of one line is read without the spaces around it.
          const { base } = ctx.nodes
          const { format, maxLength } = ctx.schema
          const storable = STORABLE[format ?? '']
          if (storable !== undefined) {
            const written = ctx.nodes.format
            const { type } = messagesOf(ctx.schema)
            ctx.nodes.format = (given) =>
              written(given)?.attr('regex').call($.regexp(storable), ...(type === undefined ? [] : [$.literal(type)]))
          }
          if (format === undefined && maxLength !== undefined && maxLength <= ONE_LINE) {
            ctx.nodes.base = (given) => base(given).attr('trim').call()
          }
          return undefined
        },
        array: (ctx) => {
          ctx.nodes.length = () => undefined
          say(ctx, { minLength: 'minItems', maxLength: 'maxItems' })
          return undefined
        },
        boolean: (ctx) => {
          say(ctx, {})
          return undefined
        },
        enum: (ctx) => {
          say(ctx, {})
          return undefined
        },
      },
    },
  ],
})
