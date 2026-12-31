'use client'

import { getHealth as direct } from '@{{PROJECT_NAME}}/contracts' // ✗ @typescript-eslint/no-restricted-imports
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { request } from 'node:http' // ✗ @typescript-eslint/no-restricted-imports
import { Client } from 'pg' // ✗ @typescript-eslint/no-restricted-imports
import { useEffect, useMemo, useState } from 'react' // ✗ no-restricted-imports
import { getHealth, getHealthOptions } from '../../lib/api'

type Item = { readonly id: string; readonly price: number }
type Props = { readonly items: readonly Item[]; readonly query: string }

export const FetchInEffect = () => {
  const [status, setStatus] = useState('')
  useEffect(() => {
    void getHealth().then(({ data }) => setStatus(data?.status ?? '')) // ✗ no-restricted-syntax
  }, [])
  return <p>{status}</p>
}

export const DerivedInEffect = ({ items }: Props) => {
  const [total, setTotal] = useState(0)
  useEffect(() => {
    setTotal(items.length) // ✗ react-hooks/set-state-in-effect
  }, [items])
  return <p>{total}</p>
}

export const MissingDependency = ({ query }: Props) => {
  useEffect(() => {
    document.title = query
  }, []) // ✗ react-hooks/exhaustive-deps
  return null
}

export const ConditionalHook = ({ query }: Props) => {
  if (query === '') return null
  const [open] = useState(false) // ✗ react-hooks/rules-of-hooks
  return <p>{String(open)}</p>
}

export const HandWrittenKey = () => {
  const { data } = useQuery({
    queryKey: ['health'], // ✗ no-restricted-syntax
    queryFn: () => getHealth(),
  })
  return <p>{data?.data?.status}</p>
}

export const ConstKey = () => {
  const { data } = useQuery({
    queryKey: ['health'] as const, // ✗ no-restricted-syntax
    queryFn: () => getHealth(),
  })
  return <p>{data?.data?.status}</p>
}

export const IndexKey = ({ items }: Props) => (
  <ul>
    {items.map((item, index) => (
      <li key={index}>{item.price}</li> // ✗ lint/suspicious/noArrayIndexKey
    ))}
  </ul>
)

export const Nested = ({ items }: Props) => {
  const Row = ({ item }: { readonly item: Item }) => <li>{item.price}</li> // ✗ lint/correctness/noComponentHookFactories
  const count = useMemo(() => items.length, [items])
  return (
    <ul>
      {items.map((item) => (
        <Row key={item.id} item={item} />
      ))}
      {count}
    </ul>
  )
}

export const Html = ({ query }: Props) => (
  <div dangerouslySetInnerHTML={{ __html: query }} /> // ✗ lint/security/noDangerouslySetInnerHtml
)
export const Impure = () => <p>{Math.random()}</p> // ✗ react-hooks/purity
export const Picture = () => <img src="/a.png" alt="a" /> // ✗ lint/performance/noImgElement
export const Clickable = () => <div onClick={() => undefined}>x</div> // ✗ lint/a11y/noStaticElementInteractions
export const setsHtml = (box: HTMLElement, html: string): void => {
  box.innerHTML = html // ✗ no-restricted-syntax
}
export const keepsToken = (token: string) => localStorage.setItem('token', token) // ✗ no-restricted-globals
export const keepsOnWindow = (token: string) => window.localStorage.setItem('token', token) // ✗ no-restricted-properties
export const asks = () => confirm('x') // ✗ no-restricted-globals
export const browserTime = (at: string) => new Date(at).toLocaleString() // ✗ no-restricted-syntax
export const browserDate = (at: Date) => at.toLocaleDateString('zh-TW') // ✗ no-restricted-syntax
export const setsCookie = (): void => {
  document.cookie = 'a=b' // ✗ no-restricted-syntax
}
export const goes = (url: string): void => {
  window.location.href = url // ✗ no-restricted-syntax
}
export const Frame = ({ html }: { readonly html: string }) => <iframe title="x" srcDoc={html} /> // ✗ no-restricted-syntax
export const NoLabel = () => <input type="text" /> // ✗ no-restricted-syntax
export const ticks = (run: () => void) => setInterval(run, 1000) // ✗ no-restricted-globals
export const hidesError = async (save: () => Promise<void>): Promise<void> => {
  try {
    await save()
  } catch { // ✗ no-restricted-syntax
    // Nobody is told.
  }
}
export const connects = () => new Client()
export const utcDay = (at: Date) => at.toISOString().slice(0, 10) // ✗ no-restricted-syntax
export const utcMonth = (at: Date) => at.getUTCMonth() // ✗ no-restricted-syntax
export const useSendsAway = (next: string, id: string) => {
  const router = useRouter()
  return {
    away: () => router.push(next), // ✗ no-restricted-syntax
    order: () => router.push(`/orders/${id}`), // ✓
    home: () => router.replace('/'), // ✓
  }
}
export const Zero = ({ items }: Props) => <div>{items.length && <p>x</p>}</div> // ✗ no-restricted-syntax
const Some = ({ items }: Props) => <div>{items.length > 0 && <p>x</p>}</div> // ✓
export const Right = ({ items }: Props) => (
  <>
    <Some items={items} query="" />
    <Wide width={items.length} />
  </>
)
export const Red = () => <p style={{ color: 'red' }}>x</p> // ✗ no-restricted-syntax
const Wide = ({ width }: { readonly width: number }) => <p style={{ width }}>x</p> // ✓
export const useShadows = (total: number, items: readonly Item[]) =>
  items.map((total) => total.price).length + total // ✗ lint/suspicious/noShadow
export const skipsTheClient = () => direct()
export const ownRequest = (url: string) => request(url)
export const calls = () => fetch('/x') // ✗ no-restricted-globals
export const callsOldWay = () => new XMLHttpRequest() // ✗ no-restricted-globals
export const callsOnWindow = () => window.fetch('/x') // ✗ no-restricted-properties
export const beacons = () => navigator.sendBeacon('/x') // ✗ no-restricted-properties
export const asksOnWindow = () => window.confirm('x') // ✗ no-restricted-properties
export const readsSetting = () => process.env['NEXT_PUBLIC_X'] // ✗ no-restricted-properties
export const CopiesAnswer = () => {
  const { data } = useQuery(getHealthOptions())
  const [status, setStatus] = useState(data?.status ?? '') // ✗ no-restricted-syntax
  const [open, setOpen] = useState(false) // ✓
  return <button type="button" onClick={() => { setStatus('x'); setOpen(!open) }}>{status}</button>
}
