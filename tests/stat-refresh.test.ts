// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps, type Xitekit } from '../src/index.ts'
import { stopChartRefreshes, validRefreshMs } from '../src/chart/refresh'
import { appShared, dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const app = appShared<SharedProps>()
const LIVE = fixture<Record<string, unknown>>('dashboard/defs/stat/valid/lazy-live.json')
const URL = LIVE.url as string
const EVERY = LIVE.refreshMs as number

type Answer = () => Response | Promise<Response>
let calls: string[] = []
let mounted: Mounted | undefined

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

function stubFetch(answer: Answer): void {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      calls.push(url)
      return answer()
    }),
  )
}

async function render(widget: Record<string, unknown> = LIVE, xk: SharedProps = app, xitekit: Xitekit = createXitekit()): Promise<Mounted> {
  // The page's own URL, as in a browser: the first Inertia `navigate` is then no visit elsewhere.
  window.history.replaceState(null, '', '/admin')
  mounted = await mount(XitekitPage, { schema: { $v: 1, kind: 'dashboard', id: 'live', widgets: [widget] }, xk, errors: {} }, xitekit, '/admin')
  await flush(10)
  return mounted
}

function stat(): HTMLElement {
  return mounted!.root.querySelector<HTMLElement>(`[data-xk-widget="${String(LIVE.id)}"]`)!
}
function value(): string | undefined {
  return stat().querySelector('[data-xk="stat-value"]')?.textContent?.trim()
}
function stale(): boolean {
  return stat().querySelector('[data-xk="stat-stale"]') !== null
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function wait(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms)
  await flush()
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  stopChartRefreshes()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setVisibility('visible')
})

