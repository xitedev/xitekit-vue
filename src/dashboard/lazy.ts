import { getJson, retryNotBefore, throttleMessage, type GetJsonOptions, type JsonAnswer } from '../http'
import { safeWidgetUrl } from '../security/href'
import { widgetQueryTarget } from '../table/query'
import { normalizeErrors, type Table, type TableData } from '../spec'
import { isTableWidgetResponse } from './model'
import { isDeltaLabel } from './format'
import { readChartData, type ChartData, type ChartSpec } from '../chart/model'
import { widgetSlot } from '../chart/refresh'

/**
 * Outcome of a lazy table widget load (docs/dashboard.md, "Lazy widget
 * transport"):
 * - `ready`: 200 with a valid `{table, data}`;
 * - `forbidden` (403) and `not_found` (404): shown in place of the widget;
 * - `expired` (401, 419): handed to the app's session-expiry handling;
 * - `error`: a refused URL (nothing was requested), 400 (missing header),
 *   5xx and other statuses, a network error, or a body that is not a
 *   `tableWidgetResponse`. `retry` says whether trying again can help.
 *   A 422 (a table query the server refuses, D20) carries its `messages`
 *   (one list, `normalizeErrors` of the body) and no retry: the same query
 *   gets the same answer. A 429 (D50) carries the server's `{message}` as
 *   its `messages` and a retry the user may start (the renderer never
 *   retries it by itself).
 */
export type LazyWidgetResult =
  | { state: 'ready'; table: Table; data: TableData }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; retry: boolean; status?: number; messages?: string[]; fields?: string[] }

export interface LoadOptions extends GetJsonOptions {
  /**
   * Table parameters for a widget whose `features` switch controls on
   * (`queryPairs`). The whole URL, widget `url` plus query, is checked again
   * before the request (`widgetQueryTarget`).
   */
  query?: readonly (readonly [string, string])[]
}

/** A widget request that hangs gives its slot back after this long (and counts as a network error). */
export const WIDGET_REQUEST_TIMEOUT_MS = 30_000

/**
 * `getJson` for a lazy widget, inside one of the page's widget request
 * slots (D78: at most four in flight, first loads ahead of refreshes) and
 * with a timeout. Throws only when the caller's `signal` aborts.
 */
async function widgetJson(target: string, options: GetJsonOptions, refresh = false): Promise<JsonAnswer | 'network'> {
  const release = await widgetSlot(!refresh, options.signal)
  const controller = new AbortController()
  const forward = () => controller.abort(options.signal?.reason)
  options.signal?.addEventListener('abort', forward, { once: true })
  const timer = setTimeout(() => controller.abort(), WIDGET_REQUEST_TIMEOUT_MS)
  // Settles on abort even when the fetch in use ignores its signal, so the slot always comes back.
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })
  })
  aborted.catch(() => {})
  try {
    return await Promise.race([getJson(target, { ...options, signal: controller.signal }), aborted])
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return 'network'
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', forward)
    release()
  }
}

/**
 * Loads a lazy table widget: `GET {url}` as plain JSON, same-origin with
 * credentials, with `Accept: application/json` and `X-Xitekit: 1` (D24),
 * no `X-Inertia`. The URL must be a spec `widgetUrl` (an `endpoint` under
 * `/_xk/`, also a `localHref`), and with a query the whole URL must be a
 * `localHref`; otherwise nothing is requested. Redirects are not followed:
 * the lazy transport never answers with one, and a redirect could lead
 * anywhere. Throws only when `signal` aborts.
 */
