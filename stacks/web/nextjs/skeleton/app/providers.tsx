'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'

export const Providers = ({ children }: { readonly children: React.ReactNode }) => {
  // In state, not a module: on the server, a shared one would mix the users' data.
  const [queryClient] = useState(() => new QueryClient())
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
