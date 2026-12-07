import { getJson, retryNotBefore, throttleMessage, type GetJsonOptions } from '../http'
import { optionsTarget, type FilterChoice, type OptionsRequest } from './query'

/**
 * Choices of an `async_select` filter: `GET {endpoint}/options/{name}?search=&limit=&cursor=`
 * (`options.schema.json`, D13, D25), plain JSON with `X-Xitekit: 1` (D24).
 */
export type OptionsResult =
  | { state: 'ready'; items: FilterChoice[]; hasMore: boolean; cursor?: string }
  | { state: 'expired'; status: 401 | 419 }
  /** A refused URL (nothing was requested), another status, a network error or a bad body. */
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; status?: number }
  /** 429 (D50): the server's `{message}` (escaped text) and when the call may run again (epoch ms). */
  | { state: 'throttled'; message?: string; notBefore: number }

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const OPTION_KEYS = new Set(['value', 'label', 'description', 'disabled', 'depth', 'icon', 'color'])

/** `common.schema.json#/$defs/option`, as a URL value and a label. */
function choice(value: unknown): FilterChoice | undefined {
  if (!isRecord(value) || !Object.keys(value).every((key) => OPTION_KEYS.has(key)) || typeof value.label !== 'string') {
    return undefined
  }
  if (value.disabled !== undefined && typeof value.disabled !== 'boolean') {
    return undefined
  }
  const raw = value.value
  let text: string
  if (typeof raw === 'string') {
    text = raw
  } else if (typeof raw === 'number' && Number.isSafeInteger(raw)) {
    text = String(raw)
  } else if (typeof raw === 'boolean') {
    text = raw ? '1' : '0'
  } else {
    return undefined
  }
  return value.disabled === true ? { value: text, label: value.label, disabled: true } : { value: text, label: value.label }
}

/**
 * Reads an options answer: exactly `{items, hasMore, cursor?}`, each item
 * accepted by `read`. Anything else (an HTML login page, extra keys, an item
 * without a label) is refused as a whole.
 */
export function readOptionsPage<T>(body: unknown, read: (item: unknown) => T | undefined): { items: T[]; hasMore: boolean; cursor?: string } | undefined {
  if (
    !isRecord(body) ||
    !Object.keys(body).every((key) => key === 'items' || key === 'hasMore' || key === 'cursor') ||
    !Array.isArray(body.items) ||
    typeof body.hasMore !== 'boolean' ||
    !(body.cursor === undefined || body.cursor === null || (typeof body.cursor === 'string' && body.cursor.length <= 512))
  ) {
    return undefined
  }
  const items: T[] = []
  for (const item of body.items) {
    const parsed = read(item)
    if (parsed === undefined) {
      return undefined
    }
    items.push(parsed)
  }
  const result: { items: T[]; hasMore: boolean; cursor?: string } = { items, hasMore: body.hasMore }
  if (typeof body.cursor === 'string' && body.cursor !== '') {
    result.cursor = body.cursor
  }
  return result
}

/** An options answer of a filter: values as their URL form. */
export function readOptionsResponse(body: unknown): { items: FilterChoice[]; hasMore: boolean; cursor?: string } | undefined {
  return readOptionsPage(body, choice)
}

/**
 * Loads one page of choices of an async filter. The target is computed and
 * checked by `optionsTarget` (D25: `endpoint + "/options/" + name`, the whole
 * URL a `localHref`); a refused target requests nothing.
 */
export async function loadFilterOptions(
  endpoint: unknown,
  name: unknown,
  request: OptionsRequest = {},
  options: GetJsonOptions = {},
): Promise<OptionsResult> {
  // D94: a filter has no record, so its options never carry `key`.
  const target = optionsTarget(endpoint, name, { ...request, key: undefined })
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
  const parsed = answer.json ? readOptionsResponse(answer.body) : undefined
  return parsed === undefined ? { state: 'error', reason: 'invalid' } : { state: 'ready', ...parsed }
}
