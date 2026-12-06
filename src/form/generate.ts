import type { InjectionKey, Ref } from 'vue'
import { isSafeKey, safeEndpoint, safeLocalHref } from '../security/href'
import { isMasked } from '../security/masked'
import { isAuthPreset, type Field, type Form } from '../spec'
import { confirmationName, hasConfirmation, isPasswordField, isRendered, saveRequest } from './model'

/**
 * Server value generators (D81): a `text` field with `generator` gets a
 * button that asks `POST {endpoint}/generate/{name}` for a value and puts it
 * into the input without saving.
 */

/** Provided by a form to its text fields. */
export interface FormGenerate {
  /** Names of fields whose generate call is on its way. */
  busy: Ref<ReadonlySet<string>>
  /** Epoch ms before which the generate button of a field stays disabled (429). */
  waitUntil: Ref<Readonly<Record<string, number>>>
  /** Bumped per field each time a generated value is put into it. */
  applied: Ref<Readonly<Record<string, number>>>
  generate: (name: string) => void
}

export const FORM_GENERATE: InjectionKey<FormGenerate> = Symbol('xitekit.formGenerate')

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** D81 item 1: a visible, editable `text` field (not a number input) with `generator` in a form with an `endpoint`, not an `auth.*` preset. */
export function canGenerate(form: Form, field: Field | undefined): field is Field {
  if (field === undefined || field.type !== 'text' || typeof (field as { generator?: unknown }).generator !== 'string') {
    return false
  }
  const spec = field as Field & { inputType?: unknown }
  return (
    isRendered(field) &&
    field.readonly !== true &&
    field.disabled !== true &&
    !isMasked(field.masked) &&
    spec.inputType !== 'hidden' &&
    // A number input has steppers in place of a trailing slot.
    spec.inputType !== 'number' &&
    !isAuthPreset(form.preset) &&
    safeEndpoint(form.endpoint) !== undefined
  )
}

/** Exactly `endpoint + "/generate/" + encodeURIComponent(name)` (D25), a `localHref`; `undefined` otherwise. */
export function generateTarget(endpoint: unknown, name: string): string | undefined {
  const base = safeEndpoint(endpoint)
  if (base === undefined || !NAME.test(name)) {
    return undefined
  }
  return safeLocalHref(`${base}/generate/${encodeURIComponent(name)}`)
}

/**
 * `generateRequest` `{values, key?}`: the values a save would send, without
 * every password input and its `_confirmation`, masked, `sensitive` and hidden
 * inputs, and values held by a D66 `locked` state (read-only or disabled
 * fields of a form that carries `locked`).
 */
export function generateRequest(form: Form, values: Readonly<Record<string, unknown>>): { values: Record<string, unknown>; key?: string | number } {
  const out = { ...saveRequest(form, values).values } as Record<string, unknown>
  for (const field of form.fields) {
    const spec = field as Field & { sensitive?: unknown; inputType?: unknown }
    const locked = form.locked !== undefined && (field.readonly === true || field.disabled === true)
    if (isPasswordField(field) || isMasked(field.masked) || spec.sensitive === true || spec.inputType === 'hidden' || locked) {
      delete out[field.name]
    }
    if (isPasswordField(field) || hasConfirmation(field)) {
      delete out[confirmationName(field.name)]
    }
  }
  const body: { values: Record<string, unknown>; key?: string | number } = { values: out }
  const key = form.model?.key
  if (isSafeKey(key)) {
    body.key = key
  }
  return body
}

/** `generateResponse` `{value}` (closed): a string, at most the field's `maxLength` code points; `undefined` otherwise. */
export function readGenerated(body: unknown, field: Field): string | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body) || Object.keys(body).length !== 1) {
    return undefined
  }
  const value = (body as { value?: unknown }).value
  if (typeof value !== 'string') {
    return undefined
  }
  const max = (field as { maxLength?: unknown }).maxLength
  return typeof max === 'number' && [...value].length > max ? undefined : value
}
