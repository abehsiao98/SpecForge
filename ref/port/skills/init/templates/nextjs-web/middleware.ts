import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout']

const jwtSecret = process.env['JWT_SECRET']
if (!jwtSecret && process.env['NODE_ENV'] !== 'development') {
  throw new Error('JWT_SECRET is required in production')
}
const encodedSecret = new TextEncoder().encode(
  jwtSecret ?? 'dev-only-jwt-secret-not-for-production!!',
)

export const middleware = async (request: NextRequest) => {
  const { pathname } = request.nextUrl

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  const token = request.cookies.get('token')?.value
  if (!token) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    return NextResponse.redirect(loginUrl)
  }

  try {
    await jwtVerify(token, encodedSecret, {
      issuer: process.env['JWT_ISSUER'] ?? '{{PROJECT_NAME}}-api',
      audience: process.env['JWT_AUDIENCE'] ?? '{{PROJECT_NAME}}-client',
      clockTolerance: 30,
    })
    return NextResponse.next()
  } catch {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    return NextResponse.redirect(loginUrl)
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
