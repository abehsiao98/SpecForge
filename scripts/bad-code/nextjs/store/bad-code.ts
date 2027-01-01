import { useEffect } from 'react' // ✗ no-restricted-imports
import { useMemo } from 'react' // ✗ no-restricted-imports
import type { Health } from '../lib/api' // ✗ no-restricted-imports

export type Kept = { readonly health: Health }

export const useKept = (names: readonly string[]) => {
  useEffect(() => {
    document.title = 'x'
  }, [])
  return useMemo(() => names.length, [names])
}
