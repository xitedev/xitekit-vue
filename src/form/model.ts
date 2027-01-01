import { isBrowserForm } from './browser'
import { consentView } from './consent'
import { keyValueValue } from './keyValue'
import { fileItems, fileValue, initialFileValue, isFileField } from './upload'
import { isStringListField, stringList } from './stringList'
import { initialNestedValue, isNestedField, nestedFormProblem } from './nested'
import type { Translator } from '../i18n/translator'
import type { Field, Form, FormPreset, FormSaveRequestBody, FormSaveResponse, NormalizedErrors } from './types'
import { computedTarget, safeEndpoint, SPEC_LOCAL_HREF_PATTERN } from '../security/href'
import { isMasked } from '../security/masked'
import { isValidationError, normalizeErrors } from '../spec'

/** Name of the confirmation value of a field with `confirmation: true` (§8.6). */
export function confirmationName(name: string): string {
  return `${name}_confirmation`
}

export function hasConfirmation(field: Field): boolean {
  return field.type === 'text' && 'confirmation' in field && field.confirmation === true
}

/**
 * A password input: `inputType: password`, or `currentPassword: true` (a
 * current-password check is a password whatever `inputType` says, so it is
 * never shown in clear text, prefilled or kept after a save).
 */
export function isPasswordField(field: Field): boolean {
  if (field.type !== 'text') {
    return false
  }
  return field.inputType === 'password' || ('currentPassword' in field && field.currentPassword === true)
}

/**
 * Every entry of `fields` is an object with a string `type` and a non-empty
 * string `name`. A form without that is not rendered (the form logic keys
 * everything by name and would throw on `null`).
 */
export function hasWellFormedFields(form: { fields?: unknown }): boolean {
  return (
    Array.isArray(form.fields) &&
    form.fields.every(
      (field: unknown) =>
        typeof field === 'object' &&
        field !== null &&
        !Array.isArray(field) &&
        typeof (field as { type?: unknown }).type === 'string' &&
        typeof (field as { name?: unknown }).name === 'string' &&
        (field as { name: string }).name !== '',
    )
  )
}

const INPUT_TYPES: ReadonlySet<unknown> = new Set(['text', 'email', 'url', 'tel', 'number', 'password', 'hidden', 'search'])
const DATETIME_MODES: ReadonlySet<unknown> = new Set(['single', 'range'])
const SUBMIT_METHODS: ReadonlySet<unknown> = new Set(['post', 'put'])

/**
 * Why a form must fail closed under D115 item 2, or `undefined`: a field of
 * a type the renderer has no component for, or an unknown value of an enum
 * that decides what a field shows or how the form submits (`inputType`, a
 * datetime `mode`, `submit.method`). Such a form shows an invalid-payload
 * error, no input and nothing that can submit. Expects well-formed fields.
 */
function unknownFormDiscriminator(form: { fields: readonly unknown[]; submit?: unknown }, knownType: (type: string) => boolean): string | undefined {
  for (const raw of form.fields) {
    const field = raw as { type: string; inputType?: unknown; mode?: unknown; fields?: unknown }
    // D121: the children of a group or repeater follow the same rules.
    if ((field.type === 'group' || field.type === 'repeater') && Array.isArray(field.fields)) {
      const inner = unknownFormDiscriminator({ fields: field.fields.filter((child) => typeof child === 'object' && child !== null && typeof (child as { type?: unknown }).type === 'string') }, knownType)
      if (inner !== undefined) {
        return inner
      }
    }
    if (!knownType(field.type)) {
      return 'unknown-field-type'
    }
    if (field.type === 'text' && field.inputType !== undefined && !INPUT_TYPES.has(field.inputType)) {
      return 'unknown-input-type'
    }
    if (field.type === 'datetime' && field.mode !== undefined && !DATETIME_MODES.has(field.mode)) {
      return 'unknown-field-mode'
    }
  }
  const submit = form.submit as { method?: unknown } | undefined
  if (typeof submit === 'object' && submit !== null && submit.method !== undefined && !SUBMIT_METHODS.has(submit.method)) {
    return 'unknown-submit-method'
  }
  return undefined
}

/**
 * Why a form must fail closed: an unknown discriminator (D115 item 2) or a
 * group, repeater or wizard step that breaks D121–D123. `undefined` when the
 * form can be shown.
 */
