import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Loading } from './loading'
import { ProblemAlert } from './problem-alert'

// Shows what a query brought, and what the user needs to know while it has not or when it cannot.
export const QueryView = <T,>({
  query,
  children,
}: {
  readonly query: Pick<UseQueryResult<T, unknown>, 'data' | 'error' | 'refetch'>
  readonly children: (data: T) => ReactNode
}) => {
  const { data, error, refetch } = query
  return (
    <>
      {error !== null && <ProblemAlert error={error} onRetry={() => void refetch()} />}
      {data === undefined && error === null && <Loading />}
      {data !== undefined && children(data)}
    </>
  )
}
