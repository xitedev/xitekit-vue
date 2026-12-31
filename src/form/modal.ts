import { getJson, retryNotBefore, throttleMessage } from '../http'
import { isSafeKey, safeEndpoint } from '../security/href'
import { isFormSchema, type Form, type ModalOptions } from '../spec'
import { bracketPairs, isName, withQuery } from '../table/query'
import { duplicateInputNames, hasWellFormedFields, isLockVersion } from './model'

/**
 * Modal commands (D59): a `kind: "modal"` command loads a form by plain
 * JSON and saves it with the JSON form protocol, all inside a dialog.
 */

/** `common.schema.json#/$defs/formRef`, read. */
export interface FormRef {
  form: string
  endpoint?: string
  mode?: 'modal' | 'slideover' | 'page'
  fill?: Readonly<Record<string, string | number | boolean | null>>
  /** D73, child refs only: child field name → name of a field of the opening form whose current value goes as `fill`. */
  fillFrom?: Readonly<Record<string, string>>
  /** D73, child refs only: the opaque handle sent as `X-Xitekit-Parent` on every call to the child form. */
  parent?: string
  /** D95: a create form opened from a detail page (its owner is in `endpoint`): loaded without the page's key. Global commands only. */
  keyless?: true
}

/** A `fill` value computed by the client (`fillFrom`, D73; `fillOnCreate`, D80): a scalar or a list, in the D58 encoding. */
export type FillValue = string | number | boolean | null | readonly (string | number | boolean)[]

/** A modal command ready to open: the form reference, the record it edits, and the search text for `$q`. */
export interface ModalRequest {
  ref: FormRef
  /** The row key (row command) or `model.key` (detail page); absent for a global command, which creates. */
  key?: string | number
  /** The table's current search text, for `fill` values `$q`. */
  search?: string
  /** The command's title, shown while the form loads. */
  title: string
  /** Client-computed fill: `fillFrom` values of the opening form (D73) or applied `fillOnCreate` filters (D80); on the same name they win over `ref.fill`. */
  fill?: Readonly<Record<string, FillValue>>
}

/** The request header of the D73 `parent` handle. */
export const PARENT_HEADER = 'X-Xitekit-Parent'

/** `common.schema.json#/$defs/parentHandle`. */
const PARENT_HANDLE = /^[A-Za-z0-9._~-]{22,256}$/

/** The headers of a call to a child form's endpoint: the parent handle, when the ref has one. */
export function parentHeaders(parent: string | undefined): Record<string, string> {
  return parent === undefined ? {} : { [PARENT_HEADER]: parent }
}

const IDENTIFIER = /^[a-z0-9][a-z0-9_.-]*$/
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const REF_KEYS = new Set(['form', 'endpoint', 'mode', 'fill', 'keyless'])

/**
 * Reads a `formRef`; `undefined` when it breaks its definition (the command
 * is then dropped). `child`: the `create` / `edit` ref of an `async_select`,
 * the only place `fillFrom` and `parent` are allowed (D73 item 1).
 */
export function readFormRef(value: unknown, child = false): FormRef | undefined {
  // A command's ref stays closed (D43, D115 item 1); an `async_select` ref is a field member: unknown keys are ignored.
  if (!isRecord(value) || (!child && Object.keys(value).some((key) => !REF_KEYS.has(key)))) {
    return undefined
  }
  if (typeof value.form !== 'string' || value.form.length > 191 || !IDENTIFIER.test(value.form)) {
    return undefined
  }
  const ref: FormRef = { form: value.form }
  if (value.endpoint !== undefined) {
    const endpoint = safeEndpoint(value.endpoint)
    if (endpoint === undefined) {
      return undefined
    }
    ref.endpoint = endpoint
  }
  if (value.mode !== undefined) {
    if (value.mode !== 'modal' && value.mode !== 'slideover' && value.mode !== 'page') {
      return undefined
    }
    ref.mode = value.mode
  }
  if (value.keyless !== undefined) {
    // D95 item 2: never on a field's `create` / `edit` ref (an `edit` ref needs its key).
    if (typeof value.keyless !== 'boolean' || (value.keyless && child)) {
      return undefined
    }
    if (value.keyless) {
      ref.keyless = true
    }
  }
  if (value.fill !== undefined) {
    if (!isRecord(value.fill)) {
      return undefined
    }
    const fill: Record<string, string | number | boolean | null> = {}
    for (const [name, entry] of Object.entries(value.fill)) {
      // A number other than a safe integer has no D58 wire form: the command is dropped rather than sent without it.
      const scalar = entry === null || typeof entry === 'string' || typeof entry === 'boolean' || (typeof entry === 'number' && Number.isSafeInteger(entry))
      if (name.length > 128 || !NAME.test(name) || !scalar) {
        return undefined
      }
      fill[name] = entry
    }
    ref.fill = fill
  }
  if (value.fillFrom !== undefined) {
    if (!isRecord(value.fillFrom) || Object.keys(value.fillFrom).length === 0) {
      return undefined
    }
    const fillFrom: Record<string, string> = {}
    for (const [name, source] of Object.entries(value.fillFrom)) {
      if (name.length > 128 || !NAME.test(name) || typeof source !== 'string' || source.length > 128 || !NAME.test(source)) {
        return undefined
      }
      fillFrom[name] = source
    }
    ref.fillFrom = fillFrom
  }
  if (value.parent !== undefined) {
    if (typeof value.parent !== 'string' || !PARENT_HANDLE.test(value.parent)) {
      return undefined
    }
    ref.parent = value.parent
  }
  return ref
}