export async function loadTableWidget(url: unknown, options: LoadOptions = {}): Promise<LazyWidgetResult> {
  const target = widgetQueryTarget(url, options.query ?? [])
  if (target === undefined) {
    return { state: 'error', reason: 'refused', retry: false }
  }
  const answer = await widgetJson(target, options)
  if (answer === 'network') {
    return { state: 'error', reason: 'network', retry: true }
  }
  const status = answer.status
  if (status === 403) {
    return { state: 'forbidden' }
  }
  if (status === 404) {
    return { state: 'not_found' }
  }
  if (status === 401 || status === 419) {
    return { state: 'expired', status }
  }
  if (status === 422) {
    const errors = normalizeErrors(answer.json ? answer.body : undefined)
    return { state: 'error', reason: 'status', retry: false, status, messages: Object.values(errors).flat(), fields: Object.keys(errors) }
  }
  if (status === 429) {
    const message = throttleMessage(answer)
    return { state: 'error', reason: 'status', retry: true, status, messages: message === undefined ? [] : [message] }
  }
  if (status !== 200) {
    // 400 means the request lacked X-Xitekit (or the server rejects it);
    // trying again sends the same request, but a proxy may answer 400 too.
    return { state: 'error', reason: 'status', retry: true, status }
  }
  if (!answer.json || !isTableWidgetResponse(answer.body)) {
    return { state: 'error', reason: 'invalid', retry: true }
  }
  return { state: 'ready', table: answer.body.table, data: answer.body.data }
}

/**
 * Outcome of a lazy stat load (D56): `ready` with the value part of the
 * stat (`statWidgetResponse`), or the states of a lazy table widget. A 429
 * (D50) carries its `{message}` and when the user may retry (`notBefore`);
 * a 503 with `Retry-After` on a refresh carries `notBefore` too. `refresh` loads queue
 * behind first loads in the page's widget slots (D110).
 */
export type LazyStatResult =
  | { state: 'ready'; part: { valueType?: string; value: unknown; delta?: unknown } }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; status?: number; message?: string; notBefore?: number }

/**
 * Loads a lazy stat (D56): `GET {url}` as plain JSON with `X-Xitekit: 1`
 * (D24), no query, no redirect followed. The URL must be a spec `widgetUrl`;
 * otherwise nothing is requested. The answer must be exactly `{valueType?,
 * value, delta?}` with the widget's own `valueType` (present exactly when
 * the widget has one); anything else is the error state. Throws only when
 * `signal` aborts.
 */
export async function loadStatWidget(
  url: unknown,
  valueType: string | undefined,
  options: GetJsonOptions & { refresh?: boolean } = {},
): Promise<LazyStatResult> {
  const target = safeWidgetUrl(url)
  if (target === undefined) {
    return { state: 'error', reason: 'refused' }
  }
  const { refresh, ...rest } = options
  const answer = await widgetJson(target, rest, refresh)
  if (answer === 'network') {
    return { state: 'error', reason: 'network' }
  }
  switch (answer.status) {
    case 200:
      break
    case 403:
      return { state: 'forbidden' }
    case 404:
      return { state: 'not_found' }
    case 401:
    case 419:
      return { state: 'expired', status: answer.status }
    case 429:
      return { state: 'error', reason: 'status', status: 429, message: throttleMessage(answer), notBefore: retryNotBefore(answer) }
    default:
      // A 503 may carry `Retry-After` too; a live refresh waits for it (D110).
      // A first load keeps D56's retry, which only a 429 holds back.
      return answer.retryAfter === undefined || refresh !== true
        ? { state: 'error', reason: 'status', status: answer.status }
        : { state: 'error', reason: 'status', status: answer.status, notBefore: Date.now() + answer.retryAfter * 1000 }
  }
  const body = answer.json ? answer.body : undefined
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { state: 'error', reason: 'invalid' }
  }
  const record = body as Record<string, unknown>
  const keys = Object.keys(record)
  if (!keys.includes('value') || record.valueType !== valueType) {
    return { state: 'error', reason: 'invalid' }
  }
  const part: { valueType?: string; value: unknown; delta?: unknown } = { value: record.value }
  if (valueType !== undefined) {
    part.valueType = valueType
  }
  if (record.delta !== undefined) {
    // A malformed comparison period (D64) refuses the answer; other invalid
    // deltas are only hidden, as on embedded stats.
    const label = typeof record.delta === 'object' && record.delta !== null ? (record.delta as Record<string, unknown>).label : undefined
    if (label !== undefined && !isDeltaLabel(label)) {
      return { state: 'error', reason: 'invalid' }
    }
    part.delta = record.delta
  }
  return { state: 'ready', part }
}

