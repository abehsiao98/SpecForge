import type { Hono } from 'hono'
import type { AppConfig } from '../../config.ts'
import type { Database } from '../db/client.ts'

export type AppDeps = { readonly config: AppConfig; readonly db: Database }

export type RouteFactory = (deps: AppDeps) => Hono
