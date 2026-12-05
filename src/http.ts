/**
 * Plain-JSON requests the renderer makes itself (not Inertia visits).
 *
 * D24: every plain-JSON call under `/_xk/` carries `X-Xitekit: 1`; the
 * server answers 400 without it. The renderer sends it on every plain call
 * it makes (the locale switch, lazy widgets), with `Accept: application/json`
 * and, when the host sets one, the Laravel-style `XSRF-TOKEN` cookie echoed
 * as `X-XSRF-TOKEN`. Inertia visits (`router.visit`) are unaffected.
 */

/** Name of the D24 request header. */
export const XITEKIT_HEADER = 'X-Xitekit'

export function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** Headers of a plain-JSON request: `Accept`, `X-Xitekit: 1`, and the XSRF token if any. */
export function xitekitHeaders(extra: Readonly<Record<string, string>> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
    [XITEKIT_HEADER]: '1',
  }
  const xsrf = readCookie('XSRF-TOKEN')
  if (xsrf) {
    headers['X-XSRF-TOKEN'] = xsrf
  }
  return headers
}

/** Answer of `getJson`: the status and the parsed body (`undefined` when it is not JSON). */
export interface JsonAnswer {
  status: number
  body: unknown
  /** The body parsed as JSON. */
  json: boolean
}

export interface GetJsonOptions {
  signal?: AbortSignal
  /** `fetch` to use; the global one by default. */
  fetch?: typeof fetch
}

/**
 * A plain-JSON `GET` the renderer makes itself (lazy widgets, async filter
 * options): same-origin with credentials, `Accept: application/json` and
 * `X-Xitekit: 1` (D24), no `X-Inertia`, and no redirect followed
 * (`redirect: "error"`: these endpoints never answer one, and a redirect
 * could lead anywhere). `target` must already be checked by the caller.
 * The body is parsed for a 200 and a 422 (the validation messages of D20)
 * only. Returns `"network"` when no answer arrived; throws only when
 * `signal` aborts.
 */
export async function getJson(target: string, options: GetJsonOptions = {}): Promise<JsonAnswer | 'network'> {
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
    return 'network'
  }
  // Only a 200 (the answer) and a 422 (validation messages, D20) carry a
  // body the renderer reads; other statuses are judged by the status alone.
  if (response.status !== 200 && response.status !== 422) {
    return { status: response.status, body: undefined, json: false }
  }
  try {
    return { status: response.status, body: JSON.parse(await response.text()) as unknown, json: true }
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return { status: response.status, body: undefined, json: false }
  }
}

export type PostJsonOptions = GetJsonOptions

/**
 * A plain-JSON `POST` the renderer makes itself (selection, bulk runs,
 * reorder, reveal): same-origin with credentials, the headers of
 * `xitekitHeaders` plus `Content-Type: application/json`, no redirect
 * followed. `target` must already be checked by the caller. The body is
 * parsed for 2xx, 422 and 429 answers (the run handle, the reveal value,
 * the validation messages, the throttle `{message}`). Returns `"network"`
 * when no answer arrived; throws only when `signal` aborts.
 */
export async function postJson(target: string, body: unknown, options: PostJsonOptions = {}): Promise<JsonAnswer | 'network'> {
  const request = options.fetch ?? fetch
  let response: Response
  try {
    response = await request(target, {
      method: 'POST',
      credentials: 'same-origin',
      redirect: 'error',
      headers: xitekitHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return 'network'
  }
  const readable = (response.status >= 200 && response.status < 300) || response.status === 422 || response.status === 429
  if (!readable) {
    return { status: response.status, body: undefined, json: false }
  }
  let text: string
  try {
    text = await response.text()
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return { status: response.status, body: undefined, json: false }
  }
  if (text === '') {
    return { status: response.status, body: undefined, json: false }
  }
  try {
    return { status: response.status, body: JSON.parse(text) as unknown, json: true }
  } catch {
    return { status: response.status, body: undefined, json: false }
  }
}
