'use client'

import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { browserQueryClient } from '../lib/query-client'

export const Providers = ({ children }: { readonly children: React.ReactNode }) => {
  // In state, not a module: on the server, a shared one would mix the users' data.
  const [queryClient] = useState(browserQueryClient)
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
