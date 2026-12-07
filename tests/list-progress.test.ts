// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps, type Xitekit } from '../src/index.ts'
import { stopChartRefreshes } from '../src/chart/refresh'
import { widgetSpan } from '../src/dashboard/model'
import { readListItems, readProgress } from '../src/dashboard/listProgress'
import { appShared, dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

/** List and progress widgets (D119), embedded, lazy and live (D110). */

type Json = Record<string, unknown>
type Answer = () => Response | Promise<Response>

const en = dictionary('en')
const app = appShared<SharedProps>()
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

async function render(widget: Json, xk: SharedProps = app, xitekit: Xitekit = createXitekit()): Promise<HTMLElement> {
  window.history.replaceState(null, '', '/admin')
  mounted = await mount(XitekitPage, { schema: { $v: 1, kind: 'dashboard', id: 'lp', widgets: [widget] }, xk, errors: {} }, xitekit, '/admin')
  await flush(10)
  return mounted.root.querySelector<HTMLElement>(`[data-xk="${String(widget.type)}-widget"]`)!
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
})

const ERROR_LISTS = ['empty-label', 'items-and-url', 'no-source', 'no-title', 'refresh-without-url', 'too-many-items']

describe('list widget (D119)', () => {
  it('covers ceil(cols / 4) columns without span, like a stat', () => {
    expect(widgetSpan({ type: 'list' }, 12)).toBe(3)
    expect(widgetSpan({ type: 'progress' }, 6)).toBe(2)
  })

  it.each(fixtureDir('dashboard/defs/list/valid').filter(([path]) => !path.includes('lazy')))('renders %s', async (_path, widget) => {
    stubFetch(() => json(404, {}))
    const view = await render(widget)
    expect(view.getAttribute('data-xk-state')).toBeNull()
    const items = widget.items as Json[]
    expect(view.querySelectorAll('[data-xk="list-item"]')).toHaveLength(items.length)
    if (items.length === 0) {
      expect(view.querySelector('[data-xk="list-empty"]')?.textContent?.trim()).toBe(en['ui.dashboard.list_empty'])
    }
    expect(view.querySelector('h3')?.textContent?.trim()).toBe(widget.title)
    expect(view.getAttribute('aria-labelledby')).toBe(view.querySelector('h3')?.id)
    expect(calls).toEqual([])
  })

  it.each(fixtureDir('dashboard/defs/list/invalid'))('never shows an unsafe link or a masked value for %s', async (path, widget) => {
    stubFetch(() => json(404, {}))
    const view = await render(widget)
    expect(view.querySelector('a[href^="http"], a[href^="//"]')).toBeNull()
    if (ERROR_LISTS.some((name) => path.endsWith(`${name}.json`))) {
      expect(view.getAttribute('data-xk-state'), path).toBe('error')
      expect(view.querySelectorAll('[data-xk="list-item"]')).toHaveLength(0)
    }
    if (path.endsWith('masked-item.json')) {
      expect(view.querySelector('[data-xk="list-value"]')?.textContent).toBe('—')
    }
  })

  it('reads item values under the stat rules and drops a link next to a link value', () => {
    const items = readListItems(
      [
        { label: 'A', value: 3 },
        { label: 'B', valueType: 'badge', value: { text: 'New', color: 'success' }, href: '/x' },
        { label: 'C', valueType: 'link', value: { label: 'Open', href: '/c' }, href: '/other' },
        { label: 'D', valueType: 'stars', value: 4 },
      ],
      'en',
    )!
    expect(items.map((item) => item.value?.kind)).toEqual(['figure', 'badge', 'invalid', 'unsupported'])
    expect(items[1]!.href).toBe('/x')
    expect(items[2]!.href).toBeUndefined()
    expect(readListItems([{ label: '' }], 'en')).toBeUndefined()
  })

  it('loads a lazy list, refreshes it, keeps it stale on failure and drops it on 403', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const widget = fixture('dashboard/defs/list/valid/lazy-live.json')
    let answer: Answer = () => json(200, { items: [{ label: 'First' }], later: true })
    stubFetch(() => answer())
    let view = await render(widget)
    expect(calls).toEqual([widget.url])
    expect(view.textContent).toContain('First')
    answer = () => json(200, { items: [{ label: 'Second' }] })
    await wait(widget.refreshMs as number)
    view = mounted!.root.querySelector('[data-xk="list-widget"]')!
    expect(view.textContent).toContain('Second')
    answer = () => json(200, { items: 'broken' })
    await wait(widget.refreshMs as number)
    expect(view.textContent).toContain('Second')
    expect(view.querySelector('[data-xk="widget-stale"]')?.textContent).toContain(en['ui.dashboard.stale'])
    answer = () => json(403, {})
    await wait(10 * (widget.refreshMs as number))
    expect(view.getAttribute('data-xk-state')).toBe('forbidden')
    expect(view.textContent).not.toContain('Second')
    const count = calls.length
    await wait(3_600_000)
    expect(calls).toHaveLength(count)
  })

  it.each([401, 419])('hands %i on a first load and on a refresh to session expiry and stops', async (status) => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const widget = fixture('dashboard/defs/list/valid/lazy-live.json')
    const every = widget.refreshMs as number
    for (const failFirst of [true, false]) {
      const expired = vi.fn()
      let answer: Answer = () => (failFirst ? json(status, {}) : json(200, { items: [{ label: 'One' }] }))
      stubFetch(() => answer())
      const view = await render(widget, app, createXitekit({ onSessionExpired: expired }))
      if (!failFirst) {
        answer = () => json(status, {})
        await wait(every)
      }
      expect(expired).toHaveBeenCalledWith(status)
      expect(view.getAttribute('data-xk-state')).toBe('error')
      expect(view.textContent).not.toContain('One')
      expect(view.querySelector('[data-xk="widget-retry"]')).toBeNull()
      const count = calls.length
      await wait(10 * every)
      expect(calls).toHaveLength(count)
      mounted!.unmount()
      mounted = undefined
    }
  })

  it('does not refresh outside the app layout and pauses while the page is hidden', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const widget = fixture('dashboard/defs/list/valid/lazy-live.json')
    const every = widget.refreshMs as number
    stubFetch(() => json(200, { items: [{ label: 'One' }] }))
    await render(widget, { ...app, layout: { kind: 'guest' } } as SharedProps)
    await wait(3 * every)
    expect(calls).toHaveLength(1)
    mounted!.unmount()
    mounted = undefined
    stubFetch(() => json(200, { items: [{ label: 'One' }] }))
    await render(widget)
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    await wait(3 * every)
    expect(calls).toHaveLength(1)
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(calls).toHaveLength(2)
    mounted!.unmount()
    mounted = undefined
    expect(calls).toHaveLength(2)
    await wait(3 * every)
    expect(calls).toHaveLength(2)
  })

  it('requests nothing for a lazy list without a title', async () => {
    stubFetch(() => json(200, { items: [] }))
    const view = await render({ type: 'list', id: 'l', url: '/_xk/widgets/l', refreshMs: 15000 })
    expect(view.getAttribute('data-xk-state')).toBe('error')
    expect(calls).toEqual([])
  })

  it.each(fixtureDir('dashboard/defs/listWidgetResponse/invalid'))('reads the answer %s only when it breaks no known rule', async (path, body) => {
    const widget = fixture('dashboard/defs/list/valid/lazy-live.json')
    stubFetch(() => json(200, body))
    const view = await render(widget)
    // extra-key: ignored (D115); money-scale: shown as the stat rules format it.
    expect(view.getAttribute('data-xk-state'), path).toBeNull()
  })
})

