import type { ReactNode } from 'react'
import { ProblemAlert } from '../problem-alert'
import { Button } from '../ui/button'
import { FieldGroup } from '../ui/field'
import type { Saving } from './use-save-form'

// Around the fields of a useSaveForm: the button that sends it, and above it, where the user is
// looking, what went wrong with the whole. Two forms on one page each need a label.
export const SaveForm = ({
  of: { submit, isSaving, error, reload },
  button,
  label,
  children,
}: {
  readonly of: Saving
  readonly button: string
  readonly label?: string
  readonly children: ReactNode
}) => (
  // noValidate: the browser's own messages are not the contract's.
  <form onSubmit={submit} noValidate aria-label={label}>
    <FieldGroup>
      {children}
      {error !== undefined && <ProblemAlert error={error} />}
      {reload !== undefined && (
        <Button variant="outline" onClick={reload}>
          載入最新的內容
        </Button>
      )}
      <Button type="submit" disabled={isSaving}>
        {button}
      </Button>
    </FieldGroup>
  </form>
)
