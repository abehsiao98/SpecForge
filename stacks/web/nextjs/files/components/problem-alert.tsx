import { problemOf } from '../lib/problem'
import { Alert, AlertDescription, AlertTitle } from './ui/alert'
import { Button } from './ui/button'

// The one place that shows what went wrong. Signed out and not allowed end here too: trying again
// does not help, and a login adds its link here.
export const ProblemAlert = ({
  error,
  onRetry,
}: {
  readonly error: unknown
  readonly onRetry?: () => void
}) => {
  const { kind, message, traceId, fields } = problemOf(error)
  const [told = message] = Object.values(fields)
  const isDenied = kind === 'signedOut' || kind === 'forbidden'
  return (
    <div className="flex flex-col items-start gap-2">
      <Alert variant="destructive">
        <AlertTitle>{told}</AlertTitle>
        {traceId !== undefined && <AlertDescription>錯誤編號：{traceId}</AlertDescription>}
      </Alert>
      {onRetry !== undefined && !isDenied && (
        <Button variant="outline" onClick={onRetry}>
          再試一次
        </Button>
      )}
    </div>
  )
}
