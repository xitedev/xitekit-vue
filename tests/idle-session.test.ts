import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createIdleWatch, formatCountdown, shouldAnnounce, validIdleSettings, type IdleView } from '../src/layouts/idleSession'

/** D244 item 4: the idle-session warning's timing and calls. */

interface Call {
  method: string
  url: string
}

function server(answers: Array<{ status: number; body?: unknown }>) {
  const calls: Call[] = []
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ method: String(init.method), url })
    const next = answers.shift() ?? { status: 500 }
    return new Response(next.body === undefined ? '' : JSON.stringify(next.body), { status: next.status })
  }) as unknown as typeof globalThis.fetch
  return { fetch, calls }
}

function watch(fetch: typeof globalThis.fetch, hidden = () => false) {
  const views: IdleView[] = []
  const expired: number[] = []
  const watcher = createIdleWatch({
    settings: { idleSeconds: 1800, warnSeconds: 120 },
    endpoint: '/_xk/session',
    onExpired: (status) => expired.push(status),
    onChange: (view) => views.push(view),
    fetch,
    hidden,
  })
  return { watcher, views, expired }
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
  await vi.advanceTimersByTimeAsync(0)
}

describe('idle-session warning (D244)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-13T10:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('asks nothing before the warning time', async () => {
    const { fetch, calls } = server([])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 121) * 1000)
    expect(calls).toEqual([])
    watcher.stop()
  })

  it('checks the status before warning and stays quiet when another tab extended the session', async () => {
    const { fetch, calls } = server([{ status: 200, body: { remaining: 1500 } }])
    const { watcher, views } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(calls).toEqual([{ method: 'GET', url: '/_xk/session' }])
    expect(views.at(-1)?.phase).toBe('quiet')
    watcher.stop()
  })

  it('opens the warning when the server confirms the end is near, and stay extends it', async () => {
    const { fetch, calls } = server([
      { status: 200, body: { remaining: 118 } },
      { status: 200, body: { remaining: 1800 } },
    ])
    const { watcher, views } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(views.at(-1)).toMatchObject({ phase: 'warning', secondsLeft: 118 })
    await watcher.stay()
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST'])
    expect(watcher.view().phase).toBe('quiet')
  })

  it('hands over to session expiry on a 401 and never reloads by itself', async () => {
    const { fetch } = server([{ status: 401, body: { message: 'Unauthenticated.' } }])
    const { expired, views } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(expired).toEqual([401])
    expect(views.at(-1)?.phase).toBe('ended')
  })

  it('a 419 on stay ends the session too', async () => {
    const { fetch } = server([
      { status: 200, body: { remaining: 100 } },
      { status: 419 },
    ])
    const { watcher, expired } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    await watcher.stay()
    expect(expired).toEqual([419])
  })

  it('a failed stay keeps the dialog open', async () => {
    const { fetch } = server([
      { status: 200, body: { remaining: 100 } },
      { status: 500 },
    ])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    await watcher.stay()
    expect(watcher.view()).toMatchObject({ phase: 'warning', failed: true, staying: false })
    watcher.stop()
  })

  it('a page visit moves the deadline', async () => {
    const { fetch, calls } = server([])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync(1000 * 1000)
    watcher.touch()
    await vi.advanceTimersByTimeAsync(1000 * 1000)
    expect(calls).toEqual([])
    watcher.stop()
  })

  it('a hidden tab asks nothing until it is visible again', async () => {
    let hidden = true
    const { fetch, calls } = server([{ status: 200, body: { remaining: 60 } }])
    const { watcher } = watch(fetch, () => hidden)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(calls).toEqual([])
    hidden = false
    watcher.visible()
    await flush()
    expect(calls).toHaveLength(1)
    watcher.stop()
  })

  it('rechecks while warning and closes when another tab kept the session', async () => {
    const { fetch, calls } = server([
      { status: 200, body: { remaining: 110 } },
      { status: 200, body: { remaining: 1790 } },
    ])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(watcher.view().phase).toBe('warning')
    await vi.advanceTimersByTimeAsync(15_000)
    await flush()
    expect(calls).toHaveLength(2)
    expect(watcher.view().phase).toBe('quiet')
    watcher.stop()
  })

  it('formats the countdown and announces only at the marks', () => {
    expect(formatCountdown(119)).toBe('1:59')
    expect(formatCountdown(5)).toBe('0:05')
    const at = (secondsLeft: number): IdleView => ({ phase: 'warning', secondsLeft, staying: false, failed: false })
    expect(shouldAnnounce(undefined, at(120))).toBe(true)
    expect(shouldAnnounce(at(90), at(89))).toBe(false)
    expect(shouldAnnounce(at(61), at(60))).toBe(true)
    expect(shouldAnnounce(at(11), at(10))).toBe(true)
  })

  it('treats remaining 0 as ended', async () => {
    const { fetch } = server([{ status: 200, body: { remaining: 0 } }])
    const { expired } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    expect(expired).toEqual([401])
  })

  it('stops for good when the backend has no session endpoint', async () => {
    const { fetch, calls } = server([{ status: 404 }])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls).toHaveLength(1)
    expect(watcher.view().phase).toBe('quiet')
  })

  it('confirms a stay a few seconds later and warns again if a passive request undid it', async () => {
    const { fetch, calls } = server([
      { status: 200, body: { remaining: 100 } },
      { status: 200, body: { remaining: 1800 } },
      { status: 200, body: { remaining: 95 } },
    ])
    const { watcher } = watch(fetch)
    await vi.advanceTimersByTimeAsync((1800 - 120) * 1000)
    await flush()
    await watcher.stay()
    expect(watcher.view().phase).toBe('quiet')
    await vi.advanceTimersByTimeAsync(5_000)
    await flush()
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST', 'GET'])
    expect(watcher.view().phase).toBe('warning')
    watcher.stop()
  })

  it('refuses settings outside the contract', () => {
    expect(validIdleSettings({ idleSeconds: 1800 })).toBe(true)
    expect(validIdleSettings({ idleSeconds: 600 })).toBe(false)
    expect(validIdleSettings({ idleSeconds: 1800, warnSeconds: 900 })).toBe(false)
    expect(validIdleSettings({ idleSeconds: 1800.5 })).toBe(false)
    expect(validIdleSettings(undefined)).toBe(false)
  })
})