describe('progress widget (D119)', () => {
  it.each(fixtureDir('dashboard/defs/progress/valid').filter(([path]) => !path.includes('lazy')))('renders %s as an accessible progressbar', async (_path, widget) => {
    stubFetch(() => json(404, {}))
    const view = await render(widget)
    const bar = view.querySelector('[role="progressbar"]')!
    expect(bar).not.toBeNull()
    expect(bar.getAttribute('aria-valuemin')).toBe('0')
    expect(bar.getAttribute('aria-valuemax')).toBe(String(Number(widget.max)))
    expect(bar.getAttribute('aria-valuenow')).toBe(String(Number(widget.value)))
    const reading = view.querySelector('[data-xk="progress-reading"]')?.textContent?.trim()
    expect(bar.getAttribute('aria-valuetext')).toBe(reading)
    expect(document.getElementById(bar.getAttribute('aria-labelledby')!)?.textContent?.trim()).toBe(widget.label)
    if (widget.valueText !== undefined) {
      expect(reading).toBe(widget.valueText)
    }
  })

  it.each(fixtureDir('dashboard/defs/progress/invalid').filter(([path]) => !path.endsWith('lazy-with-tone.json')))('shows the error state for %s', async (_path, widget) => {
    stubFetch(() => json(404, {}))
    const view = await render(widget)
    expect(view.getAttribute('data-xk-state')).toBe('error')
    expect(view.querySelector('[role="progressbar"]')).toBeNull()
  })

  it('computes floor(100 × value / max) exactly, decimals included', () => {
    expect(readProgress({ value: 1, max: 3 })?.percent).toBe(33)
    expect(readProgress({ value: 2, max: 3 })?.percent).toBe(66)
    expect(readProgress({ value: '0.3', max: '0.9' })?.percent).toBe(33)
    expect(readProgress({ value: 9007199254740990, max: 9007199254740991 })?.percent).toBe(99)
    expect(readProgress({ value: 5, max: 5, tone: 'rainbow' })).toEqual({ value: 5, max: 5, percent: 100 })
    expect(readProgress({ value: '1.5', max: 1 })).toBeUndefined()
    expect(readProgress({ value: 0, max: 0 })).toBeUndefined()
    expect(readProgress({ value: 1.5, max: 2 })).toBeUndefined()
  })

  it('shows the percentage in the display locale without valueText', async () => {
    stubFetch(() => json(404, {}))
    const view = await render({ type: 'progress', id: 'p', label: 'Sync', value: 1, max: 4 })
    expect(view.querySelector('[data-xk="progress-reading"]')?.textContent?.trim()).toBe('25%')
  })

  it.each(fixtureDir('dashboard/defs/progressWidgetResponse/invalid'))('shows the error state for the answer %s', async (_path, body) => {
    stubFetch(() => json(200, body))
    const view = await render(fixture('dashboard/defs/progress/valid/lazy-live.json'))
    expect(view.getAttribute('data-xk-state')).toBe('error')
  })

  it('loads a lazy progress bar and refreshes it in place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const widget = fixture('dashboard/defs/progress/valid/lazy-live.json')
    let answer: Answer = () => json(200, { value: 1, max: 4 })
    stubFetch(() => answer())
    const view = await render(widget)
    expect(view.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('1')
    answer = () => json(200, { value: 3, max: 4, valueText: '3 of 4' })
    await wait(widget.refreshMs as number)
    expect(view.querySelector('[role="progressbar"]')?.getAttribute('aria-valuetext')).toBe('3 of 4')
    expect(calls).toHaveLength(2)
  })
})
