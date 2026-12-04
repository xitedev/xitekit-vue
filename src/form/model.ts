import type { Translator } from '../i18n/translator'
import type { Field, Form, FormPreset, FormSaveRequestBody, NormalizedErrors } from './types'
import { isValidationError, normalizeErrors } from '../spec'

/** Name of the confirmation value of a field with `confirmation: true` (§8.6). */
export function confirmationName(name: string): string {
  return `${name}_confirmation`
}

export function hasConfirmation(field: Field): boolean {
  return field.type === 'text' && 'confirmation' in field && field.confirmation === true
}

/** A field the client renders: everything except `visible: false` (displayIf). */
export function isRendered(field: Field): boolean {
  return field.visible !== false
}

/** A field whose value the client sends: rendered, not readonly, not masked. */
export function isSubmitted(field: Field): boolean {
  return isRendered(field) && field.readonly !== true && field.masked !== true
}

/**
 * Initial client values: a deep copy of `values`, plus empty confirmation
 * values. Values are JSON by contract; copying through JSON also works on
 * reactive page props, which `structuredClone` rejects.
 */
export function initialValues(form: Form): Record<string, unknown> {
  const values = JSON.parse(JSON.stringify(form.values ?? {})) as Record<string, unknown>
  for (const field of form.fields) {
    if (hasConfirmation(field) && !(confirmationName(field.name) in values)) {
      values[confirmationName(field.name)] = ''
    }
  }
  return values
}

/**
 * Names of values that must not outlive a successful save: password inputs
 * (current, new and their confirmation values).
 */
export function sensitiveNames(form: Form): string[] {
  const names: string[] = []
  for (const field of form.fields) {
    if (field.type !== 'text' || field.inputType !== 'password') {
      continue
    }
    names.push(field.name)
    if (hasConfirmation(field)) {
      names.push(confirmationName(field.name))
    }
  }
  return names
}

/**
 * Save request (`form.schema.json#/$defs/saveRequest`): `{values, updatedAt?, locked?}`.
 * Only submitted fields (and their confirmation values) are included; the
 * server ignores everything else anyway (§6a.6). Values are never trimmed here.
 */
export function saveRequest(form: Form, values: Readonly<Record<string, unknown>>): FormSaveRequestBody {
  const out: Record<string, unknown> = {}
  for (const field of form.fields) {
    if (!isSubmitted(field)) {
      continue
    }
    if (field.name in values) {
      out[field.name] = values[field.name]
    }
    if (hasConfirmation(field)) {
      out[confirmationName(field.name)] = values[confirmationName(field.name)] ?? ''
    }
  }
  const body: FormSaveRequestBody = { values: out }
  if (form.model?.updatedAt) {
    body.updatedAt = form.model.updatedAt
  }
  if (form.locked) {
    body.locked = form.locked
  }
  return body
}

/**
 * Where and how a form is saved (§5): create is `POST {endpoint}`, update is
 * `PUT {endpoint}/{key}`; `submit.method` overrides the method.
 */
export function saveTarget(form: Form): { method: 'post' | 'put'; url: string } {
  const model = form.model
  const url = model ? `${form.endpoint}/${encodeURIComponent(String(model.key))}` : form.endpoint
  return { method: form.submit?.method ?? (model ? 'put' : 'post'), url }
}

/** What a save answered, reduced to what the UI does next. */
export type SaveOutcome =
  | { type: 'invalid'; errors: NormalizedErrors; message?: string }
  | { type: 'conflict'; message?: string }
  | { type: 'redirect'; href: string; message?: string }
  | { type: 'saved'; message?: string }
  | { type: 'failed'; status: number; message?: string }

function messageOf(data: unknown): string | undefined {
  const message = (data as { message?: unknown } | null)?.message
  return typeof message === 'string' && message.length > 0 ? message : undefined
}

/**
 * Interprets a non-Inertia response of a save:
 * - 422 `validation-error` -> field errors,
 * - 409 `conflictResponse`,
 * - 2xx auth `response` or `saveResponse` with `redirect`,
 * - 2xx `saveResponse` without redirect,
 * - anything else -> failed.
 */
export function interpretSaveResponse(status: number, data: unknown): SaveOutcome {
  const message = messageOf(data)
  const withMessage = <T extends SaveOutcome>(outcome: T): T => (message ? { ...outcome, message } : outcome)
  if (status === 422 && isValidationError(data)) {
    return withMessage({ type: 'invalid', errors: normalizeErrors(data) })
  }
  if (status === 409 && (data as { conflict?: unknown } | null)?.conflict === true) {
    return withMessage({ type: 'conflict' })
  }
  if (status >= 200 && status < 300 && typeof data === 'object' && data !== null) {
    const redirect = (data as { redirect?: unknown }).redirect
    if (typeof redirect === 'string' && redirect.length > 0) {
      return withMessage({ type: 'redirect', href: redirect })
    }
    return withMessage({ type: 'saved' })
  }
  if (status >= 200 && status < 300) {
    return { type: 'saved' }
  }
  return withMessage({ type: 'failed', status })
}

const PRESET_TITLES: Record<FormPreset, string> = {
  'auth.login': 'auth.login.title',
  'auth.register': 'auth.register.title',
  'auth.forgot': 'auth.forgot.title',
  'auth.reset': 'auth.reset.title',
  'auth.verify': 'auth.verify.title',
  'auth.twofactor': 'auth.twofactor.title',
  'profile.edit': 'auth.profile.title',
  'profile.password': 'auth.profile.password',
}

/** Form title: `title`, else the preset title from the dictionaries. */
export function formTitle(form: Form, t: Translator): string | undefined {
  if (form.title) {
    return form.title
  }
  return form.preset ? t.t(PRESET_TITLES[form.preset]) : undefined
}

/** Submit label: `submit.label`, else a preset or generic dictionary label. */
export function submitLabel(form: Form, t: Translator): string {
  if (form.submit?.label) {
    return form.submit.label
  }
  if (form.preset === 'auth.login') {
    return t.t('auth.login.submit')
  }
  if (form.preset?.startsWith('auth.')) {
    return t.t('ui.action.submit')
  }
  return t.t('ui.action.save')
}

function humanize(name: string): string {
  const words = name.replace(/[_.-]+/g, ' ').trim()
  return words.length > 0 ? words.charAt(0).toUpperCase() + words.slice(1) : name
}

/**
 * Field label: `label`; for fields without one, `auth.field.<name>` when the
 * dictionary has it, `ui.password.current` for a current-password field, else
 * the humanized field name.
 */
export function fieldLabel(field: Field, t: Translator): string {
  if (field.label) {
    return field.label
  }
  if (t.has(`auth.field.${field.name}`)) {
    return t.t(`auth.field.${field.name}`)
  }
  if (field.type === 'text' && 'currentPassword' in field && field.currentPassword) {
    return t.t('ui.password.current')
  }
  return humanize(field.name)
}
