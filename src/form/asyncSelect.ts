import { getJson, retryNotBefore, throttleMessage, type GetJsonOptions } from '../http'
import type { Option } from '../spec'
import { readOptionsPage } from '../table/options'
import { optionsTarget, type OptionsRequest } from '../table/query'

/**
 * Value codec and loader of the `async_select` field (`field.schema.json#/$defs/asyncSelect`).
 *
 * Options load from `GET {endpoint}/options/{source.options}?search=&limit=&cursor=`
 * (D13, D25; plain JSON with `X-Xitekit: 1`, D24). Values keep their JSON
 * type, as in `select`: the menu works on typed keys (`s:draft`, `n:3`,
 * `b:true`), so `1`, `"1"` and `true` stay distinct choices whatever page
 * they arrived on. Labels of the current value come from `selected` and
 * from every page loaded so far.
 */

type OptionValue = string | number | boolean
type JsonRecord = Record<string, unknown>

const OPTION_KEYS = new Set(['value', 'label', 'description', 'disabled', 'depth', 'icon', 'color'])

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isOptionValue(value: unknown): value is OptionValue {
  return typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isSafeInteger(value))
}

/** `common.schema.json#/$defs/option` with its value as sent; `undefined` for anything else. */
export function readFieldOption(value: unknown): Option | undefined {
  if (!isRecord(value) || !Object.keys(value).every((key) => OPTION_KEYS.has(key)) || typeof value.label !== 'string' || !isOptionValue(value.value)) {
    return undefined
  }
  if (value.disabled !== undefined && typeof value.disabled !== 'boolean') {
    return undefined
  }
  if (value.description !== undefined && value.description !== null && typeof value.description !== 'string') {
    return undefined
  }
  if (value.depth !== undefined && !(typeof value.depth === 'number' && Number.isInteger(value.depth) && value.depth >= 0)) {
    return undefined
  }
  const option: Option = { value: value.value, label: value.label }
  if (typeof value.description === 'string' && value.description !== '') {
    option.description = value.description
  }
  if (value.disabled === true) {
    option.disabled = true
  }
  if (typeof value.depth === 'number' && value.depth > 0) {
    option.depth = Math.min(value.depth, 8)
  }
  return option
}

/** The well-formed options of a list (the field's `selected`); others are left out. */
export function readFieldOptions(value: unknown): Option[] {
  return Array.isArray(value) ? value.flatMap((item) => readFieldOption(item) ?? []) : []
}

/** The menu key of an option value. */
export function optionKey(value: OptionValue): string {
  return typeof value === 'string' ? `s:${value}` : typeof value === 'number' ? `n:${value}` : `b:${value}`
}

/** The option value of a menu key, or `undefined` for a key no value has. */
export function keyValue(key: unknown): OptionValue | undefined {
  if (typeof key !== 'string' || key.length < 2 || key[1] !== ':') {
    return undefined
  }
  const text = key.slice(2)
  switch (key[0]) {
    case 's':
      return text
    case 'n':
      return /^-?(0|[1-9][0-9]*)$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : undefined
    case 'b':
      return text === 'true' ? true : text === 'false' ? false : undefined
    default:
      return undefined
  }
}

/** Values of the field: a list for `multiple`, else one value or `null`. Anything else reads as empty. */
export function currentValues(value: unknown, multiple: boolean): OptionValue[] {
  if (multiple) {
    return Array.isArray(value) ? value.filter(isOptionValue) : []
  }
  return isOptionValue(value) ? [value] : []
}

/** `limit` the field asks for, within 1–100; 25 when absent or out of range. */
export function pageLimit(limit: unknown): number {
  return typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : 25
}

/** `minInputLength` of the field, as a count of code points; 0 when absent or invalid. */
export function minInput(min: unknown): number {
  return typeof min === 'number' && Number.isInteger(min) && min > 0 && min <= 255 ? min : 0
}

export type FieldOptionsResult =
  | { state: 'ready'; items: Option[]; hasMore: boolean; cursor?: string }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; status?: number }
  /** 429 (D50): the server's `{message}` (escaped text) and when the call may run again (epoch ms). */
  | { state: 'throttled'; message?: string; notBefore: number }

/** Loads one page of options. A refused target (D25) requests nothing. */
export async function loadFieldOptions(
  endpoint: unknown,
  name: unknown,
  request: OptionsRequest = {},
  options: GetJsonOptions = {},
): Promise<FieldOptionsResult> {
  const target = optionsTarget(endpoint, name, request)
  if (target === undefined) {
    return { state: 'error', reason: 'refused' }
  }
  const answer = await getJson(target, options)
  if (answer === 'network') {
    return { state: 'error', reason: 'network' }
  }
  if (answer.status === 401 || answer.status === 419) {
    return { state: 'expired', status: answer.status }
  }
  if (answer.status === 429) {
    return { state: 'throttled', message: throttleMessage(answer), notBefore: retryNotBefore(answer) ?? Date.now() }
  }
  if (answer.status !== 200) {
    return { state: 'error', reason: 'status', status: answer.status }
  }
  const parsed = answer.json ? readOptionsPage(answer.body, readFieldOption) : undefined
  return parsed === undefined ? { state: 'error', reason: 'invalid' } : { state: 'ready', ...parsed }
}
