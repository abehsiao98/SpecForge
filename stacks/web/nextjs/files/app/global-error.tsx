'use client'

import './globals.css'
import { ErrorPage } from '../components/error-page'

// When the layout itself fails: it takes the layout's place, so it brings its own <html>.
const GlobalError = ({ error, retry }: { readonly error: unknown; readonly retry: () => void }) => (
  <html lang="zh-TW">
    <body>
      <title>這一頁打不開</title>
      <ErrorPage error={error} onRetry={retry} />
    </body>
  </html>
)

export default GlobalError
