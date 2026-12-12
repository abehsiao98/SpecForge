import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Hono } from 'hono'
import type { AppDeps, RouteFactory } from './types.ts'

// <Feature>/<Action>/route.ts: nothing shallower, nothing deeper.
const ROUTE_FILE = /^[^/]+\/[^/]+\/route\.ts$/

const hasRouteFactory = (mod: unknown): mod is { readonly route: RouteFactory } =>
  typeof mod === 'object' && mod !== null && 'route' in mod && typeof mod.route === 'function'

// Mounts every feature route at startup, like the .NET core's IEndpointModule scan: adding a
// feature never edits app.ts, so slices built in parallel never contend for one file.
export const registerFeatureRoutes = async (
  app: Hono,
  deps: AppDeps,
  featuresDir: string,
): Promise<void> => {
  const files = (await readdir(featuresDir, { recursive: true }))
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => ROUTE_FILE.test(file))
    .toSorted()
  for (const file of files) {
    // A file URL, not a path: a Windows path is not a valid ESM specifier.
    const mod: unknown = await import(pathToFileURL(join(featuresDir, file)).href)
    if (!hasRouteFactory(mod)) {
      throw new Error(`${file}: expected \`export const route: RouteFactory\``)
    }
    app.route('/', mod.route(deps))
  }
}
