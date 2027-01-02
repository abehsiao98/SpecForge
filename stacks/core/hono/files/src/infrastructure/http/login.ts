import type { Context, MiddlewareHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { jwt } from 'hono/jwt'
import { matchedRoutes } from 'hono/route'
import { JWT_PARTY } from '../../config.ts'
import { PUBLIC_ROUTES } from './operation.ts'

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null

const claimsOf = (c: Context): Readonly<Record<string, unknown>> => {
  const claims: unknown = c.get('jwtPayload')
  return isObject(claims) ? claims : {}
}

// Who sent the request. Undefined where the contract asks for no login.
export const userIdOf = (c: Context): string | undefined => {
  const { sub } = claimsOf(c)
  return typeof sub === 'string' ? sub : undefined
}

// Every other route needs a valid token, one the contract does not have too. Without a key no token is valid.
export const requireLogin = (key: string | undefined): MiddlewareHandler => {
  // The time a token was issued says nothing of whether it is valid, and another clock may be a second ahead.
  const verification = { iss: JWT_PARTY, aud: JWT_PARTY, iat: false }
  const verified = key === undefined ? undefined : jwt({ secret: key, alg: 'HS256', verification })
  return async (c, next) => {
    // The first after this one: what a slice mounts for every method needs a token too.
    const route = matchedRoutes(c)[c.req.routeIndex + 1]
    if (route === undefined || PUBLIC_ROUTES.has(`${route.method} ${route.path}`)) {
      await next()
      return
    }
    if (verified === undefined) throw new HTTPException(401)
    await verified(c, async () => {
      // hono/jwt checks an expiry only where there is one, and no user at all.
      const { exp, sub } = claimsOf(c)
      if (exp === undefined || typeof sub !== 'string' || sub === '') throw new HTTPException(401)
      await next()
    })
  }
}
