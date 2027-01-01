import { useEffect, useState } from 'react'
import { useCallback } from 'react' // ✗ no-restricted-imports
import { Outside } from '../components/bad-code' // ✗ boundaries/dependencies
import { getHealth } from '../lib/api'

export const useFetchInEffect = () => {
  const [status, setStatus] = useState('')
  useEffect(() => {
    const load = async () => {
      const { data } = await getHealth() // ✗ no-restricted-syntax
      setStatus(data?.status ?? '')
    }
    void load()
  }, [])
  return { status, Outside }
}

export const useSave = (save: () => void) => useCallback(() => save(), [save])