/**
 * Outcome of a lazy chart load (D78): `ready` with data checked against the
 * widget's kind and `xType`, or the states of a lazy stat. `retryAfter`
 * (seconds) comes from a 429 or 503.
 */
export type LazyChartResult =
  | { state: 'ready'; data: ChartData }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; status?: number; message?: string; retryAfter?: number }

/**
 * Loads a lazy chart (D78): transport as a lazy stat (D56). The answer is
 * exactly `chartData` and must fit the widget's `chart` and `xType`;
 * anything else is the error state. Throws only when `signal` aborts.
 */
export async function loadChartWidget(
  url: unknown,
  spec: Pick<ChartSpec, 'kind' | 'xType'>,
  options: GetJsonOptions & { refresh?: boolean } = {},
): Promise<LazyChartResult> {
  const target = safeWidgetUrl(url)
  if (target === undefined) {
    return { state: 'error', reason: 'refused' }
  }
  const { refresh, ...rest } = options
  const answer = await widgetJson(target, rest, refresh)
  if (answer === 'network') {
    return { state: 'error', reason: 'network' }
  }
  switch (answer.status) {
    case 200: {
      const data = answer.json ? readChartData(answer.body, spec) : undefined
      return data === undefined ? { state: 'error', reason: 'invalid' } : { state: 'ready', data }
    }
    case 403:
      return { state: 'forbidden' }
    case 404:
      return { state: 'not_found' }
    case 401:
    case 419:
      return { state: 'expired', status: answer.status }
    default: {
      const result: LazyChartResult = { state: 'error', reason: 'status', status: answer.status }
      if (answer.status === 429) {
        result.message = throttleMessage(answer)
      }
      if (answer.retryAfter !== undefined) {
        result.retryAfter = answer.retryAfter
      }
      return result
    }
  }
}

/**
 * Outcome of a lazy list or progress load (D119): `ready` with the answer
 * as `read` takes it, or the states of a lazy stat.
 */
export type LazyPartResult<T> =
  | { state: 'ready'; part: T }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; status?: number; message?: string; notBefore?: number }

/**
 * Loads a lazy list or progress widget (D119): transport as a lazy stat
 * (D56, D110). `read` takes the body (unknown keys ignored, D115) or
 * refuses it; a refused body is the error state. Throws only when `signal`
 * aborts.
 */
export async function loadPartWidget<T>(
  url: unknown,
  read: (body: unknown) => T | undefined,
  options: GetJsonOptions & { refresh?: boolean } = {},
): Promise<LazyPartResult<T>> {
  const target = safeWidgetUrl(url)
  if (target === undefined) {
    return { state: 'error', reason: 'refused' }
  }
  const { refresh, ...rest } = options
  const answer = await widgetJson(target, rest, refresh)
  if (answer === 'network') {
    return { state: 'error', reason: 'network' }
  }
  switch (answer.status) {
    case 200: {
      const part = answer.json ? read(answer.body) : undefined
      return part === undefined ? { state: 'error', reason: 'invalid' } : { state: 'ready', part }
    }
    case 403:
      return { state: 'forbidden' }
    case 404:
      return { state: 'not_found' }
    case 401:
    case 419:
      return { state: 'expired', status: answer.status }
    case 429:
      return { state: 'error', reason: 'status', status: 429, message: throttleMessage(answer), notBefore: retryNotBefore(answer) }
    default:
      return answer.retryAfter === undefined || refresh !== true
        ? { state: 'error', reason: 'status', status: answer.status }
        : { state: 'error', reason: 'status', status: answer.status, notBefore: Date.now() + answer.retryAfter * 1000 }
  }
}