export function formProblem(form: Form, knownType: (type: string) => boolean): string | undefined {
  // D241, D242, D254: these presets are pages only; another mode would fall back to a generic submit.
  if ((form.preset === 'auth.consent' || form.preset === 'profile.mcp' || form.preset === 'profile.sessions') && form.mode !== 'page') {
    return 'preset-mode'
  }
  // D256: nothing but the code and its checkbox, sent to the spec's own endpoint.
  if (form.preset === 'auth.browser' && !isBrowserForm(form)) {
    return 'preset-shape'
  }
  return unknownFormDiscriminator(form, knownType) ?? nestedFormProblem(form)
}

/**
 * Input names of a form that are not unique (D28), in field order, each
 * once. The input names are every field `name` (rendered or not) plus
 * `<name>_confirmation` for a `text` field with `confirmation: true`. Values,
 * errors and the password rule are keyed by name, so a form with a repeated
 * name cannot be shown safely: two inputs would share one value (a clear
 * text field named `password_confirmation` would show the confirmation of
 * the password field) and one error.
 */
export function duplicateInputNames(form: Pick<Form, 'fields'>): string[] {
  const seen = new Set<string>()
  const duplicates: string[] = []
  for (const field of form.fields) {
    const names = hasConfirmation(field) ? [field.name, confirmationName(field.name)] : [field.name]
    for (const name of names) {
      if (seen.has(name)) {
        if (!duplicates.includes(name)) {
          duplicates.push(name)
        }
      } else {
        seen.add(name)
      }
    }
  }
  return duplicates
}

/** A field the client renders: everything except `visible: false` (displayIf). */
export function isRendered(field: Field): boolean {
  return field.visible !== false
}

/**
 * Locales of a translatable field (`translatable: ["uk", "en"]`): its value
 * is `{locale: text}` and its errors use `name.<locale>`. Empty otherwise.
 */
export function translatableLocales(field: Field): string[] {
  const locales = (field as { translatable?: unknown }).translatable
  return Array.isArray(locales) ? locales.filter((locale): locale is string => typeof locale === 'string') : []
}

/** Types whose value D71 defines per locale, besides plain text inputs. */
const TRANSLATABLE_TYPES = new Set(['textarea', 'rich_text', 'markdown', 'tags', 'text_list', 'select', 'radio', 'checkbox', 'key_value'])

/**
 * A field the built-in components can edit per locale when it is
 * `translatable` (D71: `{locale: value}`, each locale a value of the type):
 * a plain text input (not a password, number or hidden input, no
 * confirmation), or one of the D71 types. Others (boolean, dates, money,
 * phone, async_select, files, component) have no per-locale meaning.
 */
export function supportsTranslatable(field: Field): boolean {
  if (TRANSLATABLE_TYPES.has(field.type)) {
    return true
  }
  return (
    field.type === 'text' &&
    !isPasswordField(field) &&
    !hasConfirmation(field) &&
    !['number', 'hidden', 'password'].includes(String(field.inputType ?? 'text'))
  )
}

/** The empty value of a type in one locale, for a locale the value does not hold yet. */
export function emptyLocaleValue(field: Field): unknown {
  switch (field.type) {
    case 'tags':
    case 'text_list':
      return []
    case 'key_value':
      return {}
    case 'checkbox':
      return Array.isArray((field as { options?: unknown }).options) && ((field as { options?: unknown[] }).options?.length ?? 0) > 0 ? [] : false
    case 'select':
      return (field as { multiple?: unknown }).multiple === true ? [] : null
    case 'radio':
      return null
    default:
      return ''
  }
}

/**
 * A text field the built-in TextField renders as nothing at all
 * (`inputType: hidden`, unless it is a password input).
 */
export function isHiddenInput(field: Field): boolean {
  return field.type === 'text' && field.inputType === 'hidden' && !isPasswordField(field)
}

/**
 * Error keys a rendered field shows next to itself (spec error keys are
 * relative to `values`):
 * - shown as unsupported (no component, or a built-in component that does
 *   not support `translatable`) or as a built-in translatable field: `name`
 *   and `name.<locale>` per translatable locale;
 * - a built-in hidden input: none, it renders nothing;
 * - a built-in field: `name`, plus `<name>_confirmation` for `confirmation: true`;
 * - a host component: `name`, every `name.*` key (it gets the whole bag and
 *   may show nested keys) and `<name>_confirmation`.
 */
