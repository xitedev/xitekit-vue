import { computedTarget } from '../security/href'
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
export function dependencies(field: Field): string[] {
  const list = (field as { dependsOn?: unknown }).dependsOn
  return Array.isArray(list) ? list.filter((name): name is string => typeof name === 'string' && name !== '') : []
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
 * confirmations (a resolve call decides fields, it never needs a secret).
 */
export function resolveRequest(form: Form, values: Readonly<JsonRecord>, changed: string): { values: JsonRecord; changed: string } {
  const out = { ...saveRequest(form, values).values }
  for (const name of sensitiveNames(form)) {
    delete out[name]
  }
  for (const field of form.fields) {
    if (hasConfirmation(field)) {
      delete out[confirmationName(field.name)]
    }
  }
  return { values: out, changed }
}

export interface ResolvePatch {
  fields: Field[]
  values: JsonRecord
}

/** A `resolveResponse`: `{fields, values}` (closed); every field a record with a string `name` and `type`. */
export function readResolveResponse(body: unknown): ResolvePatch | undefined {
  if (!isRecord(body) || !Array.isArray(body.fields) || !isRecord(body.values) || Object.keys(body).some((key) => key !== 'fields' && key !== 'values')) {
    return undefined
  }
  const fields = body.fields
  if (!fields.every((field) => isRecord(field) && typeof field.name === 'string' && field.name !== '' && typeof field.type === 'string')) {
    return undefined
  }
  return { fields: fields as Field[], values: body.values }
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
