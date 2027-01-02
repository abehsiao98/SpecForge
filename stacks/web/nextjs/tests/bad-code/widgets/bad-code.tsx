'use client' // ✗ no-restricted-syntax

import { useEffect } from 'react' // ✗ no-restricted-imports

export const OutsideTheFolders = () => {
  useEffect(() => undefined, [])
  return null
}
