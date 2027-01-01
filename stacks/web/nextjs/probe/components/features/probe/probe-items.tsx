'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type SyntheticEvent, useState } from 'react'
import {
  createProbeItemMutation,
  listProbeItemsOptions,
  type ProbeItem,
  type ProbeItemChange,
  type ProbeStatus,
  updateProbeItemMutation,
} from '../../../lib/api'

const SHOWN: Readonly<Record<ProbeStatus, string>> = { active: '啟用中', archived: '已封存' }
const MOST = 1000

const statusOf = (label: string): ProbeStatus | undefined => {
  if (label === SHOWN.active) return 'active'
  return label === SHOWN.archived ? 'archived' : undefined
}

// The whole item is sent, without what the core writes itself.
const archived = (item: ProbeItem): ProbeItemChange => {
  const { name, note, quantity, points, ratio, dueDate, remindAt, nextStatus, lines, version } =
    item
  const kept = { name, quantity, points, ratio, dueDate, remindAt, nextStatus, lines, version }
  return { ...kept, ...(note === undefined ? {} : { note }), status: 'archived' }
}

const ProbeRow = ({
  item,
  onArchive,
}: {
  readonly item: ProbeItem
  readonly onArchive: () => void
}) => (
  <li>
    <span>{item.name}</span> <span>數量 {item.quantity}</span> <span>{SHOWN[item.status]}</span>{' '}
    <button type="button" aria-label={`封存「${item.name}」`} onClick={onArchive}>
      封存
    </button>
  </li>
)

export const ProbeItems = () => {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [shown, setShown] = useState('全部')
  const [problem, setProblem] = useState<string>()
  const settled = {
    onError: () => setProblem('操作失敗，請稍後再試'),
    onSettled: () => queryClient.invalidateQueries(),
  }
  const status = statusOf(shown)
  const list = useQuery(listProbeItemsOptions({ query: status === undefined ? {} : { status } }))
  const create = useMutation({ ...createProbeItemMutation(), ...settled })
  const update = useMutation({ ...updateProbeItemMutation(), ...settled })
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault()
    const isTooMany = Number(quantity) > MOST
    setProblem(isTooMany ? `數量最多 ${MOST}` : undefined)
    if (isTooMany) return
    create.mutate({
      body: {
        name,
        status: 'active',
        quantity: Number(quantity),
        points: 1,
        ratio: 1,
        dueDate: '2026-03-31',
        remindAt: null,
        nextStatus: null,
        lines: [{ name: '第一行' }],
      },
    })
  }
  const archive = (item: ProbeItem): void =>
    update.mutate({ path: { id: item.id }, body: archived(item) })
  const message = problem ?? (list.isError ? '讀不到清單，請稍後再試' : undefined)
  return (
    <main>
      <h1>探測項目</h1>
      <form onSubmit={submit} noValidate>
        <label>
          名稱 <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          數量{' '}
          <input
            type="number"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <button type="submit">新增</button>
      </form>
      <label>
        顯示{' '}
        <select value={shown} onChange={(event) => setShown(event.target.value)}>
          {['全部', SHOWN.active, SHOWN.archived].map((label) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      </label>
      {message !== undefined && <p role="alert">{message}</p>}
      <ul>
        {list.data?.items.map((item) => (
          <ProbeRow key={item.id} item={item} onArchive={() => archive(item)} />
        ))}
      </ul>
    </main>
  )
}
