import { xitekitHeaders } from '../http'
import { safeWidgetUrl } from '../security/href'
import type { Table, TableData } from '../spec'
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
 */
export type LazyWidgetResult =
  | { state: 'ready'; table: Table; data: TableData }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'error'; reason: 'refused' | 'status' | 'network' | 'invalid'; retry: boolean; status?: number }

export interface LoadOptions {
  signal?: AbortSignal
  /** `fetch` to use; the global one by default. */
  fetch?: typeof fetch
}

/**
 * Loads a lazy table widget: `GET {url}` as plain JSON, same-origin with
 * credentials, with `Accept: application/json` and `X-Xitekit: 1` (D24),
 * no `X-Inertia`. The URL must be a spec `widgetUrl` (an `endpoint` under
 * `/_xk/`, also a `localHref`); otherwise nothing is requested. Redirects
 * are not followed: the lazy transport never answers with one, and a
 * redirect could lead anywhere. Throws only when `signal` aborts.
 */
export async function loadTableWidget(url: unknown, options: LoadOptions = {}): Promise<LazyWidgetResult> {
  const target = safeWidgetUrl(url)
  if (target === undefined) {
    return { state: 'error', reason: 'refused', retry: false }
  }
  const request = options.fetch ?? fetch
  let response: Response
  try {
    response = await request(target, {
      method: 'GET',
      credentials: 'same-origin',
      redirect: 'error',
      headers: xitekitHeaders(),
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return { state: 'error', reason: 'network', retry: true }
  }
  const status = response.status
  if (status === 403) {
    return { state: 'forbidden' }
  }
  if (status === 404) {
    return { state: 'not_found' }
  }
  if (status === 401 || status === 419) {
    return { state: 'expired', status }
  }
  if (status !== 200) {
    // 400 means the request lacked X-Xitekit (or the server rejects it);
    // trying again sends the same request, but a proxy may answer 400 too.
    return { state: 'error', reason: 'status', retry: true, status }
  }
  let body: unknown
  try {
    body = JSON.parse(await response.text())
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return { state: 'error', reason: 'invalid', retry: true }
  }
  if (!isTableWidgetResponse(body)) {
    return { state: 'error', reason: 'invalid', retry: true }
  }
  return { state: 'ready', table: body.table, data: body.data }
}
