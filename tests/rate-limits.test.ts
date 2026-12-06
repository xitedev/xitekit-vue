// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadTableWidget } from '../src/dashboard/lazy.ts'
import { loadFieldOptions } from '../src/form/asyncSelect.ts'
import { getJson, postJson, readRetryAfter, retryNotBefore, throttleMessage } from '../src/http.ts'
import { LocaleSwitchError, switchLocale } from '../src/layouts/locale.ts'
import { loadFilterOptions } from '../src/table/options.ts'
import { fixture } from './helpers/fixtures.ts'

// D50: every rate-limited plain-JSON call under `/_xk/` answers 429 with
// `Retry-After` and `{message}`. The renderer shows the message as escaped
// text in that call's error state, never follows a `Location` and never
// retries the call by itself before `Retry-After` has passed.

const tooManyAttempts = fixture<{ message: string }>('common/defs/errorBody/valid/too-many-attempts.json')

function throttled(retryAfter: string | null = '30', body: unknown = tooManyAttempts): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Location: '/elsewhere' }
  if (retryAfter !== null) {
    headers['Retry-After'] = retryAfter
  }
  return new Response(JSON.stringify(body), { status: 429, headers })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('429 answers of plain-JSON calls (D50)', () => {
  it('reads Retry-After as whole seconds, at least 1; an HTTP date or junk is unknown', () => {
    expect(readRetryAfter('60')).toBe(60)
    expect(readRetryAfter(' 7 ')).toBe(7)
    expect(readRetryAfter('0')).toBe(1)
    expect(readRetryAfter(null)).toBeUndefined()
    expect(readRetryAfter('Wed, 21 Oct 2015 07:28:00 GMT')).toBeUndefined()
    expect(readRetryAfter('-1')).toBeUndefined()
    expect(readRetryAfter('1.5')).toBeUndefined()
  })

  it('getJson and postJson read the 429 body and Retry-After; the message is plain text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => throttled('60')))
    for (const answer of [await getJson('/_xk/x'), await postJson('/_xk/x', {})]) {
      expect(answer).toEqual({ status: 429, body: tooManyAttempts, json: true, retryAfter: 60 })
      expect(throttleMessage(answer)).toBe(tooManyAttempts.message)
      expect(retryNotBefore(answer, 1000)).toBe(61_000)
    }
  })

  it('a 429 without Retry-After or message still waits a second and has no text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => throttled(null, { message: ' ' })))
    const answer = await getJson('/_xk/x')
    expect(throttleMessage(answer)).toBeUndefined()
    expect(retryNotBefore(answer, 0)).toBe(1000)
    expect(throttleMessage({ status: 422, body: { message: 'x' }, json: true })).toBeUndefined()
    expect(throttleMessage('network')).toBeUndefined()
  })

  it('a lazy widget shows the message in its error state with a user retry', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => throttled('<b>9</b>', { message: 'Slow <b>down</b>.' })))
    expect(await loadTableWidget('/_xk/dashboard/admin.home/widgets/items')).toEqual({
      state: 'error',
      reason: 'status',
      retry: true,
      status: 429,
      messages: ['Slow <b>down</b>.'],
    })
  })

  it('table filter options and form field options are throttled until Retry-After', async () => {
    vi.useFakeTimers({ now: 5000 })
    vi.stubGlobal('fetch', vi.fn(async () => throttled('30')))
    expect(await loadFilterOptions('/_xk/table/items', 'brand_id')).toEqual({ state: 'throttled', message: tooManyAttempts.message, notBefore: 35_000 })
    expect(await loadFieldOptions('/_xk/form/items', 'brand_id')).toEqual({ state: 'throttled', message: tooManyAttempts.message, notBefore: 35_000 })
  })

  it('the locale switch fails with the message and does not reload', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => throttled('30')))
    const reload = vi.fn()
    const error = await switchLocale('/_xk/locale', 'uk', reload).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LocaleSwitchError)
    expect((error as LocaleSwitchError).status).toBe(429)
    expect((error as LocaleSwitchError).serverMessage).toBe(tooManyAttempts.message)
    expect(reload).not.toHaveBeenCalled()
  })

  it('the locale switch never follows a redirect, and reports a 401 by its status', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 401 }))
    vi.stubGlobal('fetch', fetch)
    const error = await switchLocale('/_xk/locale', 'uk', vi.fn()).catch((caught: unknown) => caught)
    expect((error as LocaleSwitchError).status).toBe(401)
    expect((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe('error')
  })
})
