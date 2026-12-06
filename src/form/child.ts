import { inject, type InjectionKey } from 'vue'
import type { Field, Form } from '../spec'
import { isMasked } from '../security/masked'
import type { FillValue, FormRef } from './modal'

/**
 * Where a form sits in a stack of child forms (D73): `depth` 0 for a root
 * form (a page form, a table's modal), the parent's depth plus 1 for a form
 * opened from an `async_select` `create` / `edit`; `parent` is the handle of
 * the ref that opened it, sent as `X-Xitekit-Parent` on every call the form
 * makes (load, options, resolve, validate, upload, save).
 */
export interface FormChildContext {
  readonly depth: number
  readonly parent?: string
}

export const FORM_CHILD: InjectionKey<FormChildContext> = Symbol('xitekit.formChild')

/** The deepest child level: a form at this depth opens no child form (D73 item 2). */
export const MAX_CHILD_DEPTH = 3

const ROOT: FormChildContext = { depth: 0 }

export function useFormChild(): FormChildContext {
  return inject(FORM_CHILD, ROOT)
}

const KEY_LIKE = new Set(['select', 'async_select', 'radio', 'checkbox', 'boolean', 'datetime', 'time'])

/**
 * A field whose value may travel as `fill` (D73 item 3): key-like, not
 * masked, not `sensitive`, not hidden by `displayIf`, and not a locked value
 * (D66: a read-only or disabled field of a form that carries `locked`).
 */
function fillSource(field: Field, form: Form): boolean {
  const spec = field as Field & { sensitive?: unknown; inputType?: unknown }
  const keyLike = KEY_LIKE.has(field.type) || (field.type === 'text' && spec.inputType === 'number')
  if (!keyLike || isMasked(field.masked) || spec.sensitive === true || field.visible === false) {
    return false
  }
  return form.locked === undefined || (field.readonly !== true && field.disabled !== true)
}

function scalar(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))
}

/** The D58-encodable form of a value: a scalar, `null` or a list of scalars; `undefined` for anything else (not sent). */
function fillValue(value: unknown): FillValue | undefined {
  if (value === null || scalar(value)) {
    return value
  }
  return Array.isArray(value) && value.every(scalar) ? [...value] : undefined
}

/**
 * The `fillFrom` values of a child ref (D73 item 3), from the opening form's
 * current values. A source that is not a field of the form, not key-like,
 * hidden, masked, sensitive or locked sends nothing, and so does a value
 * that is an object.
 */
export function childFill(ref: FormRef, form: Form, values: Readonly<Record<string, unknown>>): Record<string, FillValue> {
  const fill: Record<string, FillValue> = {}
  for (const [child, source] of Object.entries(ref.fillFrom ?? {})) {
    const field = form.fields.find((candidate) => candidate.name === source)
    if (field === undefined || !fillSource(field, form)) {
      continue
    }
    const value = fillValue(values[source])
    if (value !== undefined) {
      fill[child] = value
    }
  }
  return fill
}
