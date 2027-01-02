import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Hono } from 'hono'
import { routeOf } from '../http/operation.ts'
import type { AppDeps, RouteFactory } from './types.ts'

const ROUTE_FILE = /^[^/]+\/[^/]+\/route\.ts$/

const hasRouteFactory = (mod: unknown): mod is { readonly route: RouteFactory } =>
  typeof mod === 'object' && mod !== null && 'route' in mod && typeof mod.route === 'function'

const loadRoute = async (featuresDir: string, file: string): Promise<RouteFactory> => {
  // A file URL, not a path: a Windows path is not a valid ESM specifier.
  const mod: unknown = await import(pathToFileURL(join(featuresDir, file)).href)
  if (!hasRouteFactory(mod)) {
    throw new Error(`${file}: expected \`export const route: RouteFactory\``)
  }
  return mod.route
}

export const registerFeatureRoutes = async (
  app: Hono,
  deps: AppDeps,
  featuresDir: string,
): Promise<void> => {
  const files = (await readdir(featuresDir, { recursive: true }))
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => ROUTE_FILE.test(file))
    .toSorted()
  const routes = await Promise.all(files.map((file) => loadRoute(featuresDir, file)))
  const served = new Map<string, string>()
  const operations = routes.map((route, index) => {
    const { id, serve } = route(deps)
    const file = files[index] ?? ''
    const other = served.get(id)
    if (other !== undefined) throw new Error(`${file} and ${other} both serve ${id}`)
    served.set(id, file)
    return { ...routeOf(id), serve }
  })
  // Hono takes the first that matches: /items/summary goes before /items/:id.
  const order = ({ path }: { readonly path: string }): string => path.replaceAll(':', '\u{ffff}')
  for (const { method, path, serve } of operations.toSorted((a, b) =>
    order(a) < order(b) ? -1 : 1,
  )) {
    app.on(method, path, serve)
  }
}
