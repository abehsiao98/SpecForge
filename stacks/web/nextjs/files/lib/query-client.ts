import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, isPassing } from './problem'

const RETRIES = 2
// What the server fetched is not fetched again as soon as the browser takes over.
const FRESH = 5000

// A mistake in this code, not an answer of the core: the user is told little, the console all.
const onError = (error: unknown): void => {
  if (!(error instanceof ApiError)) reportError(error)
}

// Only a query is sent again, and only when that may help. A change is never: it may have been made.
export const browserQueryClient = (): QueryClient =>
  new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: FRESH,
        retry: (count, error) => count < RETRIES && isPassing(error),
      },
      mutations: { retry: false },
    },
  })

// One for each request: a shared one would mix the users' data. The browser does the trying again.
export const serverQueryClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } })
