import { computedTarget, isSafeKey } from '../security/href'
import { isMasked } from '../security/masked'
import type { InjectionKey } from 'vue'
import type { Field, Form } from '../spec'
import { confirmationName, duplicateInputNames, hasConfirmation, saveRequest, sensitiveNames } from './model'

/**
 * Dependent fields (§5, `form.schema.json#/$defs/resolveRequest`): after a
 * field that others name in `dependsOn` changes, the form posts
 * `{values, changed}` to exactly `endpoint + "/resolve"` (D25) and gets
 * `{fields, values}`: full specs of the fields that changed and value
 * patches (dependent fields cleared). The server decides; nothing here
 * evaluates a rule.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Names a field lists in `dependsOn` (strings only). */
function dependencies(field: Field): string[] {
  const list = (field as { dependsOn?: unknown }).dependsOn
  return Array.isArray(list) ? list.filter((name): name is string => typeof name === 'string' && name !== '') : []
}

/**
 * The `dependsOn` names whose values may travel with an options request
 * (a GET, whose query lands in logs): never a password or its confirmation,
 * a one-time code, or a masked or `sensitive` field (D74, D112 item 1).
 */
export function sendableDependencies(form: Form, field: Field): string[] {
  const secret = new Set([
    ...sensitiveNames(form),
    ...form.fields.filter((item) => isMasked(item.masked) || (item as { sensitive?: unknown }).sensitive === true).map((item) => item.name),
  ])
  return dependencies(field).filter((name) => !secret.has(name))
}

/** Whether a change of `name` must be resolved: some field depends on it. */
export function hasDependents(fields: readonly Field[], name: string): boolean {
  return fields.some((field) => dependencies(field).includes(name))
}

/** A dependency without a value: absent, `null`, `""` or `[]`, or (D71) an object whose every value is unset. */
export function isUnset(value: unknown): boolean {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
    return true
  }
  return typeof value === 'object' && !Array.isArray(value) && Object.values(value as Record<string, unknown>).every(isUnset)
}

/** `disableUntilDependenciesSet: true` and some `dependsOn` field has no value yet. */
export function waitsForDependencies(field: Field, values: Readonly<JsonRecord>): boolean {
  return (field as { disableUntilDependenciesSet?: unknown }).disableUntilDependenciesSet === true && dependencies(field).some((name) => isUnset(values[name]))
}

/** `endpoint + "/resolve"`, a `localHref`, or `undefined` (nothing is sent). */
export function resolveTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'resolve')
}

/**
 * The request body: the values the form would save, without passwords and
 * confirmations (a resolve call decides fields, it never needs a secret),
 * and the record's `key` on an edit form (D94) with the JSON type it came
 * with. A key outside the spec pattern is left out: callers check
 * `hasUnsendableKey` first and send nothing then.
 */
export function resolveRequest(form: Form, values: Readonly<JsonRecord>, changed: string): { values: JsonRecord; changed: string; key?: string | number } {
  const out = { ...saveRequest(form, values).values }
  for (const name of sensitiveNames(form)) {
    delete out[name]
  }
  for (const field of form.fields) {
    if (hasConfirmation(field)) {
      delete out[confirmationName(field.name)]
    }
  }
  const key = form.model?.key
  return isSafeKey(key) ? { values: out, changed, key } : { values: out, changed }
}

/**
 * D94 item 6, shared by a form's resolve and its fields' options calls:
 * after a refused `/resolve` (403/404) or a `403` from options under the
 * record's key, neither runs again until the form is loaded again; a
 * `404` from options stops only that field's options (`gone`, by field
 * name). Never retried without the key: that would ask about another
 * record set.
 */
export interface RecordCalls {
  stopped: boolean
  gone: Set<string>
  /** Bumped on every load of the form: an answer to a call sent before it changes nothing. */
  load: number
}

export const FORM_RECORD_CALLS: InjectionKey<RecordCalls> = Symbol('xitekit.formRecordCalls')

/**
 * An edit form whose `model.key` cannot be sent: its resolve and options
 * calls would ask about another record set than its own (D94), so none run.
 */
export function hasUnsendableKey(form: Form): boolean {
  return form.model !== undefined && form.model !== null && !isSafeKey(form.model.key)
}

interface ResolvePatch {
  fields: Field[]
  values: JsonRecord
}

/**
 * A `resolveResponse`: `{fields, values}` (closed); every field a record with
 * a string `name` and `type`, and no `country: null` phone value for a
 * patched phone field without `nonGeographic`, nested ones included (D114),
 * and no kept media `{id}` outside a file field's `existing` (D69 item 7).
 */
export function readResolveResponse(body: unknown): ResolvePatch | undefined {
  if (!isRecord(body) || !Array.isArray(body.fields) || !isRecord(body.values)) {
    return undefined
  }
  const fields = body.fields
  if (!fields.every((field) => isRecord(field) && typeof field.name === 'string' && field.name !== '' && typeof field.type === 'string')) {
    return undefined
  }
  const values = body.values
  if (refusesNullCountry(fields, values)) {
    return undefined
  }
  if (fields.some((field) => refusesUnknownMedia(field, values[field.name as string]))) {
    return undefined
  }
  return { fields: fields as Field[], values }
}

/**
 * D114: a patch never carries `country: null` for a patched phone field
 * that does not opt in (lists flattened, as the spec's check does), at the
 * top level or inside a group or repeater (XIT-516). A value patched without
 * its field is left to the field, which does not show it.
 */
function refusesNullCountry(fields: readonly unknown[], values: JsonRecord): boolean {
  return fields.some((field) => {
    if (!isRecord(field) || typeof field.name !== 'string' || !Object.prototype.hasOwnProperty.call(values, field.name)) {
      return false
    }
    const value = values[field.name]
    if (field.type === 'phone') {
      return field.nonGeographic !== true && [value].flat().some((item) => isRecord(item) && item.country === null)
    }
    if ((field.type === 'group' || field.type === 'repeater') && Array.isArray(field.fields)) {
      const rows = field.type === 'repeater' ? (Array.isArray(value) ? value : []) : [value]
      return rows.some((row) => isRecord(row) && refusesNullCountry(field.fields as unknown[], row))
    }
    return false
  })
}

/**
 * D69 item 7 (XIT-516): every kept `{id}` a patch sends for a `file` or
 * `media_gallery` field names one of the field's `existing`, compared as the
 * server resolves keys (`7` and `"7"` are the same media).
 */
function refusesUnknownMedia(field: JsonRecord, value: unknown): boolean {
  if (field.type !== 'file' && field.type !== 'media_gallery') {
    return false
  }
  // Top-level fields only, as the spec's check (`uploadValueProblems`); nested media are the field's.
  const existing = new Set((Array.isArray(field.existing) ? field.existing : []).map((media) => String(isRecord(media) ? media.id : undefined)))
  return [value].flat().some((item) => isRecord(item) && item.id !== undefined && !existing.has(String(item.id)))
}

/**
 * D73 item 4: a patch repeats a `create` / `edit` ref's `parent` handle or
 * omits it; either way the field keeps the handle it was loaded with, so a
 * child never loses (or swaps) its parent through `/resolve`.
 */
function keepParentHandles(loaded: Field, patch: Field): Field {
  let next = patch
  for (const key of ['create', 'edit'] as const) {
    const before = (loaded as Record<string, unknown>)[key]
    const after = (next as Record<string, unknown>)[key]
    const handle = isRecord(before) && typeof before.parent === 'string' ? before.parent : undefined
    if (handle !== undefined && isRecord(after) && after.parent !== handle) {
      next = { ...next, [key]: { ...after, parent: handle } } as Field
    }
  }
  return next
}

/**
 * The form's fields with the patched specs in place (matched by `name`; a
 * patch for a field the form does not have is dropped). `undefined` when
 * the result would repeat an input name (D28): the patch is refused.
 */
export function patchedFields(form: Form, patches: Readonly<Record<string, Field>>): Field[] | undefined {
  const fields = form.fields.map((field) => (Object.prototype.hasOwnProperty.call(patches, field.name) ? keepParentHandles(field, patches[field.name]!) : field))
  return duplicateInputNames({ ...form, fields }).length > 0 ? undefined : fields
}
