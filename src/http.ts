/**
 * Plain-JSON requests the renderer makes itself (not Inertia visits).
 *
 * D24: every plain-JSON call under `/_xk/` carries `X-Xitekit: 1`; the
 * server answers 400 without it. The renderer sends it on every plain call
 * it makes (the locale switch, lazy widgets), with `Accept: application/json`
 * and, when the host sets one, the Laravel-style `XSRF-TOKEN` cookie echoed
 * as `X-XSRF-TOKEN`. Inertia visits (`router.visit`) are unaffected.
 */

import { asksForPassword, awaitPassword, navigationEpoch } from './passwordConfirm'

/** Name of the D24 request header. */
export const XITEKIT_HEADER = 'X-Xitekit'

function readCookie(name: string): string | undefined {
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
  /** The `Retry-After` of a 429 (D26, D50) or a 503, in whole seconds, when the header is a number of seconds. */
  retryAfter?: number
  /** `postJson`: a readable answer without a body (a 204, or an empty 2xx). */
  empty?: boolean
}

/** `Retry-After` as whole seconds (at least 1); `undefined` for an absent or unreadable header (an HTTP date included). */
export function readRetryAfter(value: string | null): number | undefined {
  if (value === null || !/^\s*\d{1,9}\s*$/.test(value)) {
    return undefined
  }
  return Math.max(1, Number(value.trim()))
}

/**
 * The `{message}` of a 429 answer (`common.schema.json#/$defs/errorBody`,
 * D50), plain text to show escaped; `undefined` for any other answer or a
 * body without a usable message.
 */
export function throttleMessage(answer: JsonAnswer | 'network'): string | undefined {
  return answer === 'network' || answer.status !== 429 ? undefined : answerMessage(answer)
}

/** The `{message}` of a read answer body (plain text, at most 4000 characters), whatever the status. */
export function answerMessage(answer: JsonAnswer | 'network'): string | undefined {
  if (answer === 'network' || typeof answer.body !== 'object' || answer.body === null || Array.isArray(answer.body)) {
    return undefined
  }
  const message = (answer.body as Record<string, unknown>).message
  return typeof message === 'string' && message.length <= 4000 && message.trim() !== '' ? message : undefined
}

/** What the renderer waits before it may call again after a 429 without `Retry-After`. */
const DEFAULT_RETRY_AFTER = 1

/**
 * When a call that answered 429 may run again (epoch milliseconds): now
 * plus `Retry-After` (D50: no retry before it has passed). `undefined` for
 * any other answer.
 */
export function retryNotBefore(answer: JsonAnswer | 'network', now = Date.now()): number | undefined {
  if (answer === 'network' || answer.status !== 429) {
    return undefined
  }
  return now + (answer.retryAfter ?? DEFAULT_RETRY_AFTER) * 1000
}

function answerOf(response: Response, body: unknown, json: boolean): JsonAnswer {
  const answer: JsonAnswer = { status: response.status, body, json }
  if (response.status === 429 || response.status === 503) {
    const retryAfter = readRetryAfter(response.headers.get('Retry-After'))
    if (retryAfter !== undefined) {
      answer.retryAfter = retryAfter
    }
  }
  return answer
}

/**
 * Send a call; when it is a prompting call (D253 item 7) and answers `423`
 * with `X-Xitekit-Confirm: password`, wait for the renderer's password
 * dialog and send it once more (`send` builds fresh headers, so a fresh
 * CSRF token). A cancelled or refused confirmation keeps the `423`; a
 * session that ended during the dialog answers its `401` or `419`. A second
 * `423` is a refusal without a new dialog.
 */
export async function sendConfirmed(send: () => Promise<Response>, prompt: boolean | undefined, signal: AbortSignal | undefined): Promise<Response> {
  if (prompt !== true) {
    return send()
  }
  const page = navigationEpoch()
  const trigger = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null
  const response = await send()
  if (!asksForPassword(response) || navigationEpoch() !== page) {
    return response
  }
  const outcome = await awaitPassword(signal, trigger)
  if (outcome.type === 'confirmed' && navigationEpoch() === page) {
    void response.body?.cancel().catch(() => undefined)
    return send()
  }
  if (outcome.type === 'expired') {
    return new Response(null, { status: outcome.status })
  }
  return response
}

export interface GetJsonOptions {
  /**
   * A call the user started by a click or a submit (D253 item 7): a `423`
   * asking for the password opens the renderer's dialog and the call is sent
   * once more after it. Never for background calls (polls, lazy widgets,
   * live validation, options, palette search).
   */
  prompt?: boolean
  signal?: AbortSignal
  /** Extra request headers (the D73 `X-Xitekit-Parent`); never `X-Xitekit`, which is always set. */
  headers?: Readonly<Record<string, string>>
  /** `fetch` to use; the global one by default. */
  fetch?: typeof fetch
  /** `no-store` for answers that must never come from or go into a browser cache (saved views, D246). */
  cache?: RequestCache
}

