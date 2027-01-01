import type { AppConfig } from '../../config.ts'
import type { Database } from '../db/client.ts'
import type { Operation } from '../http/operation.ts'
import type { Clock } from '../time/clock.ts'

export type AppDeps = { readonly config: AppConfig; readonly db: Database; readonly clock: Clock }

export type RouteFactory = (deps: AppDeps) => Operation
