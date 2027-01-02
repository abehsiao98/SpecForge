import { dehydrate, HydrationBoundary, type QueryClient } from '@tanstack/react-query'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { ApiError } from '../lib/problem'
import { serverQueryClient } from '../lib/query-client'

// Around what anyone may see without signing in: the server fetches it first, so that the page
// arrives with its content, and the browser takes over from there with the same useQuery.
export const Prefetch = async ({
  load,
  children,
}: {
  readonly load: (client: QueryClient) => readonly Promise<unknown>[]
  readonly children: ReactNode
}) => {
  // Not while building: there is no core to ask.
  await connection()
  const client = serverQueryClient()
  const results = await Promise.allSettled(load(client))
  // Whatever else failed, the browser asks again: in production Next hides what a server error said.
  for (const result of results) {
    if (result.status === 'fulfilled') continue
    // A mistake in this code: it goes to error.tsx and the log.
    if (!(result.reason instanceof ApiError)) throw result.reason
    if (result.reason.problem.kind === 'notFound') notFound()
  }
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>
}
