'use client'

import { zCreateProbeItemBody } from '@{{PROJECT_NAME}}/contracts/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  createProbeItemMutation,
  listProbeItemsQueryKey,
  type ProbeItem,
  type ProbeItemChange,
  type ProbeStatus,
  updateProbeItemMutation,
} from '../../../lib/api'
import { queryOf } from '../../../lib/paging'
import { type Chosen, listOptions } from '../../../lib/probe-list'
import { today } from '../../../lib/time'
import { SaveForm } from '../../form/save-form'
import { useSaveForm } from '../../form/use-save-form'
import { PageLinks } from '../../page-links'
import { ProblemAlert } from '../../problem-alert'
import { QueryView } from '../../query-view'
import { Alert, AlertDescription } from '../../ui/alert'
import { Button } from '../../ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../ui/dialog'
import { Switch } from '../../ui/switch'
import { ProbeChart } from './probe-chart'
import { ProbeItemForm } from './probe-item'

const SHOWN: Readonly<Record<ProbeStatus, string>> = { active: '啟用中', archived: '已封存' }

const EMPTY = {
  name: '',
  status: 'active',
  quantity: undefined as number | undefined,
  points: 1,
  ratio: 1,
  dueDate: '2026-03-31',
  remindAt: null,
  nextStatus: null,
  lines: [{ name: '第一行' }],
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
    <Link href={`/probe/${item.id}`}>{item.name}</Link> <span>數量 {item.quantity}</span>{' '}
    <span>{SHOWN[item.status]}</span>{' '}
    <Button variant="outline" aria-label={`封存「${item.name}」`} onClick={onArchive}>
      封存
    </Button>
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`修改「${item.name}」`}>
          修改
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>修改項目</DialogTitle>
        <ProbeItemForm item={item} />
      </DialogContent>
    </Dialog>
  </li>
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

const NewItem = () => {
  const save = useSaveForm({
    values: EMPTY,
    schema: zCreateProbeItemBody,
    mutation: createProbeItemMutation(),
    request: (body) => ({ body }),
    stale: [listProbeItemsQueryKey()],
    next: () => EMPTY,
  })
  return (
    <SaveForm of={save} button="新增">
      <save.form.AppField name="name">
        {(field) => <field.TextField label="名稱" />}
      </save.form.AppField>
      <save.form.AppField name="quantity">
        {(field) => <field.NumberField label="數量" />}
      </save.form.AppField>
      <save.form.AppField name="status">
        {(field) => <field.RadioField label="狀態" options={SHOWN} />}
      </save.form.AppField>
    </SaveForm>
  )
}

const Filter = ({ status }: { readonly status: ProbeStatus | undefined }) => {
  const router = useRouter()
  return (
    <label>
      顯示{' '}
      <select
        value={status ?? ''}
        onChange={({ target }) => router.push(`/probe${queryOf({ status: target.value })}`)}
      >
        <option value="">全部</option>
        {Object.entries(SHOWN).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

export const ProbeItems = ({ chosen }: { readonly chosen: Chosen }) => {
  const queryClient = useQueryClient()
  const list = useQuery(listOptions(chosen))
  const refresh = () => queryClient.invalidateQueries({ queryKey: listProbeItemsQueryKey() })
  const update = useMutation({ ...updateProbeItemMutation(), onSettled: refresh })
  return (
    <main>
      <h1>探測項目</h1>
      <p>今天是 {today()}</p>
      <Alert>
        <AlertDescription>每天早上九點更新</AlertDescription>
      </Alert>
      <NewItem />
      <Filter status={chosen.status} />
      {update.error !== null && <ProblemAlert error={update.error} />}
      <Notes />
      <Button onClick={() => void refresh()}>重新整理（{list.data?.total ?? 0}）</Button>
      <QueryView query={list}>
        {({ items, total }) => (
          <>
            <ul aria-label="項目">
              {items.map((item) => (
                <ProbeRow
                  key={item.id}
                  item={item}
                  onArchive={() => update.mutate({ path: { id: item.id }, body: archived(item) })}
                />
              ))}
            </ul>
            <PageLinks
              page={chosen.page}
              total={total}
              hrefOf={(page) => `/probe${queryOf({ ...chosen, page })}`}
            />
            <ProbeChart items={items} />
          </>
        )}
      </QueryView>
    </main>
  )
}
