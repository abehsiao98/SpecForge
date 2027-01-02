'use client'

import { zUpdateProbeItemBody } from '@{{PROJECT_NAME}}/contracts/zod'
import { useQuery } from '@tanstack/react-query'
import {
  getProbeItemOptions,
  getProbeItemQueryKey,
  listProbeItemsQueryKey,
  type ProbeItem,
  updateProbeItemMutation,
} from '../../../lib/api'
import { showTime, toLocalTime, toMoment } from '../../../lib/time'
import { SaveForm } from '../../form/save-form'
import { useSaveForm } from '../../form/use-save-form'
import { QueryView } from '../../query-view'
import { Button } from '../../ui/button'

const SHOWN = { active: '啟用中', archived: '已封存' }

// The whole item but what the core writes itself, as the fields hold it.
const valuesOf = (item: ProbeItem) => {
  const { name, status, quantity, points, ratio, dueDate, lines, version } = item
  return {
    ...{ name, status, points, ratio, dueDate, version },
    // A key for each line on the page, which the contract's schema leaves out. The same every time: a
    // random one would look like new data, and the form would start over.
    lines: lines.map((line, i) => ({ ...line, key: String(i) })),
    nextStatus: item.nextStatus ?? '',
    quantity: quantity as number | undefined,
    note: item.note ?? '',
    remindAt: item.remindAt === null ? '' : toLocalTime(item.remindAt),
  }
}

export const ProbeItemForm = ({ item }: { readonly item: ProbeItem }) => {
  const { id } = item
  const save = useSaveForm({
    values: valuesOf(item),
    convert: (values) => ({ ...values, remindAt: toMoment(values.remindAt, item.remindAt) }),
    schema: zUpdateProbeItemBody,
    mutation: updateProbeItemMutation(),
    request: (body) => ({ path: { id }, body }),
    stale: [getProbeItemQueryKey({ path: { id } }), listProbeItemsQueryKey()],
    next: valuesOf,
  })
  return (
    <SaveForm of={save} button="儲存">
      <save.form.AppField name="name">
        {(field) => <field.TextField label="名稱" />}
      </save.form.AppField>
      <save.form.AppField name="quantity">
        {(field) => <field.NumberField label="數量" />}
      </save.form.AppField>
      <save.form.AppField name="remindAt">
        {(field) => <field.TextField label="提醒時間" type="datetime-local" />}
      </save.form.AppField>
      <save.form.AppField name="note">
        {(field) => <field.LongTextField label="備註" />}
      </save.form.AppField>
      <save.form.AppField name="nextStatus">
        {(field) => <field.SelectField label="下一個狀態" options={SHOWN} none="不指定" />}
      </save.form.AppField>
      <save.form.AppField name="lines" mode="array">
        {(lines) => (
          <>
            {lines.state.value.map(({ key }, i) => (
              <div key={key}>
                <save.form.AppField name={`lines[${i}].name`}>
                  {(field) => <field.TextField label={`第 ${i + 1} 行`} />}
                </save.form.AppField>
                <Button variant="outline" onClick={() => lines.removeValue(i)}>
                  刪除第 {i + 1} 行
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() => lines.pushValue({ key: crypto.randomUUID(), name: '' })}
            >
              加一行
            </Button>
          </>
        )}
      </save.form.AppField>
    </SaveForm>
  )
}

export const ProbeItemPage = ({ id }: { readonly id: string }) => {
  const item = useQuery(getProbeItemOptions({ path: { id } }))
  return (
    <main>
      <QueryView query={item}>
        {(found) => (
          <>
            <h1>{found.name}</h1>
            <p>更新時間 {showTime(found.updatedAt)}</p>
            <p>第 {found.version} 版</p>
            <ProbeItemForm key={found.id} item={found} />
          </>
        )}
      </QueryView>
    </main>
  )
}
