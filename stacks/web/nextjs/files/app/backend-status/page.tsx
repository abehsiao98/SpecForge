'use client'

import { useQuery } from '@tanstack/react-query'
import { getHealthOptions } from '../../lib/api'

const BackendStatusPage = () => {
  const { data, isError } = useQuery(getHealthOptions())
  return (
    <main>
      <h1>Backend</h1>
      <output>{isError ? 'unreachable' : (data?.status ?? '…')}</output>
    </main>
  )
}

export default BackendStatusPage