describe('live lazy stats (D110)', () => {
  it('accepts refreshMs only as the spec bounds it', () => {
    expect([15_000, 30_000, 3_600_000].map(validRefreshMs)).toEqual([15_000, 30_000, 3_600_000])
    expect([14_999, 3_600_001, 30_000.5, '30000', undefined].map(validRefreshMs)).toEqual([undefined, undefined, undefined, undefined, undefined])
  })

  it('refreshes every refreshMs, keeps a stale value on failure with backoff and Retry-After, and stops on 403', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(200, { value: 3 })
    stubFetch(() => answer())
    await render()
    expect(calls).toEqual([URL])
    expect(value()).toBe('3')

    answer = () => json(200, { value: 5 })
    await wait(EVERY)
    expect(calls).toHaveLength(2)
    expect(value()).toBe('5')

    answer = () => json(503, {}, { 'Retry-After': '120' })
    await wait(EVERY)
    expect(calls).toHaveLength(3)
    expect(value()).toBe('5')
    expect(stale()).toBe(true)
    expect(stat().querySelector('[data-xk="stat-stale"]')?.textContent).toContain(en['ui.dashboard.stale'])
    // Stale is not a failure state: no retry control, no alert, no announcement.
    expect(stat().querySelector('[data-xk="stat-retry"]')).toBeNull()
    expect(stat().querySelector('[role="alert"], [aria-live]')).toBeNull()
    // Backoff is 60 s, but never before Retry-After (120 s).
    await wait(100_000)
    expect(calls).toHaveLength(3)
    answer = () => json(403, {})
    await wait(25_000)
    expect(calls).toHaveLength(4)
    expect(stat().querySelector('[data-xk="stat-state"]')?.getAttribute('data-xk-state')).toBe('forbidden')
    expect(value()).toBeUndefined()
    expect(stale()).toBe(false)
    await wait(3_600_000)
    expect(calls).toHaveLength(4)
  })

  it('keeps the value stale on an answer that does not fit and hides a 429 message', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(200, { value: 9 })
    stubFetch(() => answer())
    await render()
    answer = () => json(200, { valueType: 'text', value: 'nine' })
    await wait(EVERY)
    expect(value()).toBe('9')
    expect(stale()).toBe(true)
    answer = () => json(429, { message: 'Slow down.' }, { 'Retry-After': '5' })
    await wait(2 * EVERY)
    expect(calls).toHaveLength(3)
    expect(value()).toBe('9')
    expect(stat().textContent).not.toContain('Slow down.')
    answer = () => json(200, { value: 10 })
    await wait(4 * EVERY)
    expect(value()).toBe('10')
    expect(stale()).toBe(false)
  })

  it('starts no timer when the first load fails; the timer starts after a successful retry', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(500, {})
    stubFetch(() => answer())
    await render()
    expect(stat().querySelector('[data-xk="stat-state"]')?.getAttribute('data-xk-state')).toBe('error')
    await wait(10 * EVERY)
    expect(calls).toHaveLength(1)
    answer = () => json(200, { value: 1 })
    stat().querySelector<HTMLButtonElement>('[data-xk="stat-retry"]')!.click()
    await flush(10)
    expect(value()).toBe('1')
    await wait(EVERY)
    expect(calls).toHaveLength(3)
  })

  it('pauses while the page is hidden and resumes with one request', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, { value: 1 }))
    await render()
    setVisibility('hidden')
    await wait(10 * EVERY)
    expect(calls).toHaveLength(1)
    setVisibility('visible')
    await flush()
    expect(calls).toHaveLength(2)
  })

  it('drops the value and hands 401 to the session-expiry handling, then stops', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let status = 200
    stubFetch(() => json(status, status === 200 ? { value: 4 } : {}))
    const onSessionExpired = vi.fn()
    await render(LIVE, app, createXitekit({ onSessionExpired }))
    status = 401
    await wait(EVERY)
    expect(onSessionExpired).toHaveBeenCalledWith(401)
    expect(value()).toBeUndefined()
    await wait(10 * EVERY)
    expect(calls).toHaveLength(2)
  })

  it('never refreshes outside the app layout, with an invalid refreshMs, or after sign-out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, { value: 1 }))
    await render(LIVE, { ...app, layout: { ...app.layout!, kind: 'guest' } })
    await wait(10 * EVERY)
    expect(calls).toHaveLength(1)
    mounted!.unmount()

    stubFetch(() => json(200, { value: 1 }))
    await render({ ...LIVE, refreshMs: 1000 })
    await wait(10 * EVERY)
    expect(calls).toHaveLength(0)
    mounted!.unmount()

    stubFetch(() => json(200, { value: 1 }))
    await render()
    stopChartRefreshes()
    await wait(10 * EVERY)
    expect(calls).toHaveLength(1)
  })

  it.each(fixtureDir<Record<string, unknown>>('dashboard/defs/stat/invalid').filter(([path]) => path.includes('/refresh-')))(
    'fails closed on %s: no request, no value',
    async (_path, widget) => {
      vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
      stubFetch(() => json(200, { value: 1 }))
      mounted = await mount(XitekitPage, { schema: { $v: 1, kind: 'dashboard', id: 'live', widgets: [widget] }, xk: app, errors: {} }, createXitekit(), '/admin')
      await flush(10)
      await wait(3_600_000)
      expect(calls).toEqual([])
      const shown = mounted.root.querySelector(`[data-xk-widget="${String(widget.id)}"] [data-xk="stat-value"]`)
      expect(shown?.textContent?.trim()).toBe('—')
    },
  )

  it('drops the value on 404 and keeps it stale on a network error', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(200, { value: 2 })
    stubFetch(() => answer())
    await render()
    answer = () => Promise.reject(new TypeError('offline'))
    await wait(EVERY)
    expect(value()).toBe('2')
    expect(stale()).toBe(true)
    answer = () => json(404, {})
    await wait(2 * EVERY)
    expect(stat().querySelector('[data-xk="stat-state"]')?.getAttribute('data-xk-state')).toBe('not_found')
    expect(value()).toBeUndefined()
    await wait(3_600_000)
    expect(calls).toHaveLength(3)
  })

  it('offers no retry after 419 on a refresh, so polling cannot resume', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let status = 200
    stubFetch(() => json(status, status === 200 ? { value: 4 } : {}))
    const onSessionExpired = vi.fn()
    await render(LIVE, app, createXitekit({ onSessionExpired }))
    status = 419
    await wait(EVERY)
    expect(onSessionExpired).toHaveBeenCalledWith(419)
    expect(value()).toBeUndefined()
    expect(stat().querySelector('[data-xk="stat-retry"]')).toBeNull()
  })

  it('keeps the manual retry of a first load that got 503 with Retry-After', async () => {
    let answer: Answer = () => json(503, {}, { 'Retry-After': '600' })
    stubFetch(() => answer())
    await render()
    answer = () => json(200, { value: 8 })
    stat().querySelector<HTMLButtonElement>('[data-xk="stat-retry"]')!.click()
    await flush(10)
    expect(value()).toBe('8')
  })

  it('starts afresh for another user and drops what the previous one saw', async () => {
    const { router } = await import('@inertiajs/vue3')
    stubFetch(() => json(200, { value: 6 }))
    await render()
    expect(value()).toBe('6')
    const pending: ((response: Response) => void)[] = []
    stubFetch(() => new Promise<Response>((resolve) => pending.push(resolve)))
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: { ...app, user: { ...(app.user as object), id: 99, name: 'Other' } } }) } as never)
    await flush(10)
    expect(value()).toBeUndefined()
    expect(stat().querySelector('[data-xk="stat-loading"]')).not.toBeNull()
    pending.shift()!(json(200, { value: 1 }))
    await flush(10)
    expect(value()).toBe('1')
  })

  it('stops polling on unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, { value: 1 }))
    await render()
    mounted!.unmount()
    mounted = undefined
    await wait(10 * EVERY)
    expect(calls).toHaveLength(1)
  })

  it('refreshes a live stat in a detail page (detail/valid/widgets-live-stat.json)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, { value: 1 }))
    window.history.replaceState(null, '', '/admin')
    mounted = await mount(XitekitPage, { schema: fixture('detail/valid/widgets-live-stat.json'), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    const first = calls.length
    expect(first).toBeGreaterThan(0)
    await wait(3_600_000)
    expect(calls.length).toBeGreaterThan(first)
  })

  it('a lazy stat without refreshMs still loads once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, { value: 1 }))
    const once = { ...LIVE }
    delete once.refreshMs
    await render(once)
    await wait(3_600_000)
    expect(calls).toHaveLength(1)
  })
})
