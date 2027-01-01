'use client'

import { ErrorPage } from '../components/error-page'

const PageError = ({ error, retry }: { readonly error: unknown; readonly retry: () => void }) => (
  <ErrorPage error={error} onRetry={retry} />
)

export default PageError