export function shownErrorKey(
  field: Field,
  key: string,
  rendering: 'builtin' | 'unsupported' | 'host',
): boolean {
  if (key === field.name) {
    return rendering !== 'builtin' || !isHiddenInput(field)
  }
  if (rendering === 'unsupported' || (rendering === 'builtin' && translatableLocales(field).length > 0 && !isMasked(field.masked))) {
    // D71: `<name>.<locale>`; an item of a list type (`<name>.<locale>.<index>`)
    // and a key of a key_value (`<name>.<locale>.<key>`) show on that locale's control.
    return translatableLocales(field).some((locale) => {
      const prefix = `${field.name}.${locale}`
      if (key === prefix) {
        return true
      }
      if (rendering !== 'builtin' || !key.startsWith(`${prefix}.`)) {
        return false
      }
      return field.type === 'key_value' || (isStringListField(field) && ITEM_KEY.test(key.slice(prefix.length + 1)))
    })
  }
  if (rendering === 'builtin' && isHiddenInput(field)) {
    return false
  }
  if (hasConfirmation(field) && key === confirmationName(field.name)) {
    return true
  }
  // D60: an item of a `tags` or `text_list` value, by its index as sent.
  if (rendering === 'builtin' && isStringListField(field)) {
    return ITEM_KEY.test(key.slice(field.name.length + 1)) && key.startsWith(`${field.name}.`)
  }
  // D69: a built-in `file` / `media_gallery` shows `<name>.<index>` on its item, others on the field.
  if (rendering === 'builtin' && (field.type === 'file' || field.type === 'media_gallery')) {
    return key.startsWith(`${field.name}.`)
  }
  // A built-in `key_value` shows `<name>.<key>` under its row, or on the
  // field; a built-in `component` field shows every nested key on the field.
  if (rendering === 'builtin' && (field.type === 'key_value' || field.type === 'component' || field.type === 'group' || field.type === 'repeater')) {
    return key.startsWith(`${field.name}.`)
  }
  return rendering === 'host' && key.startsWith(`${field.name}.`)
}

/**
 * Messages of the error keys no rendered field shows (a hidden input such
 * as a reset `token`, a field the server hid, `values.email` from a backend
 * that kept the prefix, an unknown key), in bag order, without duplicates.
 * Only messages: never a key or a value.
 */
export function unshownErrorMessages(
  rendered: readonly { field: Field; rendering: 'builtin' | 'unsupported' | 'host' }[],
  errors: Readonly<Record<string, readonly string[]>>,
): string[] {
  const messages: string[] = []
  for (const [key, list] of Object.entries(errors)) {
    if (rendered.some((entry) => shownErrorKey(entry.field, key, entry.rendering))) {
      continue
    }
    for (const message of list) {
      if (typeof message === 'string' && message.length > 0 && !messages.includes(message)) {
        messages.push(message)
      }
    }
  }
  return messages
}

/** A field whose value the client sends: rendered, not readonly, not masked. */
export function isSubmitted(field: Field): boolean {
  return isRendered(field) && field.readonly !== true && !isMasked(field.masked)
}

/**
 * The canonical JSON of the values a user can change (D73 item 9): fields
 * that are submitted, not disabled and not a hidden input, with their
 * confirmation values; object keys sorted, so key order never makes a form
 * dirty. Two snapshots differ exactly when the form is dirty.
 */
export function editableSnapshot(form: Form, values: Readonly<Record<string, unknown>>): string {
  const out: Record<string, unknown> = {}
  for (const field of form.fields) {
    if (!isSubmitted(field) || field.disabled === true || isHiddenInput(field)) {
      continue
    }
    out[field.name] = blankAsNull(values[field.name])
    if (hasConfirmation(field)) {
      out[confirmationName(field.name)] = blankAsNull(values[confirmationName(field.name)])
    }
  }
  return canonicalJson(out)
}

// Typing into a field that loaded empty and clearing it again is no change.
function blankAsNull(value: unknown): unknown {
  return value === undefined || value === '' ? null : value
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, (item as Record<string, unknown>)[key]]))
      : item,
  )
}

/**
 * Applies a per-value normalisation to a field value or, for a translatable
 * field (D71), to each listed locale the value holds. Unlisted locales are
 * kept, a listed locale the value lacks stays absent (the server leaves it
 * unchanged), and a translatable value that is not an object is returned as
 * it is (the save omits it).
 */
