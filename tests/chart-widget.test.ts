// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps, type Xitekit } from '../src/index.ts'
import { chartView } from '../src/chart/model'
import { chartOption } from '../src/chart/options'
import { MAX_WIDGET_REQUESTS, refreshDelay, stopChartRefreshes, widgetSlotUsage } from '../src/chart/refresh'
import { FALLBACK_THEME } from '../src/chart/theme'
import { appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app = appShared<SharedProps>()
const VALID = Object.fromEntries(fixtureDir('dashboard/defs/chart/valid').map(([path, widget]) => [path.split('/').pop()!.replace('.json', ''), widget]))
const SERIES = fixture('dashboard/defs/chartWidgetResponse/valid/series.json')
const LIVE = VALID['lazy-live']!
const URL = LIVE.url as string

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

async function render(widgets: unknown[], xk: SharedProps = app, xitekit: Xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema: { $v: 1, kind: 'dashboard', id: 'charts', widgets }, xk, errors: {} }, xitekit, '/admin')
  await flush(10)
  return mounted
}

function widgetEl(id: string): HTMLElement {
  return mounted!.root.querySelector<HTMLElement>(`[data-xk-widget="${id}"] [data-xk="chart-widget"]`)!
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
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

describe('chart widget (D78)', () => {
  it('draws every valid kind, and offers the same values as a table', async () => {
    stubFetch(() => json(200, SERIES))
    const embedded = Object.values(VALID).filter((widget) => 'data' in widget)
    const page = await render(embedded)
    expect(page.errors).toEqual([])
    expect(page.warnings).toEqual([])
    for (const widget of embedded) {
      const element = widgetEl(widget.id as string)
      const empty = widget.id === 'empty' || (widget.data as { series?: unknown[] }).series?.length === 0
      expect(element.getAttribute('data-xk-chart'), String(widget.id)).toBe(widget.chart)
      expect(element.querySelector(empty ? '[data-xk="chart-empty"]' : '[data-xk="chart-plot"]'), String(widget.id)).not.toBeNull()
    }
    const line = widgetEl(VALID.line!.id as string)
    line.querySelector<HTMLButtonElement>('[data-xk="chart-toggle"]')!.click()
    await flush()
    const table = line.querySelector('[data-xk="chart-table"] table')!
    expect(table.querySelectorAll('tbody tr').length).toBe((VALID.line!.data as { labels: unknown[] }).labels.length)
    expect(line.querySelector('[data-xk="chart-plot"]')).toBeNull()
    expect(line.querySelector('[data-xk="chart-toggle"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('heads the table view with dictionary words, the chart labels winning (D83)', async () => {
    stubFetch(() => json(200, {}))
    const gauge = VALID.gauge!
    const scatter: Record<string, unknown> = { ...VALID.scatter!, xLabel: undefined, yLabel: 'Price' }
    const line: Record<string, unknown> = { ...VALID.line!, xLabel: undefined }
    await render([gauge, scatter, line])
    const tableOf = async (id: string): Promise<HTMLTableElement> => {
      widgetEl(id).querySelector<HTMLButtonElement>('[data-xk="chart-toggle"]')!.click()
      await flush()
      return widgetEl(id).querySelector<HTMLTableElement>('[data-xk="chart-table"] table')!
    }
    const rowLabels = [...(await tableOf(gauge.id as string)).querySelectorAll('tbody tr')].map((row) => row.firstElementChild?.textContent?.trim())
    expect(rowLabels).toEqual(['Value', 'Minimum', 'Maximum'])
    const scatterHead = [...(await tableOf(scatter.id as string)).querySelectorAll('thead th')].map((cell) => cell.textContent?.trim())
    expect(scatterHead.slice(1)).toEqual(['X', 'Price'])
    expect((await tableOf(line.id as string)).querySelector('thead th')?.textContent?.trim()).toBe('Label')
  })

  it('shows money and long decimals digit for digit in the table view', async () => {
    stubFetch(() => json(200, {}))
    const gauge = VALID['precise-gauge']!
    await render([gauge])
    const element = widgetEl(gauge.id as string)
    element.querySelector<HTMLButtonElement>('[data-xk="chart-toggle"]')!.click()
    await flush()
    const value = String((gauge.data as { value: unknown }).value)
    const [integer, fraction] = value.split('.')
    expect(element.querySelector('[data-xk="chart-table"]')?.textContent?.replace(/[^\d]/g, '')).toContain(`${integer}${fraction ?? ''}`)
  })

  it('shows the error state for a widget that breaks the contract, and requests nothing', async () => {
    stubFetch(() => json(200, SERIES))
    await render([{ ...LIVE, url: '/api/requests' }, { ...VALID.pie, data: { labels: ['a'], series: [{ key: 'a', label: 'A', values: [-1] }] } }])
    expect(calls).toEqual([])
    expect(widgetEl(LIVE.id as string).getAttribute('data-xk-state')).toBe('error')
    expect(widgetEl(VALID.pie!.id as string).getAttribute('data-xk-state')).toBe('error')
    expect(mounted!.root.querySelector('[data-xk="chart-retry"]')).toBeNull()
  })

  it('treats an answer that does not fit the kind as the error state, with a retry', async () => {
    stubFetch(() => json(200, fixture('dashboard/defs/chartWidgetResponse/valid/gauge.json')))
    await render([LIVE])
    const element = widgetEl(LIVE.id as string)
    expect(element.getAttribute('data-xk-state')).toBe('error')
    stubFetch(() => json(200, SERIES))
    element.querySelector<HTMLButtonElement>('[data-xk="chart-retry"]')!.click()
    await flush(10)
    expect(element.getAttribute('data-xk-state')).toBe('ready')
  })

  it('refreshes while visible, keeps data stale on failure with backoff, and stops on 403', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(200, SERIES)
    stubFetch(() => answer())
    await render([LIVE])
    const element = widgetEl(LIVE.id as string)
    expect(calls).toEqual([URL])
    expect(element.getAttribute('data-xk-state')).toBe('ready')

    await vi.advanceTimersByTimeAsync(60_000)
    await flush()
    expect(calls).toHaveLength(2)

    answer = () => json(503, {}, { 'Retry-After': '300' })
    await vi.advanceTimersByTimeAsync(60_000)
    await flush()
    expect(calls).toHaveLength(3)
    expect(element.getAttribute('data-xk-state')).toBe('ready')
    expect(element.hasAttribute('data-xk-stale')).toBe(true)
    expect(element.querySelector('[data-xk="chart-stale"]')?.textContent).toContain('Not updated')
    // Backoff 120 s, but never before Retry-After (300 s).
    await vi.advanceTimersByTimeAsync(200_000)
    await flush()
    expect(calls).toHaveLength(3)
    answer = () => json(403, {})
    await vi.advanceTimersByTimeAsync(110_000)
    await flush()
    expect(calls).toHaveLength(4)
    expect(element.getAttribute('data-xk-state')).toBe('forbidden')
    expect(element.querySelector('[data-xk="chart-plot"]')).toBeNull()
    expect(element.hasAttribute('data-xk-stale')).toBe(false)
    expect(element.querySelector('[data-xk="chart-stale"]')).toBeNull()
    await vi.advanceTimersByTimeAsync(3_600_000)
    await flush()
    expect(calls).toHaveLength(4)
  })

  it('starts no refresh timer when the first load fails (D110)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let answer: Answer = () => json(500, {})
    stubFetch(() => answer())
    await render([LIVE])
    const element = widgetEl(LIVE.id as string)
    expect(element.getAttribute('data-xk-state')).toBe('error')
    await vi.advanceTimersByTimeAsync(3_600_000)
    await flush()
    expect(calls).toHaveLength(1)
    answer = () => json(200, SERIES)
    element.querySelector<HTMLButtonElement>('[data-xk="chart-retry"]')!.click()
    await flush(10)
    expect(element.getAttribute('data-xk-state')).toBe('ready')
    await vi.advanceTimersByTimeAsync(60_000)
    await flush()
    expect(calls).toHaveLength(3)
  })

  it('pauses while the page is hidden and resumes with one request', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, SERIES))
    await render([LIVE])
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(300_000)
    await flush()
    expect(calls).toHaveLength(1)
    setVisibility('visible')
    await flush()
    expect(calls).toHaveLength(2)
  })

  it('drops the data and hands 401 to the session-expiry handling', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let status = 200
    stubFetch(() => json(status, status === 200 ? SERIES : {}))
    const onSessionExpired = vi.fn()
    await render([LIVE], app, createXitekit({ onSessionExpired }))
    status = 401
    await vi.advanceTimersByTimeAsync(60_000)
    await flush()
    expect(onSessionExpired).toHaveBeenCalledWith(401)
    const element = widgetEl(LIVE.id as string)
    expect(element.querySelector('[data-xk="chart-plot"]')).toBeNull()
    await vi.advanceTimersByTimeAsync(600_000)
    expect(calls).toHaveLength(2)
  })

  it('never refreshes outside the app layout', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => json(200, SERIES))
    await render([LIVE], { ...app, layout: { ...app.layout!, kind: 'guest' } })
    await vi.advanceTimersByTimeAsync(600_000)
    await flush()
    expect(calls).toHaveLength(1)
  })

  it(`keeps at most ${MAX_WIDGET_REQUESTS} widget requests in flight on the page`, async () => {
    const pending: ((response: Response) => void)[] = []
    stubFetch(() => new Promise<Response>((resolve) => pending.push(resolve)))
    const charts = Array.from({ length: 7 }, (_, index) => ({ ...LIVE, id: `live-${index}`, url: `${URL}-${index}` }))
    await render(charts)
    expect(calls).toHaveLength(MAX_WIDGET_REQUESTS)
    expect(widgetSlotUsage()).toEqual({ inFlight: MAX_WIDGET_REQUESTS, waiting: 3 })
    pending.shift()!(json(200, SERIES))
    await flush()
    expect(calls).toHaveLength(MAX_WIDGET_REQUESTS + 1)
    for (const resolve of pending.splice(0)) resolve(json(200, SERIES))
    await flush(10)
    for (const resolve of pending.splice(0)) resolve(json(200, SERIES))
    await flush(10)
    expect(calls).toHaveLength(7)
    expect(widgetSlotUsage()).toEqual({ inFlight: 0, waiting: 0 })
  })
})

