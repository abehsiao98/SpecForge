'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type SyntheticEvent, useState } from 'react'
import {
  createProbeItemMutation,
  listProbeItemsOptions,
  type ProbeItem,
  type ProbeItemChange,
  type ProbeStatus,
  type ProblemDetails,
  updateProbeItemMutation,
} from '../../../lib/api'
import { Button } from '../../ui/button'
import { Field, FieldLabel } from '../../ui/field'
import { Input } from '../../ui/input'
import { Pagination, PaginationContent, PaginationItem, PaginationLink } from '../../ui/pagination'
import { RadioGroup, RadioGroupItem } from '../../ui/radio-group'
import { Switch } from '../../ui/switch'
import { ProbeChart } from './probe-chart'

const SHOWN: Readonly<Record<ProbeStatus, string>> = { active: '啟用中', archived: '已封存' }

// What the core says of a field, or of the request; a request that never reached it has neither.
const toldBy = (error: Partial<ProblemDetails>): string =>
  Object.values(error.errors ?? {})[0]?.[0] ?? error.detail ?? '操作失敗，請稍後再試'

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
    <Button variant="outline" aria-label={`封存「${item.name}」`} onClick={onArchive}>
      封存
    </Button>
  </li>
)

const StatusField = ({
  status,
  onChange,
}: {
  readonly status: string
  readonly onChange: (status: string) => void
}) => (
  <div>
    <span id="status">狀態</span>
    <RadioGroup aria-labelledby="status" value={status} onValueChange={onChange}>
      {Object.values(SHOWN).map((label) => (
        <FieldLabel key={label} htmlFor={label}>
          <RadioGroupItem id={label} value={label} />
          {label}
        </FieldLabel>
      ))}
    </RadioGroup>
  </div>
)

const Notes = () => {
  const [isOpen, setIsOpen] = useState(true)
  return (
    <section>
      <Switch aria-label="顯示說明" checked={isOpen} onCheckedChange={setIsOpen} />
      {isOpen && (
        <ul aria-label="說明">
          <li>封存的不會刪除</li>
        </ul>
      )}
    </section>
  )
}

const Pages = () => (
  <Pagination>
    <PaginationContent>
      <PaginationItem>
        <PaginationLink href="#1" isActive>
          1
        </PaginationLink>
      </PaginationItem>
    </PaginationContent>
  </Pagination>
)

export const ProbeItems = () => {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [initial, setInitial] = useState(SHOWN.active)
  const [shown, setShown] = useState('全部')
  const [problem, setProblem] = useState<string>()
  const settled = {
    onError: (error: Partial<ProblemDetails>) => setProblem(toldBy(error)),
    onSettled: () => queryClient.invalidateQueries(),
  }
  const status = statusOf(shown)
  const list = useQuery(listProbeItemsOptions({ query: status === undefined ? {} : { status } }))
  const create = useMutation({ ...createProbeItemMutation(), ...settled })
  const update = useMutation({ ...updateProbeItemMutation(), ...settled })
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault()
    setProblem(undefined)
    create.mutate({
      body: {
        name,
        status: statusOf(initial) ?? 'active',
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
        <Field>
          <FieldLabel htmlFor="name">名稱</FieldLabel>
          <Input id="name" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="quantity">數量</FieldLabel>
          <Input
            id="quantity"
            type="number"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </Field>
        <StatusField status={initial} onChange={setInitial} />
        <Button type="submit">新增</Button>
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
      <Notes />
      <Button onClick={() => void queryClient.invalidateQueries()}>
        重新整理（{list.data?.total ?? 0}）
      </Button>
      <ul aria-label="項目">
        {list.data?.items.map((item) => (
          <ProbeRow key={item.id} item={item} onArchive={() => archive(item)} />
        ))}
      </ul>
      <Pages />
      <ProbeChart items={list.data?.items ?? []} />
    </main>
  )
}
