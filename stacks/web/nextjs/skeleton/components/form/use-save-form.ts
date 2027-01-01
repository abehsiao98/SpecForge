'use client'

import type { AnyFormApi } from '@tanstack/react-form'
import {
  type QueryKey,
  type UseMutationOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { type SyntheticEvent, useRef, useState } from 'react'
import type { ZodType } from 'zod'
import { bodyOf, type Sent } from '../../lib/form-body'
import { ApiError, problemOf } from '../../lib/problem'
import { useAppForm } from './fields'

type Save<TValues extends object, TBody, TRequest, TSaved, TError> = {
  // What the fields start with.
  readonly values: TValues
  // The values as the contract has them, where that differs: a time typed in the business's time zone.
  readonly convert?: (values: TValues) => unknown
  // The contract's schema of the body: z<OperationId>Body.
  readonly schema: ZodType<TBody>
  // The contract's xxxMutation(), and what to send it.
  readonly mutation: UseMutationOptions<TSaved, TError, TRequest>
  readonly request: (body: Sent<TBody>) => TRequest
  // The queries that show it: xxxQueryKey() without parameters, for every page and filter at once.
  readonly stale: readonly QueryKey[]
  // What the fields hold once it is saved: empty again, or, of what was changed, the answer with its
  // new version.
  readonly next: (saved: TSaved) => TValues
  // Then: go to its page, close the dialog.
  readonly onSaved?: (saved: TSaved) => void
}

export type Saving = {
  readonly submit: (event: SyntheticEvent<HTMLFormElement>) => void
  readonly isSaving: boolean
  // What went wrong with the whole.
  readonly error: unknown
  // Someone else changed it meanwhile: puts what it is now in the fields.
  readonly reload: (() => void) | undefined
}

// A date or number typed halfway: the browser gives '' for it, which would be saved as left empty.
const halfTyped = (form: HTMLFormElement): Readonly<Record<string, string>> =>
  Object.fromEntries(
    [...form.querySelectorAll('input')]
      .filter(({ validity }) => validity.badInput)
      .map(({ name }) => [name, '請填完整']),
  )

// A form that saves through the core. What the contract refuses is told at each field before anything
// is sent, in the words the core would use, and what the core refuses is told in the same places.
export const useSaveForm = <TValues extends object, TBody, TRequest, TSaved, TError>(
  save: Save<TValues, TBody, TRequest, TSaved, TError>,
) => {
  const queryClient = useQueryClient()
  const [error, setError] = useState<unknown>()
  const form = useAppForm({ defaultValues: save.values })
  // By the names the contract gives, which the form's own types cannot know here.
  const named: AnyFormApi = form
  // What is being sent: a second click may come before the page shows that the first was taken.
  const sent = useRef<TValues>(undefined)
  const element = useRef<HTMLFormElement>(null)

  // Each at its field, and the user taken to the first. What no field on the page shows is given back.
  const tell = (fields: Readonly<Record<string, string>>): string | undefined => {
    named.setErrorMap({ onSubmit: { fields } })
    const shown = [...(element.current?.querySelectorAll<HTMLElement>('[data-field]') ?? [])]
    const wrong = shown.filter(({ dataset }) => fields[dataset['field'] ?? ''] !== undefined)
    wrong[0]?.querySelector<HTMLElement>('input, textarea, button')?.focus()
    const names = new Set(wrong.map(({ dataset }) => dataset['field']))
    return Object.entries(fields).find(([name]) => !names.has(name))?.[1]
  }

  const refresh = () =>
    Promise.all(save.stale.map((shown) => queryClient.invalidateQueries({ queryKey: shown })))

  const { mutate, isPending } = useMutation({
    ...save.mutation,
    onSuccess: async (saved) => {
      const before: Readonly<Record<string, unknown>> = { ...sent.current }
      const typedSince = Object.entries(form.state.values).filter(
        ([name, value]) => value !== before[name],
      )
      // The fields keep it although the page still holds what it read before, until that is fetched again.
      form.reset(save.next(saved), { keepDefaultValues: true })
      for (const [name, value] of typedSince) named.setFieldValue(name, value)
      save.onSaved?.(saved)
      await refresh()
    },
    onError: (refused) => {
      const problem = problemOf(refused)
      const hidden = tell(problem.fields)
      if (problem.kind !== 'invalid') setError(refused)
      else if (hidden !== undefined) {
        setError(new ApiError({ ...problem, message: hidden, fields: {} }, refused))
      }
    },
    onSettled: () => {
      sent.current = undefined
    },
  })

  const submit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault()
    // A form in a dialog opened from another form is inside it for React.
    event.stopPropagation()
    if (sent.current !== undefined) return
    element.current = event.currentTarget
    setError(undefined)
    const { values } = form.state
    const { body, wrong } = bodyOf(save.schema, save.convert?.(values) ?? values)
    const half = halfTyped(event.currentTarget)
    const hidden = tell({ ...wrong, ...half })
    if (hidden !== undefined) {
      setError(new ApiError({ kind: 'invalid', message: hidden, fields: {} }, undefined))
    }
    if (wrong !== undefined || Object.keys(half).length > 0) return
    sent.current = values
    mutate(save.request(body))
  }

  const reload = async (): Promise<void> => {
    await refresh()
    setError(undefined)
    // Untouched again, the fields follow what the page now holds.
    form.reset()
  }
  const isOutdated = problemOf(error).kind === 'conflict' && 'version' in save.values

  const saving: Saving = {
    submit,
    isSaving: isPending,
    error,
    reload: isOutdated ? () => void reload() : undefined,
  }
  return { form, ...saving }
}
