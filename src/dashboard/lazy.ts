import { getJson, throttleMessage, type GetJsonOptions } from '../http'
import { widgetQueryTarget } from '../table/query'
import { normalizeErrors, type Table, type TableData } from '../spec'
import { isTableWidgetResponse } from './model'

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
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; retry: boolean; status?: number; messages?: string[] }

export interface LoadOptions extends GetJsonOptions {
  /**
   * Table parameters for a widget whose `features` switch controls on
   * (`queryPairs`). The whole URL, widget `url` plus query, is checked again
   * before the request (`widgetQueryTarget`).
   */
  query?: readonly (readonly [string, string])[]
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
  const answer = await getJson(target, options)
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
    const messages = Object.values(normalizeErrors(answer.json ? answer.body : undefined)).flat()
    return { state: 'error', reason: 'status', retry: false, status, messages }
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
