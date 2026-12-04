import type { FormSaveRequest } from '../../vendor/xitekit-spec/types/index'
import type { Field, Form } from '../spec'

export type { Field, Form, FormPreset, FormSaveResponse, NormalizedErrors } from '../spec'

/** `FormSaveRequest` with `values` typed as a record (the spec types it as `{}`). */
export type FormSaveRequestBody = Omit<FormSaveRequest, 'values'> & { values: Record<string, unknown> }

/**
 * Props of a field component registered with `defineRegistry({ fields })`.
 * A field component renders its own `FieldShell` (label, help, error) and
 * emits `update` for every value it changes (its own and, for confirmation
 * inputs, `<name>_confirmation`).
 */
export interface FieldComponentProps<F extends Field = Field> {
  field: F
  /** All current form values. Read-only; change them through `update`. */
  values: Readonly<Record<string, unknown>>
  /** Resolved label (spec label, dictionary label or humanized name). */
  label: string
  /** Server errors by dotted key (`name`, `name.uk`, `items.0.name`). */
  errors: Readonly<Record<string, readonly string[]>>
  /** The form schema the field belongs to. */
  form: Form
}

export interface FieldComponentEmits {
  update: [name: string, value: unknown]
}
