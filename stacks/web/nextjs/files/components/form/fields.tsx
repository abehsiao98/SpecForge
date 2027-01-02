'use client'

import { createFormHook, createFormHookContexts } from '@tanstack/react-form'
import { type ComponentProps, useId } from 'react'
import { Checkbox } from '../ui/checkbox'
import { Field, FieldError, FieldLabel } from '../ui/field'
import { Input } from '../ui/input'
import { RadioGroup, RadioGroupItem } from '../ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Textarea } from '../ui/textarea'

// The fields of every form: each shows its label, its value and the first thing wrong with it.

const { fieldContext, formContext, useFieldContext } = createFormHookContexts()

type Label = { readonly label: string }
type Options = {
  // What each value is called: { active: '啟用中' }.
  readonly options: Readonly<Record<string, string>>
  // What choosing none of them is called, where that is allowed: the field is then ''.
  readonly none?: string
}

// Radix takes no '' as a value.
const NONE = '-none-'
const choicesOf = ({ options, none }: Options): readonly (readonly [string, string])[] => [
  ...(none === undefined ? [] : [[NONE, none] as const]),
  ...Object.entries(options),
]

const useControl = <T,>() => {
  const field = useFieldContext<T>()
  const id = useId()
  const wrong = field.state.meta.errors.find((error) => typeof error === 'string')
  return {
    id,
    name: field.name,
    wrong,
    value: field.state.value,
    change: (value: T) => field.handleChange(() => value),
    told:
      wrong === undefined
        ? {}
        : { 'aria-invalid': true as const, 'aria-describedby': `${id}-wrong` },
  }
}

const Wrong = ({ id, wrong }: { readonly id: string; readonly wrong: string | undefined }) => (
  <FieldError id={`${id}-wrong`}>{wrong}</FieldError>
)

// Also for a date or a time: type="date", type="datetime-local".
const TextField = ({
  label,
  ...props
}: Label & Omit<ComponentProps<typeof Input>, 'id' | 'value' | 'onChange'>) => {
  const { id, name, wrong, value, change, told } = useControl<string>()
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...props}
        {...told}
        id={id}
        name={name}
        value={value}
        onChange={(event) => change(event.target.value)}
      />
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

const LongTextField = ({
  label,
  ...props
}: Label & Omit<ComponentProps<typeof Textarea>, 'id' | 'value' | 'onChange'>) => {
  const { id, name, wrong, value, change, told } = useControl<string>()
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        {...props}
        {...told}
        id={id}
        name={name}
        value={value}
        onChange={(event) => change(event.target.value)}
      />
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

// Empty it is undefined, not 0.
const NumberField = ({
  label,
  ...props
}: Label & Omit<ComponentProps<typeof Input>, 'id' | 'type' | 'value' | 'onChange'>) => {
  const { id, name, wrong, value, change, told } = useControl<number | undefined>()
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...props}
        {...told}
        id={id}
        name={name}
        type="number"
        step="any"
        value={value ?? ''}
        onChange={({ target }) => change(target.value === '' ? undefined : Number(target.value))}
      />
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

const CheckField = ({ label }: Label) => {
  const { id, name, wrong, value, change, told } = useControl<boolean>()
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <FieldLabel htmlFor={id}>
        <Checkbox
          {...told}
          id={id}
          checked={value}
          onCheckedChange={(checked) => change(checked === true)}
        />
        {label}
      </FieldLabel>
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

const RadioField = ({ label, ...choices }: Label & Options) => {
  const { id, name, wrong, value, change, told } = useControl<string>()
  const chosen = value === '' && choices.none !== undefined ? NONE : value
  const choose = (one: string) => change(one === NONE ? '' : one)
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <RadioGroup {...told} aria-labelledby={`${id}-label`} value={chosen} onValueChange={choose}>
        {choicesOf(choices).map(([one, called]) => (
          <FieldLabel key={one} htmlFor={`${id}-${one}`}>
            <RadioGroupItem id={`${id}-${one}`} value={one} />
            {called}
          </FieldLabel>
        ))}
      </RadioGroup>
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

const SelectField = ({ label, ...choices }: Label & Options) => {
  const { id, name, wrong, value, change, told } = useControl<string>()
  const chosen = value === '' && choices.none !== undefined ? NONE : value
  const choose = (one: string) => change(one === NONE ? '' : one)
  return (
    <Field data-field={name} data-invalid={wrong !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={chosen} onValueChange={choose}>
        <SelectTrigger {...told} id={id}>
          <SelectValue placeholder="請選擇" />
        </SelectTrigger>
        <SelectContent>
          {choicesOf(choices).map(([one, called]) => (
            <SelectItem key={one} value={one}>
              {called}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Wrong id={id} wrong={wrong} />
    </Field>
  )
}

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, LongTextField, NumberField, CheckField, RadioField, SelectField },
  formComponents: {},
})
