/**
 * The only fetch entry point for Client Components (security.md G-1).
 * The base URL always comes from the environment, never from user input.
 */
export const clientFetch = (path: string, init?: RequestInit): Promise<Response> => {
  const base = process.env['NEXT_PUBLIC_API_BASE_URL']
  if (base === undefined || base === '') {
    throw new Error('NEXT_PUBLIC_API_BASE_URL is required')
  }
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('clientFetch path must be a relative path starting with a single "/"')
  }
  return fetch(new URL(path, base), init)
}
