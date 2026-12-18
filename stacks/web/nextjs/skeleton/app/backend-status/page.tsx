'use client'

import { useEffect, useState } from 'react'
import { getHealth } from '../../lib/api'

const BackendStatusPage = () => {
  const [status, setStatus] = useState('…')
  useEffect(() => {
    getHealth().then(
      ({ data }) => setStatus(data?.status ?? 'error'),
      () => setStatus('unreachable'),
    )
  }, [])
  return (
    <main>
      <h1>Backend</h1>
      <output>{status}</output>
    </main>
  )
}

export default BackendStatusPage
