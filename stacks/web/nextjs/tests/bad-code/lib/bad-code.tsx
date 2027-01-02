import { useEffect } from 'react' // ✗ no-restricted-imports

export default function InLib() { // ✗ no-restricted-syntax
  useEffect(() => undefined, [])
  return null
}
