import type { JsonAnswer } from '../http'
import { computedTarget, isSafeKey } from '../security/href'
import { isValidationError, normalizeErrors, type Field, type Form, type NormalizedErrors } from '../spec'
import { confirmationName, hasConfirmation, isSubmitted, sensitiveNames } from './model'
import { resolveRequest } from './resolve'

/**
 * Live validation (`form.schema.json#/$defs/validateRequest`): opt-in
 * (`createXitekit({ liveValidation: true })`), because a server without
 * `POST {endpoint}/validate` would answer every change with a 404. The
 * form posts `{values, field}` to exactly `endpoint + "/validate"` (D25)
 * and gets `{errors}` (200, `{}` when valid) or a 422 validation error;
 * a 403 or 404 (the record is gone or forbidden, D70) stops it for the form.
 */

/** `endpoint + "/validate"`, a `localHref`, or `undefined` (nothing is sent). */
export function validateTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'validate')
}

/**
 * Fields checked live: sent by the form, not a password, and without a
 * confirmation input (the confirmation is left out of the body, so a
 * `confirmed` rule would always fail). Preset forms (auth, profile) are
 * never checked live: their values (an email, a reset token, a 2FA code)
 * must not go out on every keystroke.
 */
export function validatesLive(form: Form, field: Field | undefined): boolean {
  if (form.preset !== undefined || field === undefined || !isSubmitted(field) || hasConfirmation(field)) {
    return false
  }
  // An edit form whose key cannot be sent would be validated as a create (D70): not at all instead.
  if (form.model !== undefined && form.model !== null && !isSafeKey(form.model.key)) {
    return false
  }
  const secret = new Set(sensitiveNames(form))
  for (const item of form.fields) {
    if (hasConfirmation(item)) {
      secret.add(confirmationName(item.name))
    }
  }
  return !secret.has(field.name)
}

/**
 * The request body: the values the form would save, without secrets (as for
 * resolve), and the record's `key` on an edit form (D70) with the JSON type
 * it came with, so record-aware rules answer as its save would.
 */
export function validateRequest(form: Form, values: Readonly<Record<string, unknown>>, field: string): { values: Record<string, unknown>; field: string; key?: string | number } {
  const body: { values: Record<string, unknown>; field: string; key?: string | number } = { values: resolveRequest(form, values, field).values, field }
  const key = form.model?.key
  if (isSafeKey(key)) {
    body.key = key
  }
  return body
}

/** Whether an error key belongs to the field: `name` or `name.<rest>`. */
export function isFieldKey(key: string, name: string): boolean {
  return key === name || key.startsWith(`${name}.`)
}

/**
 * The field's errors from a validate answer (`{}` when valid), only keys of
 * that field; `undefined` for any other answer (it changes nothing).
 */
export function readValidateAnswer(answer: JsonAnswer, name: string): NormalizedErrors | undefined {
  if (!answer.json) {
    return undefined
  }
  const body = answer.body
  let bag: NormalizedErrors
  if (answer.status === 200 && typeof body === 'object' && body !== null && !Array.isArray(body) && Object.keys(body).length === 1 && 'errors' in body) {
    const errors = (body as { errors: unknown }).errors
    if (Array.isArray(errors) && errors.length === 0) {
      // An empty bag serialized as a list (PHP): valid.
      return {}
    }
    if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) {
      return undefined
    }
    bag = normalizeErrors(errors)
  } else if (answer.status === 422 && isValidationError(body)) {
    bag = normalizeErrors(body)
  } else {
    return undefined
  }
  return Object.fromEntries(Object.entries(bag).filter(([key]) => isFieldKey(key, name)))
}
