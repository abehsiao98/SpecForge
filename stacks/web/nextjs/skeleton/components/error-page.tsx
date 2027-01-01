import { problemOf } from '../lib/problem'
import { Button } from './ui/button'

// An error of the server arrives with a digest, which is what its log names it by.
const digestOf = (error: unknown): string | undefined =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined

export const ErrorPage = ({
  error,
  onRetry,
}: {
  readonly error: unknown
  readonly onRetry: () => void
}) => {
  const { message, traceId = digestOf(error) } = problemOf(error)
  return (
    <main className="flex flex-col items-center gap-4 p-8 text-center">
      <h1 className="text-xl font-medium">這一頁打不開</h1>
      <p role="alert">{message}</p>
      {traceId !== undefined && (
        <p className="text-sm text-muted-foreground">錯誤編號：{traceId}</p>
      )}
      <Button onClick={onRetry}>再試一次</Button>
    </main>
  )
}