function normalized(field: Field, value: unknown, one: (value: unknown) => unknown): unknown {
  const locales = translatableLocales(field)
  if (locales.length === 0) {
    return one(value)
  }
  if (!isPlainObject(value)) {
    return value
  }
  const out: Record<string, unknown> = { ...value }
  for (const locale of locales) {
    if (locale in out) {
      out[locale] = one(out[locale])
    }
  }
  return out
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Initial client values: a deep copy of `values`, plus empty confirmation
 * values. Values are JSON by contract; copying through JSON also works on
 * reactive page props, which `structuredClone` rejects.
 *
 * Password inputs (and their confirmations) always start empty, whatever
 * `values` carries: a password the server sends back is never put into an
 * input, where the user could reveal it or the browser could keep it.
 */
export function initialValues(form: Form): Record<string, unknown> {
  const values = JSON.parse(JSON.stringify(form.values ?? {})) as Record<string, unknown>
  for (const field of form.fields) {
    // D60: a missing or `null` list reads as `[]`.
    if (isStringListField(field) && !isMasked(field.masked)) {
      values[field.name] = normalized(field, values[field.name], stringList)
    }
    // An object of strings; a missing or `null` value reads as `{}` (as D60 does for lists).
    if (field.type === 'key_value' && !isMasked(field.masked)) {
      values[field.name] = normalized(field, values[field.name], keyValueValue)
    }
    // D69: `{id}` / `{token}` items; without a value, the ids of `existing`.
    if (isFileField(field) && !isMasked(field.masked) && translatableLocales(field).length === 0) {
      values[field.name] = initialFileValue(field, values)
    }
    if (hasConfirmation(field) && !(confirmationName(field.name) in values)) {
      values[confirmationName(field.name)] = ''
    }
    // D121, D122: a group starts as an object, a repeater as a list (filled to `min`).
    if (isNestedField(field)) {
      values[field.name] = initialNestedValue(field, values[field.name])
    }
  }
  for (const name of sensitiveNames(form)) {
    if (name in values) {
      values[name] = ''
    }
  }
  return values
}

/**
 * A one-time code input (D76, D109, D112 item 1): on an `auth.*` or
 * `profile.*` preset form, a text input with `autocomplete: "one-time-code"`;
 * `code` on `auth.otp` and `auth.browser` (D256); `code` and `recovery_code` on both two-factor presets.
 * Its value is never echoed by the server and never kept by the renderer.
 */
export function isOneTimeCodeInput(form: Pick<Form, 'preset'>, field: Field): boolean {
  const preset = form.preset
  if (typeof preset !== 'string' || !(preset.startsWith('auth.') || preset.startsWith('profile.')) || field.type !== 'text') {
    return false
  }
  if ((preset === 'auth.twofactor' || preset === 'profile.twofactor') && (field.name === 'code' || field.name === 'recovery_code')) {
    return true
  }
  if ((preset === 'profile.social' || preset === 'profile.mcp' || preset === 'profile.sessions' || preset === 'auth.consent' || preset === 'auth.browser') && field.name === 'code') {
    return true
  }
  return (field as { autocomplete?: unknown }).autocomplete === 'one-time-code' || (preset === 'auth.otp' && field.name === 'code')
}

/**
 * A code page of a phone flow (D109): `auth.otp`, or an `auth.reset` whose
 * code replaces the emailed token (it has a one-time code input).
 */
export function isCodePage(form: Form): boolean {
  if (form.preset === 'auth.otp') {
    return true
  }
  return form.preset === 'auth.reset' && (form.fields ?? []).some((field) => isOneTimeCodeInput(form, field))
}

/**
 * A form that asks for the account's number (D109): `auth.login`,
 * `auth.register` or `auth.forgot` with a `phone` field of type `phone`.
 */
export function isNumberForm(form: Form): boolean {
  const preset = form.preset
  return (
    (preset === 'auth.login' || preset === 'auth.register' || preset === 'auth.forgot') &&
    (form.fields ?? []).some((field) => field.name === 'phone' && field.type === 'phone')
  )
}

/**
 * Names of values that must not outlive a save attempt: password inputs
 * (`isPasswordField`: current, new) and their confirmation values, the
 * one-time code inputs of auth and profile forms (D76, D109) and the
 * recovery code of the two-factor challenge.
 */
export function sensitiveNames(form: Form): string[] {
  const names: string[] = []
  for (const field of form.fields) {
    if (isOneTimeCodeInput(form, field)) {
      names.push(field.name)
      continue
    }
    if (!isPasswordField(field)) {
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
 * Save request (`form.schema.json#/$defs/saveRequest`): `{values, updatedAt?, version?, locked?}`.
 * Only submitted fields (and their confirmation values) are included; the
 * server ignores everything else anyway (§6a.6). Values are never trimmed here.
 */
/** Members of the object values a field type defines (money, phone, a datetime range). */
const VALUE_KEYS: Readonly<Record<string, readonly string[]>> = { money: ['amount', 'currency'], phone: ['number', 'country'], datetime: ['from', 'to'] }

export function saveRequest(
  form: Form,
  values: Readonly<Record<string, unknown>>,
  /** Lock tokens from the last JSON `saveResponse`, newer than the form's `model`. */
  lock: SaveLock = {},
): FormSaveRequestBody {
  const out: Record<string, unknown> = {}
  for (const field of form.fields) {
    if (!isSubmitted(field)) {
      continue
    }
    // D71 item 5: a translatable value is only ever sent as an object.
    if (translatableLocales(field).length > 0 && !isPlainObject(values[field.name])) {
      continue
    }
    if (field.type === 'select' && field.multiple === true) {
      // D45: a `multiple` select is always a list; nothing chosen is `[]`, never `null` (D71: per locale).
      out[field.name] = normalized(field, values[field.name], (value) => (Array.isArray(value) ? value : []))
    } else if (isStringListField(field)) {
      // D60: always an array of strings, `[]` when empty (D71: per locale).
      out[field.name] = normalized(field, values[field.name], stringList)
    } else if (field.type === 'key_value') {
      out[field.name] = normalized(field, values[field.name], keyValueValue)
    } else if (isFileField(field) && translatableLocales(field).length === 0) {
      // D69: well-formed items only, a list or `null` / one item.
      out[field.name] = fileValue(field, fileItems(values[field.name]))
    } else if (isNestedField(field)) {
      // D121 item 4: keyed by template names only, the whole list for a repeater (D122 item 2).
      // Each row goes through these same rules (D45, D60, D115; withheld children stay out).
      const row = (value: unknown) => saveRequest({ fields: field.fields } as unknown as Form, isPlainObject(value) ? value : {}).values
      const value = values[field.name]
      out[field.name] = field.type === 'group' ? row(value) : Array.isArray(value) ? value.map(row) : []
    } else if (field.name in values && VALUE_KEYS[field.type] !== undefined) {
      // D115: an object value keeps only the members its type defines; unknown ones are never sent back.
      const keys = VALUE_KEYS[field.type]!
      out[field.name] = normalized(field, values[field.name], (value) => (isPlainObject(value) ? Object.fromEntries(Object.entries(value).filter(([key]) => keys.includes(key))) : value))
    } else if (field.name in values) {
      out[field.name] = values[field.name]
    }
    if (hasConfirmation(field)) {
      out[confirmationName(field.name)] = values[confirmationName(field.name)] ?? ''
    }
  }
  const body: FormSaveRequestBody = { values: out }
  const updatedAt = lock.updatedAt ?? form.model?.updatedAt
  if (updatedAt) {
    body.updatedAt = updatedAt
  }
  // D67: the opaque `version`, returned unchanged next to `updatedAt`.
  const version = lock.version ?? form.model?.version
  if (version !== undefined) {
    body.version = version
  }
  if (form.locked) {
    body.locked = form.locked
  }
  return body
}

/**
 * Where and how a form is saved (§5): create is `POST {endpoint}`, update is
 * `PUT {endpoint}/{key}`; `submit.method` overrides the method.
 *
 * The update target is computed as D25 says: exactly
 * `endpoint + "/" + encodeURIComponent(String(model.key))`, checked as a
 * whole (`computedTarget`). `url` is `undefined` when the endpoint is not a
 * spec `endpoint`, the key is not a spec key (`.`, `..`, a `/` or `\`), or
 * the computed URL is not a `localHref`: such a form is never sent.
 */
export function saveTarget(form: Form): { method: 'post' | 'put'; url: string | undefined } {
  const model = form.model
  const url = model ? computedTarget(form.endpoint, model.key) : safeEndpoint(form.endpoint)
  return { method: form.submit?.method ?? (model ? 'put' : 'post'), url }
}

/** The lock tokens of the record a form saves (Q22, D67). */
export interface SaveLock {
  updatedAt?: string
  version?: string
}

/** `form.schema.json#/$defs/lockVersion`: 1 to 128 characters of `[A-Za-z0-9._~-]`. */
export function isLockVersion(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 128 && /^[A-Za-z0-9._~-]+$/.test(value)
}

/**
 * True when `key` is no field's error key: not a field `name`, nor
 * `name.<anything>` (items, locales, nested host values), nor
 * `name_confirmation`, for any field of the form, shown or not.
 */
export function isFieldlessErrorKey(form: Pick<Form, 'fields'>, key: string): boolean {
  return !form.fields.some(
    (field) => key === field.name || key.startsWith(`${field.name}.`) || key === confirmationName(field.name),
  )
}

/** What a save answered, reduced to what the UI does next. */
export type SaveOutcome =
  | { type: 'invalid'; errors: NormalizedErrors; message?: string }
  | { type: 'conflict'; message?: string }
  /** An auth `response` (login, register, ...): go to `href`. */
  | { type: 'redirect'; href: string; message?: string }
  /** A `saveResponse` or an empty 204: the values were saved; `redirect` is where to go next. */
  | { type: 'saved'; message?: string; updatedAt?: string; version?: string; redirect?: string; model?: { key: string | number; label: string }; secret?: CreatedSecret }
  | { type: 'failed'; status: number; message?: string }

function messageOf(data: unknown): string | undefined {
  const message = (data as { message?: unknown } | null)?.message
  return typeof message === 'string' && message.length > 0 ? message : undefined
}

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// common.schema.json#/$defs: plainText, localHref, instant, key. Redirects in
// save and auth answers are `localHref` since 0.3.0-alpha.0.
const isPlainText = (value: unknown): boolean => typeof value === 'string' && value.length <= 4000
const isOptionalPlainText = (value: unknown): boolean => value === undefined || isPlainText(value)
const isLocalHref = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= 2048 && SPEC_LOCAL_HREF_PATTERN.test(value)
const INSTANT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/
const isKey = (value: unknown): boolean =>
  Number.isInteger(value) || (typeof value === 'string' && value.length >= 1 && value.length <= 191)

/** `form.schema.json#/$defs/saveResponse`: `{status, message?, model?, redirect?}`, nothing else. */
/** D74: a secret created by the save, `{label, value}`; the value is printable ASCII without spaces, at most 4096 characters. */
export interface CreatedSecret {
  label: string
  value: string
}

const SECRET_VALUE = /^[\x21-\x7e]{1,4096}$/

function isCreatedSecret(value: unknown): value is CreatedSecret {
  return isRecord(value) && isPlainText(value.label) && typeof value.value === 'string' && SECRET_VALUE.test(value.value)
}

export function isSaveResponse(value: unknown): value is FormSaveResponse {
  if (!isRecord(value)) {
    return false
  }
  if (value.secret !== undefined && !isCreatedSecret(value.secret)) {
    return false
  }
  if (value.status !== 'created' && value.status !== 'updated' && value.status !== 'submitted') {
    return false
  }
  if (!isOptionalPlainText(value.message) || (value.redirect !== undefined && !isLocalHref(value.redirect))) {
    return false
  }
  const model = value.model
  if (model === undefined) {
    return true
  }
  return (
    isRecord(model) &&
    isKey(model.key) &&
    isPlainText(model.label) &&
    (model.updatedAt === undefined || (typeof model.updatedAt === 'string' && INSTANT.test(model.updatedAt))) &&
    (model.version === undefined || isLockVersion(model.version))
  )
}

/** `auth.schema.json#/$defs/response`: `{redirect, message?}`, nothing else. */
export function isAuthResponse(value: unknown): value is AuthResponseBody {
  return isRecord(value) && isLocalHref(value.redirect) && isOptionalPlainText(value.message)
}

/** `auth.schema.json#/$defs/response` (the vendored types do not export it). */
export interface AuthResponseBody {
  redirect: string
  message?: string
}

function isEmptyBody(data: unknown): boolean {
  return data === undefined || data === null || data === ''
}

/**
 * Interprets a non-Inertia response of a save:
 * - 422 `validation-error` -> field errors,
 * - 409 `conflictResponse`,
 * - 2xx `saveResponse` (any form), or an empty 204 -> saved (with the
 *   `redirect` of the answer, if any),
 * - 2xx auth `response` (a form with a `preset`, which posts to
 *   `/_xk/auth|profile/*`) -> redirect,
 * - anything else -> failed. A 2xx that is not one of these bodies (an HTML
 *   login page from an expired session, `{}`, extra keys) is a failure: the
 *   UI must not claim the values were saved.
 */
export function interpretSaveResponse(status: number, data: unknown, form?: Pick<Form, 'preset'>): SaveOutcome {
  const message = messageOf(data)
  const withMessage = <T extends SaveOutcome>(outcome: T): T => (message ? { ...outcome, message } : outcome)
  if (status === 422 && isValidationError(data)) {
    return withMessage({ type: 'invalid', errors: normalizeErrors(data) })
  }
  if (status === 409 && (data as { conflict?: unknown } | null)?.conflict === true) {
    return withMessage({ type: 'conflict' })
  }
  if (status >= 200 && status < 300) {
    if (isSaveResponse(data)) {
      const outcome: SaveOutcome = { type: 'saved' }
      if (data.model !== undefined) {
        outcome.model = { key: data.model.key, label: data.model.label }
      }
      if (data.model?.updatedAt) {
        outcome.updatedAt = data.model.updatedAt
      }
      if (data.model?.version !== undefined) {
        outcome.version = data.model.version
      }
      if (data.redirect !== undefined) {
        outcome.redirect = data.redirect
      }
      if (data.secret !== undefined) {
        outcome.secret = { label: data.secret.label, value: data.secret.value }
      }
      return withMessage(outcome)
    }
    if (form?.preset !== undefined && isAuthResponse(data)) {
      return withMessage({ type: 'redirect', href: data.redirect })
    }
    if (status === 204 && isEmptyBody(data)) {
      return { type: 'saved' }
    }
    return { type: 'failed', status }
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
  'auth.otp': 'auth.otp.title',
  'auth.browser': 'auth.browser.title',
  'auth.confirm': 'auth.confirm.title',
  'profile.edit': 'auth.profile.title',
  'profile.password': 'auth.profile.password',
  'profile.twofactor': 'auth.profile.twofactor',
  'profile.social': 'auth.profile.social',
  // Names the client: `formTitle` fills `{client}` from the consent state (D241).
  'auth.consent': 'auth.consent.title',
  'profile.mcp': 'auth.profile.mcp',
  'profile.sessions': 'auth.profile.sessions',
}

/** Form title: `title`, else the preset title from the dictionaries. */
export function formTitle(form: Form, t: Translator): string | undefined {
  // D256: fixed, as the text under it.
  if (form.preset === 'auth.browser') {
    return t.t('auth.browser.title')
  }
  if (form.title) {
    return form.title
  }
  if (form.preset === 'auth.consent') {
    const consent = consentView(form)
    return consent === undefined ? undefined : t.t('auth.consent.title', { client: consent.client.name })
  }
  const key = presetTitleKey(form.preset)
  return key ? t.t(key) : undefined
}

/** Text under the title: `description`, else the preset's own (`auth.confirm.body`, D253; `auth.profile.sessions.body`, D254; `auth.browser.body`, D256). */
export function formDescription(form: Form, t: Translator): string | undefined {
  // D256: a fixed text, so that the page says nothing about the account or the mail.
  if (form.preset === 'auth.browser') {
    return t.t('auth.browser.body')
  }
  if (form.description) {
    return form.description
  }
  if (form.preset === 'profile.sessions') {
    return t.t('auth.profile.sessions.body')
  }
  return form.preset === 'auth.confirm' ? t.t('auth.confirm.body') : undefined
}

/** The dictionary key of a preset's title (D15), if the preset is known. */
export function presetTitleKey(preset: FormPreset | undefined): string | undefined {
  return preset !== undefined && Object.hasOwn(PRESET_TITLES, preset) ? PRESET_TITLES[preset] : undefined
}

// D15 (docs/dashboard.md, "Preset titles, submit labels and field labels").
const PRESET_SUBMITS: Record<FormPreset, string> = {
  'auth.login': 'auth.login.submit',
  'auth.register': 'auth.register.submit',
  'auth.forgot': 'auth.forgot.submit',
  'auth.reset': 'auth.reset.submit',
  'auth.verify': 'auth.verify.submit',
  'auth.twofactor': 'auth.twofactor.submit',
  'auth.otp': 'auth.otp.submit',
  'auth.browser': 'auth.browser.submit',
  'auth.confirm': 'auth.confirm.submit',
  'profile.edit': 'auth.profile.save',
  'profile.password': 'auth.profile.update_password',
  // No generic submit on this preset (D76): its actions are their own buttons.
  'profile.twofactor': 'ui.action.save',
  // Nor on this one (D215): link and unlink are their own buttons.
  'profile.social': 'ui.action.save',
  // Nor on these (D241, D242): approve, deny and the token actions are their own buttons.
  'auth.consent': 'ui.action.save',
  'profile.mcp': 'ui.action.save',
  // Nor here (D254): ending a sign-in is its own button.
  'profile.sessions': 'ui.action.save',
}

/** Submit label: `submit.label`, else the preset's dictionary label (D15), else `ui.action.save`. */
export function submitLabel(form: Form, t: Translator): string {
  if (form.submit?.label) {
    return form.submit.label
  }
  if (form.preset && Object.prototype.hasOwnProperty.call(PRESET_SUBMITS, form.preset)) {
    return t.t(PRESET_SUBMITS[form.preset])
  }
  return t.t('ui.action.save')
}

function humanize(name: string): string {
  const words = name.replace(/[_.-]+/g, ' ').trim()
  return words.length > 0 ? words.charAt(0).toUpperCase() + words.slice(1) : name
}

/** Where a field label comes from: `label`, a dictionary row (D15), or the humanized field name. */
export type FieldLabelSource = 'label' | 'dictionary' | 'name'

/** The password input named `current_password` (D51: the single canonical name). */
function isCurrentPasswordInput(field: Field): boolean {
  return field.type === 'text' && field.name === 'current_password' && isPasswordField(field)
}

/**
 * Field label: a non-blank `label`; for fields without one (an empty or
 * whitespace-only `label` counts as none, D51), first match wins (the
 * "Field labels" table of the spec's `docs/dashboard.md`, D29 / D51):
 * - a password input with `autocomplete: "new-password"` -> `ui.password.new`;
 * - the password input named `current_password` -> `ui.password.current`
 *   (an input named `currentPassword` is not a match);
 * - `auth.field.<name>` when the dictionary has it (any layer, `xk.i18n`
 *   included);
 * - the humanized field name (`first_name` -> "First name", D29).
 * The confirmation input of a `confirmation: true` field is labelled
 * `ui.password.confirm` by the text field itself.
 */
export function fieldLabelWithSource(field: Field, t: Translator): { text: string; source: FieldLabelSource } {
  if (typeof field.label === 'string' && field.label.trim() !== '') {
    return { text: field.label, source: 'label' }
  }
  if (field.type === 'text') {
    const autocomplete = (field as { autocomplete?: unknown }).autocomplete
    if (field.inputType === 'password' && autocomplete === 'new-password') {
      return { text: t.t('ui.password.new'), source: 'dictionary' }
    }
    if (isCurrentPasswordInput(field)) {
      return { text: t.t('ui.password.current'), source: 'dictionary' }
    }
  }
  if (t.has(`auth.field.${field.name}`)) {
    return { text: t.t(`auth.field.${field.name}`), source: 'dictionary' }
  }
  return { text: humanize(field.name), source: 'name' }
}

/**
 * The `autocomplete` of a text input: the field's own, except on the
 * password input named `current_password`, which always gets
 * `current-password` (D51, D112 item 4: any other token on that input is a
 * server error). On `auth.twofactor`, `code` always gets `one-time-code` and
 * `recovery_code` always `off` (D112 item 5).
 */
export function inputAutocomplete(field: Field, preset?: Form['preset']): string | undefined {
  if (isCurrentPasswordInput(field)) {
    return 'current-password'
  }
  // D112 item 5: the challenge's tokens are pinned, so a browser never fills an SMS code into the recovery input.
  if (preset === 'auth.twofactor' && field.type === 'text' && (field.name === 'code' || field.name === 'recovery_code')) {
    return field.name === 'code' ? 'one-time-code' : 'off'
  }
  const autocomplete = (field as { autocomplete?: unknown }).autocomplete
  return typeof autocomplete === 'string' ? autocomplete : undefined
}

/** The label text of `fieldLabelWithSource`. */
export function fieldLabel(field: Field, t: Translator): string {
  return fieldLabelWithSource(field, t).text
}

/**
 * Names of the fields of a preset form that show a label and get it from
 * neither `label` nor a dictionary row (D29): an application field the
 * server added without the `label` it MUST carry. They are labelled with
 * the humanized name; development builds warn. Hidden inputs and
 * `visible: false` fields show no label and are left out. Empty for a form
 * without a preset.
 */
export function unlabelledPresetFields(form: Form, t: Translator): string[] {
  if (form.preset === undefined) {
    return []
  }
  return form.fields
    .filter((field) => isRendered(field) && !isHiddenInput(field) && fieldLabelWithSource(field, t).source === 'name')
    .map((field) => field.name)
}

const ITEM_KEY = /^(0|[1-9][0-9]*)$/

/** `<name>` and every `<name>.<index>` key of `errors`, in index order (D60). */
export function itemErrorKeys(name: string, errors: Readonly<Record<string, unknown>>): string[] {
  const indexes = Object.keys(errors)
    .filter((key) => key.startsWith(`${name}.`) && ITEM_KEY.test(key.slice(name.length + 1)))
    .map((key) => Number(key.slice(name.length + 1)))
    .sort((a, b) => a - b)
  return [name, ...indexes.map((index) => `${name}.${index}`)]
}