describe('live chart lifecycle', () => {
  it('stops on 404, on sign-out and on a change of user', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let status = 200
    stubFetch(() => json(status, status === 200 ? SERIES : {}))
    await render([LIVE])
    status = 404
    await vi.advanceTimersByTimeAsync(60_000)
    await flush()
    expect(widgetEl(LIVE.id as string).getAttribute('data-xk-state')).toBe('not_found')
    await vi.advanceTimersByTimeAsync(600_000)
    expect(calls).toHaveLength(2)
    mounted!.unmount()

    status = 200
    stubFetch(() => json(200, SERIES))
    await render([LIVE])
    stopChartRefreshes()
    await vi.advanceTimersByTimeAsync(600_000)
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('starts afresh for another user and drops what the previous one saw', async () => {
    const { router } = await import('@inertiajs/vue3')
    stubFetch(() => json(200, SERIES))
    await render([LIVE])
    expect(calls).toHaveLength(1)
    const pending: ((response: Response) => void)[] = []
    stubFetch(() => new Promise<Response>((resolve) => pending.push(resolve)))
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: { ...app, user: { ...(app.user as object), id: 99, name: 'Other' } } }) } as never)
    await flush(10)
    expect(calls).toHaveLength(1)
    expect(widgetEl(LIVE.id as string).getAttribute('data-xk-state')).toBe('loading')
    expect(widgetEl(LIVE.id as string).querySelector('[data-xk="chart-plot"]')).toBeNull()
    pending.shift()!(json(200, SERIES))
    await flush(10)
    expect(widgetEl(LIVE.id as string).getAttribute('data-xk-state')).toBe('ready')
  })

  it('shares the four request slots with lazy stats and tables', async () => {
    const pending: ((response: Response) => void)[] = []
    stubFetch(() => new Promise<Response>((resolve) => pending.push(resolve)))
    const stat = { type: 'stat', id: 'stat', label: 'Stat', url: '/_xk/dashboard/widgets/stat' }
    const table = { type: 'table', id: 'table', title: 'Table', url: '/_xk/dashboard/widgets/table' }
    const charts = Array.from({ length: 4 }, (_, index) => ({ ...LIVE, id: `live-${index}`, url: `${URL}-${index}` }))
    await render([stat, table, ...charts])
    expect(calls).toHaveLength(MAX_WIDGET_REQUESTS)
    expect(widgetSlotUsage().waiting).toBe(2)
  })

  it('gives the slot back when a request hangs', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    stubFetch(() => new Promise<Response>(() => {}))
    await render([LIVE])
    expect(widgetSlotUsage().inFlight).toBe(1)
    await vi.advanceTimersByTimeAsync(31_000)
    await flush()
    expect(widgetSlotUsage().inFlight).toBe(0)
    expect(widgetEl(LIVE.id as string).getAttribute('data-xk-state')).toBe('error')
  })
})