/**
 * A plain-JSON `GET` the renderer makes itself (lazy widgets, async filter
 * options): same-origin with credentials, `Accept: application/json` and
 * `X-Xitekit: 1` (D24), no `X-Inertia`, and no redirect followed
 * (`redirect: "error"`: these endpoints never answer one, and a redirect
 * could lead anywhere). `target` must already be checked by the caller.
 * The body is parsed for a 200, a 422 (the validation messages of D20) and
 * a 429 (`{message}`, with `Retry-After`, D50) only. Returns `"network"`
 * when no answer arrived; throws only when `signal` aborts.
 */
export async function getJson(target: string, options: GetJsonOptions = {}): Promise<JsonAnswer | 'network'> {
  const request = options.fetch ?? fetch
  let response: Response
  try {
    response = await sendConfirmed(
      () =>
        request(target, {
          method: 'GET',
          credentials: 'same-origin',
          redirect: 'error',
          headers: xitekitHeaders(options.headers),
          signal: options.signal,
          ...(options.cache === undefined ? {} : { cache: options.cache }),
        }),
      options.prompt,
      options.signal,
    )
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return 'network'
  }
  // Only a 200 (the answer), a 422 (validation messages, D20) and a 429
  // (`{message}`, D50) carry a body the renderer reads; other statuses are
  // judged by the status alone.
  if (response.status !== 200 && response.status !== 422 && response.status !== 423 && response.status !== 429) {
    return answerOf(response, undefined, false)
  }
  try {
    return answerOf(response, JSON.parse(await response.text()) as unknown, true)
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return answerOf(response, undefined, false)
  }
}

interface PostJsonOptions extends GetJsonOptions {
  /** `POST` by default; a modal form saves an existing record with `PUT` (or its `submit.method`, D59); a saved view is removed with `DELETE` (D246, sent without a body). */
  method?: 'POST' | 'PUT' | 'DELETE'
  /** More statuses whose body is read (a reorder shows the `{message}` of a 400, 403 or 404, D92, D93). */
  readStatuses?: readonly number[]
}

/**
 * A plain-JSON `POST` the renderer makes itself (selection, bulk runs,
 * reorder, reveal): same-origin with credentials, the headers of
 * `xitekitHeaders` plus `Content-Type: application/json`, no redirect
 * followed. `target` must already be checked by the caller. The body is
 * parsed for 2xx, 422 and 429 answers (the run handle, the reveal value,
 * the validation messages, the throttle `{message}`), and for a 409 (the
 * `conflictResponse` of a modal form save). Returns `"network"`
 * when no answer arrived; throws only when `signal` aborts.
 */
export async function postJson(target: string, body: unknown, options: PostJsonOptions = {}): Promise<JsonAnswer | 'network'> {
  const request = options.fetch ?? fetch
  let response: Response
  try {
    response = await sendConfirmed(
      () =>
        request(target, {
          method: options.method ?? 'POST',
          credentials: 'same-origin',
          redirect: 'error',
          headers: options.method === 'DELETE' ? xitekitHeaders(options.headers) : xitekitHeaders({ ...options.headers, 'Content-Type': 'application/json' }),
          ...(options.method === 'DELETE' ? {} : { body: JSON.stringify(body) }),
          signal: options.signal,
          ...(options.cache === undefined ? {} : { cache: options.cache }),
        }),
      options.prompt,
      options.signal,
    )
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return 'network'
  }
  // 409: a form save's `conflictResponse` (D59).
  const readable =
    (response.status >= 200 && response.status < 300) ||
    response.status === 409 ||
    response.status === 422 ||
    response.status === 423 ||
    response.status === 429 ||
    options.readStatuses?.includes(response.status) === true
  if (!readable) {
    return answerOf(response, undefined, false)
  }
  let text: string
  try {
    text = await response.text()
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return answerOf(response, undefined, false)
  }
  if (text === '') {
    return { ...answerOf(response, undefined, false), empty: true }
  }
  try {
    return answerOf(response, JSON.parse(text) as unknown, true)
  } catch {
    return answerOf(response, undefined, false)
  }
}

/**
 * A file download the renderer makes itself (a table export, D245): a `GET`
 * like `getJson` (same-origin with credentials, `X-Xitekit: 1`, no redirect
 * followed) with `cache: "no-store"` and the given `Accept`. Answers the raw
 * `Response` (the caller reads the file or the error body), or `"network"`
 * when no answer arrived. `target` must already be checked by the caller.
 */
export async function getFile(target: string, accept: string, options: Pick<GetJsonOptions, 'fetch' | 'signal' | 'prompt'> = {}): Promise<Response | 'network'> {
  const request = options.fetch ?? fetch
  try {
    return await sendConfirmed(
      () =>
        request(target, {
          method: 'GET',
          credentials: 'same-origin',
          redirect: 'error',
          cache: 'no-store',
          headers: xitekitHeaders({ Accept: accept }),
          signal: options.signal,
        }),
      options.prompt,
      options.signal,
    )
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return 'network'
  }
}