/** The key a load sends: none for a `keyless` ref (D95), whatever the opener passed. */
function loadKey(request: Pick<ModalRequest, 'ref' | 'key'>): string | number | undefined {
  return request.ref.keyless === true ? undefined : request.key
}

/**
 * `GET {endpoint}?key=…&fill[name]=…` (D59 §1, §2): `formRef.endpoint`, or
 * `/_xk/form/` + `encodeURIComponent(form)` without one; `key` as
 * `encodeURIComponent(String(key))`; `fill` in the encoding of D58, a value
 * `$q` replaced by the search text. `undefined` when the endpoint, the key
 * or the whole URL breaks its rule.
 */
export function modalLoadTarget(request: Pick<ModalRequest, 'ref' | 'key' | 'search' | 'fill'>): string | undefined {
  const base = request.ref.endpoint ?? safeEndpoint(`/_xk/form/${encodeURIComponent(request.ref.form)}`)
  const key = loadKey(request)
  if (base === undefined || (key !== undefined && !isSafeKey(key))) {
    return undefined
  }
  const pairs: [string, string][] = key === undefined ? [] : [['key', String(key)]]
  const fill: Record<string, unknown> = Object.fromEntries(Object.entries(request.ref.fill ?? {}).map(([name, value]) => [name, value === '$q' ? (request.search ?? '') : value]))
  Object.assign(fill, request.fill ?? {})
  pairs.push(...bracketPairs('fill', fill))
  return withQuery(base, pairs)
}

/**
 * D80: the `fill` of a `global` `modal` command from the table's filters
 * with `fillOnCreate`, read from the applied state of the latest data answer
 * (`meta.filters`, defaults included). Strings, safe integers, booleans and
 * non-empty lists of them only: a range, `null` or any value without a D58
 * wire form is not sent (and leaves `formRef.fill` alone). Filters over a
 * masked column (`masked`) are never filled (D74).
 */
export function fillOnCreate(filters: unknown, meta: unknown, masked: ReadonlySet<string> = new Set()): Record<string, FillValue> {
  const fill: Record<string, FillValue> = {}
  const applied = isRecord(meta) && isRecord(meta.filters) ? meta.filters : undefined
  if (!Array.isArray(filters) || applied === undefined) {
    return fill
  }
  const scalar = (value: unknown): value is string | number | boolean => typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isSafeInteger(value))
  for (const filter of filters as unknown[]) {
    if (!isRecord(filter) || filter.fillOnCreate !== true || !isName(filter.name) || masked.has(filter.name) || !Object.hasOwn(applied, filter.name)) {
      continue
    }
    const value = applied[filter.name]
    if (scalar(value) || (Array.isArray(value) && value.length > 0 && value.every(scalar))) {
      fill[filter.name] = value
    }
  }
  return fill
}

/**
 * A loaded form that can be rendered: a well-formed form without a `preset`
 * (auth and profile pages are page forms, never a modal), input names unique
 * (D28), `model` exactly when a key was sent.
 */
export function readLoadedForm(body: unknown, key: string | number | undefined): Form | undefined {
  if (!isFormSchema(body) || (body as { preset?: unknown }).preset !== undefined || !hasWellFormedFields(body) || duplicateInputNames(body).length > 0) {
    return undefined
  }
  const model = (body as { model?: { key?: unknown; version?: unknown } }).model
  if (key === undefined ? model !== undefined : !isSafeKey(model?.key) || String(model.key) !== String(key)) {
    return undefined
  }
  // D67: a lock the client cannot send back would save without it.
  if (model?.version !== undefined && !isLockVersion(model.version)) {
    return undefined
  }
  return body
}

/** The loaded form's dialog options with the command's `formRef.mode` applied (`page` shows as `modal`, D59 §4). */
export function modalOptions(form: Form, mode: FormRef['mode']): ModalOptions {
  const options: ModalOptions = { ...(form.modal ?? {}) }
  if (mode !== undefined) {
    options.mode = mode === 'slideover' ? 'slideover' : 'modal'
  }
  return options
}

export type ModalLoad =
  | { state: 'ready'; form: Form }
  | { state: 'not_found' | 'forbidden' | 'error' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'throttled'; notBefore: number; message?: string }

/** Loads a modal form (D59 §3). Throws only when `signal` aborts. */
export async function loadModalForm(request: Pick<ModalRequest, 'ref' | 'key' | 'search' | 'fill'>, signal?: AbortSignal): Promise<ModalLoad> {
  const target = modalLoadTarget(request)
  if (target === undefined) {
    return { state: 'error' }
  }
  const answer = await getJson(target, { signal, headers: parentHeaders(request.ref.parent), prompt: true })
  if (answer === 'network') {
    return { state: 'error' }
  }
  switch (answer.status) {
    case 200: {
      const form = answer.json ? readLoadedForm(answer.body, loadKey(request)) : undefined
      return form ? { state: 'ready', form } : { state: 'error' }
    }
    case 401:
      return { state: 'expired', status: 401 }
    case 419:
      return { state: 'expired', status: 419 }
    case 403:
      return { state: 'forbidden' }
    case 404:
      return { state: 'not_found' }
    case 429:
      return { state: 'throttled', notBefore: retryNotBefore(answer) ?? Date.now(), message: throttleMessage(answer) }
    default:
      return { state: 'error' }
  }
}