describe('refresh backoff', () => {
  it('doubles up to min(10 × refreshMs, 1 h) and waits for Retry-After', () => {
    expect([0, 1, 2, 3, 4, 10].map((failures) => refreshDelay(60_000, failures))).toEqual([60_000, 120_000, 240_000, 480_000, 600_000, 600_000])
    expect(refreshDelay(900_000, 5)).toBe(3_600_000)
    expect(refreshDelay(60_000, 1, 300_000)).toBe(300_000)
    // A huge Retry-After is honoured up to a day, never past the timer limit.
    expect(refreshDelay(60_000, 1, 999_999_999_000)).toBe(86_400_000)
  })
})

describe('tooltips', () => {
  it('build text nodes only, whatever the labels hold', () => {
    const hostile = '<img src=x onerror=alert(1)>'
    const view = chartView({ type: 'chart', id: 'x', title: 'T', chart: 'bar', data: { labels: [hostile], series: [{ key: 's', label: hostile, values: [1] }] } })
    if (view.source !== 'embedded') throw new Error('expected embedded')
    const option = chartOption(view.spec, view.data, { locale: 'en', theme: FALLBACK_THEME, still: true, narrow: false, axisNames: { x: 'X', y: 'Y' } })
    const formatter = (option.tooltip as { formatter: (params: unknown) => HTMLElement }).formatter
    const box = formatter([{ seriesIndex: 0, dataIndex: 0 }])
    expect(box.querySelector('img')).toBeNull()
    expect(box.textContent).toContain(hostile)
  })
})
