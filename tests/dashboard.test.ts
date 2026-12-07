// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  XitekitPage,
  cellView,
  createXitekit,
  formatDelta,
  getJson,
  formatStatValue,
  isTableWidgetResponse,
  loadStatWidget,
  loadTableWidget,
  statDisplay,
  widgetSpan,
  widgetView,
  type Dashboard,
  type SharedProps,
  type StatWidget,
  type Xitekit,
} from '../src/index.ts'
import { appShared, dictionary, fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const app = appShared<SharedProps>()
const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const response = fixture<Record<string, unknown>>('dashboard/defs/tableWidgetResponse/valid/recent-orders.json')
const LAZY_URL = '/_xk/dashboard/admin.sales/widgets/top-products'

type FetchCall = { url: string; init: RequestInit }

/** Stubs `fetch`: `answer` handles `/_xk/` URLs, everything else (icons) is 404. */
function stubFetch(answer: (url: string, init: RequestInit) => Response | Promise<Response>): FetchCall[] {
  const calls: FetchCall[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      calls.push({ url, init })
      return answer(url, init)
    }),
  )
  return calls
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

let mounted: Mounted | undefined

const statResponses = fixtureDir<{ valueType?: string; value: unknown }>('dashboard/defs/statWidgetResponse/valid').map(([, answer]) => answer)

/** A valid lazy-stat answer for a stat of this `valueType`. */
function statResponse(valueType: unknown): Record<string, unknown> {
  const answer = statResponses.find((candidate) => candidate.valueType === valueType)
  if (!answer) {
    throw new Error(`no statWidgetResponse fixture for ${String(valueType)}`)
  }
  return answer
}

/** The text a stat shows for its value part: the figure, text, badge or link label, `ui.dashboard.no_value`, or a dash. */
function statText(part: { valueType?: unknown; value?: unknown; delta?: unknown; href?: unknown }): string {
  const display = statDisplay(part, 'en', part.href !== undefined)
  switch (display.kind) {
    case 'empty':
      return en['ui.dashboard.no_value']
    case 'invalid':
      return '—'
    case 'unsupported':
      return en['ui.state.unsupported']
    default:
      return display.text
  }
}

async function render(schema: unknown, xk: SharedProps = app, xitekit: Xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk, errors: {} }, xitekit, '/admin')
  await flush(10)
  return mounted
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

function lazyDashboard(url: unknown): Dashboard {
  return { $v: 1, kind: 'dashboard', id: 'test.dashboard', widgets: [{ type: 'table', id: 'w', title: 'Widget', url } as never] }
}

describe('stat values (D19)', () => {
  it.each([
    [128, '128'],
    [-12, '-12'],
    [9007199254740991, '9,007,199,254,740,991'],
    ['3.75', '3.75'],
    ['-0.5', '-0.5'],
    ['12345678901234567.25', '12,345,678,901,234,567.25'],
    [{ amount: '10250.00', currency: 'USD' }, '$10,250.00'],
    [{ amount: '1200', currency: 'JPY' }, '¥1,200'],
  ])('formats %j as %j in en', (value, text) => {
    expect(formatStatValue(value, 'en')).toBe(text)
  })

  it('formats with the display locale', () => {
    expect(formatStatValue('3.75', 'uk')).toBe('3,75')
    expect(formatStatValue(2048, 'ka')).toMatch(/^2\s?048$/)
  })

  it.each(fixtureDir<StatWidget>('dashboard/defs/stat/valid').filter(([, stat]) => !('url' in stat)))('formats the value of %s', (_path, stat) => {
    expect(statDisplay(stat, 'en', stat.href !== undefined).kind).not.toBe('invalid')
  })

  it.each(
    fixtureDir<Dashboard>('dashboard/invalid')
      .filter(([path]) => /stat-value-(?!and-url)|comma-decimal|number-money-amount|lowercase-currency/.test(path))
      .map(([path, dashboard]) => [path, (dashboard.widgets.find((widget) => widget.type === 'stat') as StatWidget).value]),
  )('shows no figure for the invalid value of %s', (_path, value) => {
    expect(formatStatValue(value, 'en')).toBeUndefined()
  })

  it.each([1.5, 2 ** 53, '128', '128.0', '3.750', '1e3', NaN, null, true, { amount: 1, currency: 'USD' }, { amount: '1.00', currency: 'US' }])(
    'shows no figure for %j',
    (value) => {
      expect(formatStatValue(value, 'en')).toBeUndefined()
    },
  )
})

describe('stat deltas', () => {
  it('formats percent, money and number deltas with direction, tone and label', () => {
    expect(formatDelta({ value: '12.5', direction: 'up', tone: 'success', unit: 'percent' }, '3.75', 'en')).toEqual({
      direction: 'up',
      tone: 'success',
      text: '12.5%',
      labelKey: 'ui.dashboard.delta_up',
    })
    expect(formatDelta({ value: '430.00', direction: 'down', tone: 'danger' }, { amount: '10250.00', currency: 'USD' }, 'en')).toEqual({
      direction: 'down',
      tone: 'danger',
      text: '$430.00',
      labelKey: 'ui.dashboard.delta_down',
    })
    expect(formatDelta({ value: 0, direction: 'flat', unit: 'percent' }, 2048, 'en')?.tone).toBe('neutral')
    expect(formatDelta({ value: 2, direction: 'up', tone: 'warning' }, 7, 'en')?.text).toBe('2')
  })

  it.each([
    { value: -2, direction: 'up' },
    { value: '-1.5', direction: 'down' },
    { value: 2, direction: 'sideways' },
    { value: '2', direction: 'up' },
    { value: 2.5, direction: 'up' },
    { value: 2, direction: 'up', unit: 'kg' },
    null,
    'up',
  ])('does not show the invalid delta %j', (delta) => {
    expect(formatDelta(delta, 7, 'en')).toBeUndefined()
  })

  it.each([
    [{ value: 0, direction: 'up', tone: 'success' }, 311, '0'],
    [{ value: 0, direction: 'down', tone: 'danger', unit: 'percent' }, 311, '0%'],
    [{ value: '0.00', direction: 'down', tone: 'danger' }, { amount: '10.00', currency: 'USD' }, '$0.00'],
  ])('shows the zero up/down delta %j as flat, without an arrow', (delta, stat, text) => {
    expect(formatDelta(delta, stat, 'en')).toEqual({ direction: 'flat', tone: 'neutral', text, labelKey: 'ui.dashboard.delta_flat' })
  })

  it('carries a valid comparison period and refuses a delta with a malformed one (D64)', () => {
    const delta = { value: '0.5', direction: 'up', unit: 'percent' }
    expect(formatDelta({ ...delta, label: 'vs last month' }, '3.75', 'en')?.period).toBe('vs last month')
    expect(formatDelta({ ...delta, label: 'x'.repeat(60) }, '3.75', 'en')?.period).toBe('x'.repeat(60))
    expect(formatDelta({ ...delta, label: '👍'.repeat(60) }, '3.75', 'en')?.period).toBe('👍'.repeat(60))
    expect(formatDelta({ value: 0, direction: 'up', label: 'vs yesterday' }, 7, 'en')).toMatchObject({ direction: 'flat', period: 'vs yesterday' })
    expect(formatDelta(delta, '3.75', 'en')).not.toHaveProperty('period')
    for (const label of ['', '   ', 'x'.repeat(61), 'vs last\nmonth', 'a\u0085b', 'a\u2028b', 1, null]) {
      expect(formatDelta({ ...delta, label }, '3.75', 'en'), JSON.stringify(label)).toBeUndefined()
    }
  })

  it.each([
    ['dashboard/defs/stat/valid/delta-label.json', (label: string) => `<b>${label}</b>`],
    ['dashboard/defs/stat/valid/delta-label-max.json', (label: string) => label],
  ])('%s: shows the period as escaped text after the change, read once', async (path, wrap) => {
    const stat = fixture<StatWidget & { delta: { label: string } }>(path)
    const label = wrap(stat.delta.label)
    const page = await render({ $v: 1, kind: 'dashboard', id: 'admin.dashboard', title: 'Dashboard', widgets: [{ ...stat, delta: { ...stat.delta, label } }] })
    const delta = page.root.querySelector(`[data-xk-widget="${stat.id}"] [data-xk="stat-delta"]`)!
    const period = delta.querySelector('[data-xk="stat-delta-period"]')!
    expect(period.textContent).toBe(label)
    expect(period.className).toContain('whitespace-normal')
    expect(period.querySelector('b')).toBeNull()
    expect(delta.querySelector('[title]')).toBeNull()
    expect(delta.textContent).toBe(`${en['ui.dashboard.delta_up']} 0.5% ${label}`)
  })

  it.each(['delta-label-empty', 'delta-label-blank', 'delta-label-newline', 'delta-label-too-long'])('dashboard/defs/stat/invalid/%s.json: no delta is shown', async (name) => {
    const stat = fixture<StatWidget>(`dashboard/defs/stat/invalid/${name}.json`)
    const page = await render({ $v: 1, kind: 'dashboard', id: 'admin.dashboard', title: 'Dashboard', widgets: [stat] })
    expect(page.root.querySelector(`[data-xk-widget="${stat.id}"] [data-xk="stat-delta"]`)).toBeNull()
  })

  it.each(['dashboard/invalid/delta-up-zero.json', 'dashboard/invalid/delta-down-zero.json'])('%s: no arrow in the page', async (path) => {
    stubFetch(() => json(500, {}))
    const page = await render(fixture(path))
    const delta = page.root.querySelector('[data-xk-widget="orders-week"] [data-xk="stat-delta"]')
    expect(delta?.getAttribute('data-xk-direction')).toBe('flat')
    expect(delta?.textContent).toContain(en['ui.dashboard.delta_flat'])
    expect(delta?.querySelector('[data-slot="leadingIcon"]')).toBeNull()
  })

  it('maps an unknown tone to neutral', () => {
    expect(formatDelta({ value: 1, direction: 'up', tone: 'rainbow' }, 7, 'en')?.tone).toBe('neutral')
  })
})

describe('widget model', () => {
  it.each([
    ['dashboard/invalid/table-and-url.json'],
    ['dashboard/invalid/table-without-data.json'],
    ['dashboard/invalid/table-without-source.json'],
  ])('treats the table widget of %s as invalid', (path) => {
    const widget = fixture<Dashboard>(path).widgets.find((entry) => entry.type === 'table')
    expect(widgetView(widget)).toEqual({ type: 'table', source: 'invalid' })
  })

  it('reports an unknown widget type', () => {
    expect(widgetView({ type: 'map', id: 'regions' })).toEqual({ type: 'unknown', widgetType: 'map' })
  })

  it('hands a chart to the chart widget, which checks it (D78)', () => {
    const widget = fixture<Dashboard>('dashboard/invalid/unknown-widget-type.json').widgets.find((entry) => entry.type === 'chart')
    expect(widgetView(widget).type).toBe('chart')
  })

  it('defaults a stat to ceil(cols / 4) columns and anything else to the row (D62)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((cols) => widgetSpan({ type: 'stat' }, cols))).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3])
    expect(widgetSpan({ type: 'table' }, 12)).toBe(12)
    expect(widgetSpan({ type: 'table' }, 5)).toBe(5)
    expect(widgetSpan({ type: 'stat' }, 0)).toBe(1)
  })

  it('renders default-span.json with stats on a quarter of the row and the table on all of it (D62)', async () => {
    const page = await render(fixture('dashboard/valid/default-span.json'))
    const span = (id: string) => page.root.querySelector(`[data-xk-widget="${id}"]`)?.className ?? ''
    for (const id of ['orders', 'last-order', 'revenue']) {
      expect(span(id)).toContain('lg:col-span-3')
    }
    expect(span('recent-orders')).toContain('lg:col-span-12')
  })

  it('picks spans: a given span clamped to cols, an invalid one ignored', () => {
    expect(widgetSpan({ type: 'stat', span: 3 }, 12)).toBe(3)
    expect(widgetSpan({ type: 'stat', span: 13 }, 12)).toBe(12)
    expect(widgetSpan({ type: 'stat', span: 2 }, 1)).toBe(1)
    expect(widgetSpan({ type: 'stat', span: 0 }, 12)).toBe(3)
  })

  it.each(fixtureDir('dashboard/defs/tableWidgetResponse/valid'))('accepts the widget response %s', (_path, body) => {
    expect(isTableWidgetResponse(body)).toBe(true)
  })

  it('rejects the missing-data widget response fixture and hostile shapes', () => {
    expect(isTableWidgetResponse(fixture('dashboard/defs/tableWidgetResponse/invalid/missing-data.json'))).toBe(false)
    // D115: unknown keys are ignored.
    expect(isTableWidgetResponse({ ...response, extra: 1 })).toBe(true)
    expect(isTableWidgetResponse({ component: 'Xitekit', props: response })).toBe(false)
    expect(isTableWidgetResponse('<html>')).toBe(false)
    expect(isTableWidgetResponse(null)).toBe(false)
  })

  // Row keys end up in row links and command URLs: a key that is not a spec
  // key makes the whole response invalid, so no URL is built from it.
  it.each(['a/b', '../admin', 'a\\b', '.', '..', '', 1.5, 2 ** 53, null, { id: 1 }])('rejects a response with the row key %j', (key) => {
    const data = response.data as { rows: { key: unknown }[] }
    const body = { ...response, data: { ...data, rows: [{ ...data.rows[0], key }] } }
    expect(isTableWidgetResponse(body)).toBe(false)
  })
})

describe('table cells', () => {
  it('shows a masked cell as its mask only', () => {
    const view = cellView({ type: 'text' }, { v: '•••• •• 67', masked: true, href: '/secret', text: '+380 50 123 4567', tooltip: '+380501234567', formatted: 'x' } as never, 'en')
    expect(view).toEqual({ text: '•••• •• 67', badge: false, color: 'neutral', masked: true })
  })

  it.each([1, 'true', 'false', 0, null, {}])('fails closed: a cell with masked: %j shows its mask only', (flag) => {
    const cell = { v: '•••• •• 67', masked: flag, href: '/secret', text: '+380 50 123 4567', formatted: '+380501234567' }
    expect(cellView({ type: 'text' }, cell as never, 'en')).toEqual({ text: '•••• •• 67', badge: false, color: 'neutral', masked: true })
  })

  it('treats masked: false or an absent masked as not masked', () => {
    expect(cellView({ type: 'text' }, { v: 'x', masked: false, text: 'Shown' } as never, 'en')).toMatchObject({ text: 'Shown', masked: false })
    expect(cellView({ type: 'text' }, { v: 'x', masked: undefined, text: 'Shown' } as never, 'en')).toMatchObject({ text: 'Shown', masked: false })
  })

  it('prefers formatted, then text, then v, and keeps only safe hrefs', () => {
    expect(cellView({ type: 'text' }, { v: { amount: '1.00', currency: 'USD' }, formatted: '$1.00' } as never, 'en').text).toBe('$1.00')
    expect(cellView({ type: 'badge' }, { v: 'paid', text: 'Paid', color: 'success' }, 'en')).toEqual({ text: 'Paid', badge: true, color: 'success', masked: false, variant: 'soft' })
    expect(cellView({ type: 'text' }, { v: 42 }, 'en').text).toBe('42')
    expect(cellView({ type: 'text' }, { v: ['a', 'b'] }, 'en').text).toBe('a, b')
    expect(cellView({ type: 'relation', many: true } as never, { items: [{ label: 'A' }, { label: 'B' }] }, 'en').text).toBe('A, B')
    expect(cellView({ type: 'link' }, { v: 'x', href: '/admin/items/1' }, 'en').href).toBe('/admin/items/1')
    for (const href of ['javascript:alert(1)', '//evil.example', '/\\evil.example', 'data:text/html,x', '/a\tb']) {
      expect(cellView({ type: 'link' }, { v: 'x', href }, 'en').href).toBeUndefined()
    }
    expect(cellView({ type: 'badge' }, { v: 'x', color: 'url(evil)' }, 'en').color).toBe('neutral')
    expect(cellView({ type: 'text' }, undefined, 'en').text).toBe('')
  })
})

describe('lazy widget transport', () => {
  it('sends GET with Accept, X-Xitekit: 1, same-origin credentials, no X-Inertia, no redirects (D24)', async () => {
    const calls = stubFetch(() => json(200, response))
    const result = await loadTableWidget(LAZY_URL)
    expect(result.state).toBe('ready')
    expect(calls).toHaveLength(1)
    const { url, init } = calls[0]!
    expect(url).toBe(LAZY_URL)
    expect(init.method).toBe('GET')
    expect(init.credentials).toBe('same-origin')
    expect(init.redirect).toBe('error')
    const headers = init.headers as Record<string, string>
    expect(headers['X-Xitekit']).toBe('1')
    expect(headers.Accept).toBe('application/json')
    expect(Object.keys(headers).map((name) => name.toLowerCase())).not.toContain('x-inertia')
  })

  it.each([
    [403, { state: 'forbidden' }],
    [404, { state: 'not_found' }],
    [401, { state: 'expired', status: 401 }],
    [419, { state: 'expired', status: 419 }],
    [400, { state: 'error', reason: 'status', retry: true, status: 400 }],
    [500, { state: 'error', reason: 'status', retry: true, status: 500 }],
    [503, { state: 'error', reason: 'status', retry: true, status: 503 }],
    [204, { state: 'error', reason: 'status', retry: true, status: 204 }],
  ])('maps HTTP %i', async (status, result) => {
    stubFetch(() => (status === 204 ? new Response(null, { status }) : json(status, { message: 'No.' })))
    expect(await loadTableWidget(LAZY_URL)).toEqual(result)
  })

  it('reads the messages of a 422 (D20): one list, no retry', async () => {
    stubFetch(() => json(422, { message: 'Invalid.', errors: { 'filter.createdAt.from': ['From is after to.'], 'filter.qty': 'Qty: not a number.' } }))
    expect(await loadTableWidget(LAZY_URL)).toEqual({
      state: 'error',
      reason: 'status',
      retry: false,
      status: 422,
      messages: ['From is after to.', 'Qty: not a number.'],
      fields: ['filter.createdAt.from', 'filter.qty'],
    })
  })

  it('reads a 422 without a JSON body as no messages', async () => {
    stubFetch(() => new Response('<html>Unprocessable</html>', { status: 422 }))
    expect(await loadTableWidget(LAZY_URL)).toEqual({ state: 'error', reason: 'status', retry: false, status: 422, messages: [], fields: [] })
  })

  it('getJson parses the body of a 200 and a 422 only', async () => {
    stubFetch(() => json(422, { errors: { a: ['A'] } }))
    expect(await getJson(LAZY_URL)).toEqual({ status: 422, body: { errors: { a: ['A'] } }, json: true })
    stubFetch(() => json(500, { errors: { a: ['A'] } }))
    expect(await getJson(LAZY_URL)).toEqual({ status: 500, body: undefined, json: false })
  })

  it.each([
    ['an HTML page', () => new Response('<html>login</html>', { status: 200 })],
    ['an Inertia page object', () => json(200, { component: 'Xitekit', props: response })],
    ['an empty body', () => new Response('', { status: 200 })],
  ])('treats %s as an invalid answer', async (_name, answer) => {
    stubFetch(answer)
    expect(await loadTableWidget(LAZY_URL)).toEqual({ state: 'error', reason: 'invalid', retry: true })
  })

  it('reports a network error', async () => {
    stubFetch(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await loadTableWidget(LAZY_URL)).toEqual({ state: 'error', reason: 'network', retry: true })
  })

  it.each([
    ...fixtureDir<Dashboard>('dashboard/invalid')
      .filter(([path]) => path.includes('/url-'))
      .map(([path, dashboard]) => [path, (dashboard.widgets.find((widget) => 'url' in widget) as { url: unknown }).url]),
    ['https absolute', 'https://evil.example/_xk/x'],
    ['protocol-relative', '//evil.example/_xk/x'],
    ['outside /_xk/', '/admin/logout'],
    ['dot segments', '/_xk/a/../../logout'],
    ['encoded dots', '/_xk/a/%2e%2e/logout'],
    ['double-encoded', '/_xk/a/%252e%252e/logout'],
    ['query', '/_xk/a?x=1'],
    ['javascript', 'javascript:alert(1)'],
    ['not a string', 42],
  ])('requests nothing for the refused url (%s)', async (_name, url) => {
    const calls = stubFetch(() => json(200, response))
    expect(await loadTableWidget(url)).toEqual({ state: 'error', reason: 'refused', retry: false })
    expect(calls).toEqual([])
  })
})

describe('DashboardRenderer with spec fixtures', () => {
  it.each(fixtureDir<Dashboard>('dashboard/valid'))('renders %s without errors or warnings', async (_path, schema) => {
    const calls = stubFetch((url) => {
      const widget = schema.widgets.find((candidate) => 'url' in candidate && candidate.url === url)
      if (widget?.type === 'chart') {
        return json(200, fixture('dashboard/defs/chartWidgetResponse/valid/series.json'))
      }
      if (widget?.type === 'list') {
        return json(200, fixture('dashboard/defs/listWidgetResponse/valid/items.json'))
      }
      if (widget?.type === 'progress') {
        return json(200, fixture('dashboard/defs/progressWidgetResponse/valid/answer.json'))
      }
      return json(200, widget?.type === 'stat' ? statResponse(widget.valueType) : response)
    })
    const page = await render(schema)
    expect(page.errors).toEqual([])
    expect(page.warnings).toEqual([])
    expect(page.root.querySelector('[data-xk="unknown-kind"]')).toBeNull()
    expect(page.root.querySelector(`[data-xk-dashboard="${schema.id}"]`)).not.toBeNull()
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('app')
    for (const widget of schema.widgets) {
      const element = page.root.querySelector(`[data-xk-widget="${widget.id}"]`)
      expect(element, widget.id).not.toBeNull()
      if (widget.type === 'stat') {
        expect(element?.textContent).toContain(widget.label)
        if ('url' in widget) {
          expect(element?.querySelector('[data-xk="stat-value"]')?.textContent).toBe(statText(statResponse(widget.valueType)))
        } else {
          expect(element?.querySelector('[data-xk="stat-value"]')?.textContent?.trim()).toBe(statText(widget))
        }
      } else if (widget.type === 'list' || widget.type === 'progress') {
        const view = element?.querySelector(`[data-xk="${widget.type}-widget"]`)
        expect(view, widget.id).not.toBeNull()
        expect(view?.getAttribute('data-xk-state'), widget.id).toBeNull()
        if (widget.type === 'progress') {
          expect(view?.querySelector('[role="progressbar"]'), widget.id).not.toBeNull()
        } else {
          expect(view?.querySelectorAll('[data-xk="list-item"]').length, widget.id).toBeGreaterThan(0)
        }
      } else if (widget.type === 'chart') {
        const chart = element?.querySelector('[data-xk="chart-widget"]')
        expect(chart?.getAttribute('data-xk-state'), widget.id).toBe('ready')
        expect(chart?.querySelector('[data-xk="chart-plot"]'), widget.id).not.toBeNull()
      } else {
        const table = element?.querySelector('[data-xk="table-widget"]')
        expect(table?.getAttribute('data-xk-state')).toBe('ready')
        expect(table?.querySelectorAll('tbody tr').length).toBeGreaterThan(0)
      }
    }
    const lazy = schema.widgets.filter((widget) => 'url' in widget)
    expect(calls.map((call) => call.url)).toEqual(lazy.map((widget) => (widget as { url: string }).url))
    if (schema.widgets.length === 0) {
      expect(page.root.querySelector('[data-xk="dashboard-empty"]')?.textContent).toContain(en['ui.state.empty'])
    }
  })

  it('renders the dashboard Xitekit page fixture (D16)', async () => {
    stubFetch(() => json(200, response))
    const pageFixture = fixture<{ props: Record<string, unknown> }>('page/valid/dashboard.json')
    mounted = await mount(XitekitPage, pageFixture.props, createXitekit(), '/admin')
    await flush(10)
    expect(mounted.errors).toEqual([])
    expect(mounted.root.querySelector('[data-xk="dashboard"]')).not.toBeNull()
  })

  it('shows the title in the app navbar, and ui.dashboard.title without one', async () => {
    const schema = fixture<Dashboard>('dashboard/valid/overview.json')
    let page = await render(schema)
    expect(page.root.querySelector('h1')?.textContent).toContain('Dashboard')
    expect(page.root.querySelector('[data-xk="dashboard-description"]')?.textContent).toBe(schema.description)
    page.unmount()
    const untitled: Dashboard = { ...schema }
    delete untitled.title
    page = await render(untitled, { ...app, i18n: { 'ui.dashboard.title': 'Overview' } })
    expect(page.root.querySelector('h1')?.textContent).toContain('Overview')
    page.unmount()
    page = await render(untitled, guest)
    expect(page.root.querySelector('[data-xk="dashboard"] h1')?.textContent?.trim()).toBe(en['ui.dashboard.title'])
  })

  it('shows ui.dashboard.title for an empty title (dashboard-empty-title)', async () => {
    stubFetch(() => json(500, {}))
    const page = await render(fixture('dashboard/invalid/dashboard-empty-title.json'))
    expect(page.root.querySelector('h1')?.textContent?.trim()).toBe(en['ui.dashboard.title'])
  })

  it('shows an error, not the empty state, for a dashboard without widgets (missing-widgets)', async () => {
    const page = await render(fixture('dashboard/invalid/missing-widgets.json'))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="dashboard-invalid"]')?.textContent).toContain(en['ui.state.error'])
    expect(page.root.querySelector('[data-xk="dashboard-empty"]')).toBeNull()
    page.unmount()
    mounted = undefined
    const empty = await render(fixture('dashboard/valid/empty.json'))
    expect(empty.root.querySelector('[data-xk="dashboard-empty"]')).not.toBeNull()
    expect(empty.root.querySelector('[data-xk="dashboard-invalid"]')).toBeNull()
  })

  it('formats stats and shows deltas with an accessible direction label', async () => {
    const page = await render(fixture('dashboard/valid/overview.json'))
    const revenue = page.root.querySelector('[data-xk-widget="revenue"]')
    expect(revenue?.querySelector('[data-xk="stat-value"]')?.textContent).toBe('$10,250.00')
    const delta = revenue?.querySelector('[data-xk="stat-delta"]')
    expect(delta?.getAttribute('data-xk-direction')).toBe('down')
    expect(delta?.getAttribute('data-xk-tone')).toBe('danger')
    expect(delta?.textContent).toContain(en['ui.dashboard.delta_down'])
    expect(delta?.textContent).toContain('$430.00')
    expect(delta?.querySelector('[data-slot="leadingIcon"]')).not.toBeNull()
    const flat = page.root.querySelector('[data-xk-widget="active-customers"] [data-xk="stat-delta"]')
    expect(flat?.textContent).toContain(en['ui.dashboard.delta_flat'])
  })

  it('links a stat card only to a safe href', async () => {
    const schema = fixture<Dashboard>('dashboard/valid/overview.json')
    let page = await render(schema)
    expect(page.root.querySelector('[data-xk-widget="open-tickets"] a')?.getAttribute('href')).toBe('/admin/tickets?filter[status]=open')
    page.unmount()
    for (const href of ['javascript:alert(1)', '//evil.example', '/\\evil.example', '/x\ty', 'data:text/html,x']) {
      const widgets = schema.widgets.map((widget) => (widget.id === 'open-tickets' ? { ...widget, href } : widget))
      page = await render({ ...schema, widgets })
      expect(page.root.querySelector('[data-xk-widget="open-tickets"] a')).toBeNull()
      expect(page.root.innerHTML).not.toContain('evil.example')
      page.unmount()
    }
    mounted = undefined
  })

  it('renders server texts escaped, never as HTML', async () => {
    const xss = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>'
    const base = fixture<Dashboard>('dashboard/valid/overview.json')
    const widgets = base.widgets.map((widget) => {
      if (widget.type === 'stat') {
        return { ...widget, label: xss }
      }
      const table = widget as { table: { columns: { title: string }[] }; data: { rows: { cells: Record<string, Record<string, unknown>> }[] } }
      return {
        ...widget,
        title: xss,
        table: { ...table.table, columns: table.table.columns.map((column) => ({ ...column, title: xss })) },
        data: { ...table.data, rows: table.data.rows.map((row) => ({ ...row, cells: { ...row.cells, number: { v: xss } } })) },
      }
    })
    const page = await render({ ...base, title: xss, description: xss, widgets })
    expect(page.root.querySelector('img[src="x"]')).toBeNull()
    expect(page.root.querySelector('script')).toBeNull()
    expect(page.root.textContent).toContain('<img src=x')
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
  })

  it('never renders the unmasked value of a masked cell', async () => {
    const base = fixture<Dashboard>('dashboard/valid/overview.json')
    const widgets = base.widgets.map((widget) => {
      if (widget.type !== 'table') {
        return widget
      }
      const table = widget as unknown as { data: { rows: { cells: Record<string, unknown> }[] } }
      const cell = { v: '•••• •• 67', masked: true, text: '+380501234567', formatted: '+380501234567', href: '/tel/380501234567', tooltip: '+380501234567' }
      return { ...widget, data: { ...table.data, rows: table.data.rows.map((row) => ({ ...row, cells: { ...row.cells, number: cell } })) } }
    })
    const page = await render({ ...base, widgets })
    expect(page.root.innerHTML).not.toContain('380501234567')
    expect(page.root.textContent).toContain('•••• •• 67')
  })

  it('shows a dash for a stat that carries masked (masked-flag-stat), never its figure', async () => {
    stubFetch(() => json(500, {}))
    const page = await render(fixture('dashboard/invalid/masked-flag-stat.json'))
    const stat = page.root.querySelector('[data-xk-widget="orders-week"] [data-xk="stat-value"]')
    expect(stat?.textContent).toBe('—')
    expect(stat?.getAttribute('data-xk-masked')).toBe('')
    expect(page.root.innerHTML).not.toContain('311')
  })

  it.each([false, 'false', null, 0])('fails closed for a stat with masked: %j and a delta', async (flag) => {
    stubFetch(() => json(500, {}))
    const widget = { type: 'stat', id: 's', label: 'Revenue', masked: flag, value: { amount: '98765.00', currency: 'USD' }, delta: { direction: 'up', value: '4321.00' } }
    const page = await render({ $v: 1, kind: 'dashboard', id: 'x', widgets: [widget] })
    expect(page.root.querySelector('[data-xk="stat-value"]')?.textContent).toBe('—')
    expect(page.root.querySelector('[data-xk="stat-delta"]')).toBeNull()
    expect(page.root.innerHTML).not.toMatch(/98[,.\s]?765|4[,.\s]?321/)
    expect(page.root.textContent).toContain('Revenue')
  })

  it('shows no delta next to a mask-string stat (mask-string-stat + delta)', async () => {
    stubFetch(() => json(500, {}))
    const base = fixture<Dashboard>('dashboard/invalid/mask-string-stat.json')
    const widgets = base.widgets.map((widget) =>
      widget.type === 'stat' ? { ...widget, delta: { direction: 'up', tone: 'success', value: 4321 } } : widget,
    )
    const page = await render({ ...base, widgets })
    const stat = page.root.querySelector('[data-xk-widget="orders-week"]')
    expect(stat?.querySelector('[data-xk="stat-value"]')?.textContent).toBe('—')
    expect(stat?.querySelector('[data-xk="stat-delta"]')).toBeNull()
    expect(page.root.innerHTML).not.toMatch(/4[,.\s]?321/)
    expect(page.root.innerHTML).not.toContain('4567')
  })

  it.each([
    ['an integer string', '128', { direction: 'up', value: 4321 }],
    ['an integer string with a percent delta', '128', { direction: 'down', unit: 'percent', value: '43.21' }],
    ['an unsafe integer', 2 ** 60, { direction: 'up', value: 4321 }],
    ['a money value without currency', { amount: '98765.00' }, { direction: 'up', value: '4321.00' }],
    ['null', null, { direction: 'flat', value: 4321 }],
  ])('shows no delta next to %s value', async (_name, value, delta) => {
    stubFetch(() => json(500, {}))
    const widget = { type: 'stat', id: 's', label: 'Orders', value, delta }
    const page = await render({ $v: 1, kind: 'dashboard', id: 'x', widgets: [widget] })
    expect(page.root.querySelector('[data-xk="stat-value"]')?.textContent).toBe('—')
    expect(page.root.querySelector('[data-xk="stat-delta"]')).toBeNull()
    expect(page.root.innerHTML).not.toMatch(/4[,.\s]?321/)
  })

  it('still shows the delta next to a valid value', async () => {
    stubFetch(() => json(500, {}))
    const widget = { type: 'stat', id: 's', label: 'Orders', value: 128, delta: { direction: 'up', value: 4321 } }
    const page = await render({ $v: 1, kind: 'dashboard', id: 'x', widgets: [widget] })
    expect(page.root.querySelector('[data-xk="stat-value"]')?.textContent).toBe('128')
    expect(page.root.querySelector('[data-xk="stat-delta"]')?.textContent).toContain('4,321')
  })
})

describe('lazy table widgets in the page', () => {
  it('shows a loading state, then the table with its own table id (D17)', async () => {
    let release: (response: Response) => void = () => undefined
    stubFetch(() => new Promise<Response>((resolve) => (release = resolve)))
    mounted = await mount(XitekitPage, { schema: fixture('dashboard/valid/lazy-table.json'), xk: app, errors: {} }, createXitekit(), '/admin')
    const widget = () => mounted!.root.querySelector('[data-xk-widget="top-products"] [data-xk="table-widget"]')
    expect(widget()?.getAttribute('data-xk-state')).toBe('loading')
    expect(widget()?.getAttribute('aria-busy')).toBe('true')
    expect(widget()?.textContent).toContain(en['ui.state.loading'])
    release(json(200, response))
    await flush(10)
    expect(widget()?.getAttribute('data-xk-state')).toBe('ready')
    expect(widget()?.getAttribute('data-xk-table-id')).toBe((response.table as { id: string }).id)
    expect(widget()?.textContent).toContain('ORD-0042')
  })

  it('keeps the table ids of two widgets apart (D17)', async () => {
    const other = { ...response, table: { ...(response.table as object), id: 'admin.dashboard.top-products' } }
    stubFetch(() => json(200, other))
    const overview = fixture<Dashboard>('dashboard/valid/overview.json')
    const schema = { ...overview, widgets: [...overview.widgets, { type: 'table', id: 'top-products', url: LAZY_URL }] }
    const page = await render(schema)
    const ids = [...page.root.querySelectorAll('[data-xk="table-widget"]')].map((element) => element.getAttribute('data-xk-table-id'))
    expect(ids).toEqual(['admin.dashboard.recent-orders', 'admin.dashboard.top-products'])
    const widgetIds = [...page.root.querySelectorAll('[data-xk-widget]')].map((element) => element.id)
    expect(new Set(widgetIds).size).toBe(widgetIds.length)
  })

  it.each([
    [403, en['ui.state.forbidden'], false],
    [404, en['ui.state.not_found'], false],
    [500, en['ui.state.error'], true],
    [400, en['ui.state.error'], true],
  ])('shows HTTP %i in place of the widget and keeps the rest of the page', async (status, message, retry) => {
    stubFetch(() => json(status, { message: 'Server says no <b>bold</b>' }))
    const page = await render(lazyDashboard(LAZY_URL))
    const widget = page.root.querySelector('[data-xk-widget="w"]')
    expect(widget?.querySelector('[data-xk="widget-alert"]')?.textContent).toContain(message)
    expect(widget?.textContent).not.toContain('Server says no')
    expect(widget?.querySelector('[data-xk="widget-retry"]') !== null).toBe(retry)
    expect(page.root.querySelector('[data-xk="dashboard"]')).not.toBeNull()
  })

  it('retries after a network error', async () => {
    let fail = true
    const calls = stubFetch(() => {
      if (fail) {
        throw new TypeError('Failed to fetch')
      }
      return json(200, response)
    })
    const page = await render(lazyDashboard(LAZY_URL))
    const retry = page.root.querySelector<HTMLButtonElement>('[data-xk="widget-retry"]')
    expect(retry).not.toBeNull()
    fail = false
    retry!.click()
    await flush(10)
    expect(calls).toHaveLength(2)
    expect(page.root.querySelector('[data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('ready')
  })

  it.each([401, 419])('hands HTTP %i to the session-expiry handler once', async (status) => {
    stubFetch(() => json(status, {}))
    const onSessionExpired = vi.fn()
    const page = await render(lazyDashboard(LAZY_URL), app, createXitekit({ onSessionExpired }))
    expect(onSessionExpired).toHaveBeenCalledOnce()
    expect(onSessionExpired).toHaveBeenCalledWith(status)
    expect(page.root.querySelector('[data-xk="widget-alert"]')?.textContent).toContain(en['ui.state.error'])
  })

  it.each(['//evil.example/_xk/x', 'https://evil.example/_xk/x', '/admin/logout', '/_xk/a/../../logout', '/_xk/a/%2e%2e/logout', 'javascript:alert(1)'])(
    'requests nothing and shows an error without retry for the url %j',
    async (url) => {
      const calls = stubFetch(() => json(200, response))
      const page = await render(lazyDashboard(url))
      expect(calls).toEqual([])
      expect(page.root.querySelector('[data-xk="widget-alert"]')?.textContent).toContain(en['ui.state.error'])
      expect(page.root.querySelector('[data-xk="widget-retry"]')).toBeNull()
      expect(page.root.innerHTML).not.toContain('evil.example')
    },
  )

  it('shows an error for a response with a bad row key and builds nothing from it', async () => {
    const data = response.data as { rows: { key: unknown }[] }
    stubFetch(() => json(200, { ...response, data: { ...data, rows: [{ ...data.rows[0], key: '../admin' }] } }))
    const page = await render(lazyDashboard(LAZY_URL))
    expect(page.root.querySelector('[data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('error')
    expect(page.root.innerHTML).not.toContain('../admin')
  })

  it('shows an error for an invalid table widget without fetching', async () => {
    const calls = stubFetch(() => json(200, response))
    const widget = fixture<Dashboard>('dashboard/invalid/table-and-url.json').widgets.find((entry) => entry.type === 'table')
    const page = await render({ $v: 1, kind: 'dashboard', id: 'x', widgets: [widget] })
    expect(calls).toEqual([])
    expect(page.root.querySelector('[data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('error')
  })

  it('aborts a pending load when the page unmounts', async () => {
    let signal: AbortSignal | undefined
    stubFetch((_url, init) => {
      signal = init.signal ?? undefined
      return new Promise<Response>(() => undefined)
    })
    mounted = await mount(XitekitPage, { schema: lazyDashboard(LAZY_URL), xk: app, errors: {} }, createXitekit(), '/admin')
    expect(signal?.aborted).toBe(false)
    mounted.unmount()
    mounted = undefined
    expect(signal?.aborted).toBe(true)
  })

  it('renders no control for features the widget switches on (PR B) and no selection checkboxes', async () => {
    stubFetch(() => json(200, response))
    const page = await render(fixture('dashboard/valid/lazy-table-features.json'))
    const widget = page.root.querySelector('[data-xk-widget="top-products"]')
    expect(widget?.querySelector('input[type="checkbox"], [role="checkbox"], input[type="search"]')).toBeNull()
  })
})

describe('table widgets follow new props on a preserve-state visit', () => {
  // The kind component and the widgets stay mounted when Inertia answers a
  // reload of the same dashboard; the widget must show the new payload.
  let server: StubServer
  let schema: Dashboard

  async function renderAt(initial: Dashboard, xitekit: Xitekit = createXitekit()): Promise<Mounted> {
    server = installInertiaServer()
    schema = initial
    server.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema, xk: app } } }))
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, xitekit, '/admin')
    await flush(10)
    return mounted
  }

  async function reloadWith(next: Dashboard): Promise<void> {
    schema = next
    router.reload()
    await flush(20)
  }

  function widget(): Element | null {
    return mounted!.root.querySelector('[data-xk="table-widget"]')
  }

  afterEach(() => {
    server?.restore()
  })

  it('shows new embedded data without a request, in the same widget', async () => {
    const calls = stubFetch(() => json(200, response))
    const overview = fixture<Dashboard>('dashboard/valid/overview.json')
    await renderAt(overview)
    const before = widget()
    expect(before?.textContent).toContain('ORD-0042')
    const next = structuredClone(overview)
    const table = next.widgets.find((entry) => entry.type === 'table') as unknown as {
      data: { rows: { cells: Record<string, Record<string, unknown>> }[] }
    }
    table.data.rows[0]!.cells.number = { v: 'ORD-9001' }
    table.data.rows[0]!.cells.total = { masked: true, v: '•••' }
    await reloadWith(next)
    expect(server.requests.map((request) => request.method)).toEqual(['GET'])
    expect(widget()).toBe(before)
    expect(widget()?.textContent).toContain('ORD-9001')
    expect(widget()?.textContent).not.toContain('ORD-0042')
    expect(widget()?.textContent).not.toContain('$120.00')
    expect(calls).toEqual([])
  })

  it('loads a lazy widget again when its url changes', async () => {
    const OTHER_URL = '/_xk/dashboard/admin.sales/widgets/other'
    const other = structuredClone(response) as { data: { rows: { cells: Record<string, unknown> }[] } }
    other.data.rows[0]!.cells.number = { v: 'ORD-7777' }
    const calls = stubFetch((url) => json(200, url === OTHER_URL ? other : response))
    await renderAt(lazyDashboard(LAZY_URL))
    const before = widget()
    expect(before?.textContent).toContain('ORD-0042')
    await reloadWith(lazyDashboard(OTHER_URL))
    expect(widget()).toBe(before)
    expect(calls.map((call) => call.url)).toEqual([LAZY_URL, OTHER_URL])
    expect(widget()?.getAttribute('data-xk-state')).toBe('ready')
    expect(widget()?.textContent).toContain('ORD-7777')
  })

  it('a new url drops a failed query reload: no failure, no old query, no stale base', async () => {
    const OTHER_URL = '/_xk/dashboard/admin.sales/widgets/other'
    const searchable = structuredClone(response) as { table: Record<string, unknown> }
    searchable.table.search = { enabled: true, fields: ['number'] }
    const calls = stubFetch((url) => (url.includes('?') ? json(500, {}) : json(200, searchable)))
    const withSearch = (url: string): Dashboard => {
      const next = lazyDashboard(url)
      ;(next.widgets[0] as unknown as { features: unknown }).features = { search: true }
      return next
    }
    await renderAt(withSearch(LAZY_URL))
    const input = widget()!.querySelector<HTMLInputElement>('input[name="search"]')!
    input.value = 'ORD'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    widget()!.querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush(15)
    expect(widget()?.querySelector('[data-xk="widget-failure"]')).not.toBeNull()
    await reloadWith(withSearch(OTHER_URL))
    expect(calls.map((call) => call.url)).toEqual([LAZY_URL, `${LAZY_URL}?search=ORD`, OTHER_URL])
    expect(widget()?.getAttribute('data-xk-state')).toBe('ready')
    expect(widget()?.querySelector('[data-xk="widget-failure"]')).toBeNull()
    expect(widget()?.querySelector<HTMLInputElement>('input[name="search"]')?.value).toBe('')
  })

  it('does not fetch an unchanged lazy url again', async () => {
    const calls = stubFetch(() => json(200, response))
    await renderAt(lazyDashboard(LAZY_URL))
    const before = widget()
    await reloadWith(lazyDashboard(LAZY_URL))
    await reloadWith(lazyDashboard(LAZY_URL))
    expect(widget()).toBe(before)
    expect(calls).toHaveLength(1)
    expect(widget()?.getAttribute('data-xk-state')).toBe('ready')
  })

  it.each([401, 419])('does not loop after HTTP %i: the reload keeps the widget expired, retry loads it again', async (status) => {
    let answer = status
    const calls = stubFetch(() => json(answer, answer === 200 ? response : {}))
    // The default session-expiry handling: reload the current page.
    const onSessionExpired = vi.fn(() => router.reload())
    await renderAt(lazyDashboard(LAZY_URL), createXitekit({ onSessionExpired }))
    await flush(20)
    expect(server.requests.length).toBeGreaterThanOrEqual(1)
    expect(calls).toHaveLength(1)
    expect(onSessionExpired).toHaveBeenCalledOnce()
    expect(widget()?.getAttribute('data-xk-state')).toBe('expired')
    const retry = mounted!.root.querySelector<HTMLButtonElement>('[data-xk="widget-retry"]')
    expect(retry).not.toBeNull()
    answer = 200
    retry!.click()
    await flush(10)
    expect(calls).toHaveLength(2)
    expect(widget()?.getAttribute('data-xk-state')).toBe('ready')
  })
})

describe('stat value types (D55)', () => {
  it('shows text, date, datetime, badge and link values', async () => {
    const page = await render(fixture<Dashboard>('dashboard/valid/stat-values.json'))
    const value = (id: string) => page.root.querySelector(`[data-xk-widget="${id}"] [data-xk="stat-value"]`)
    expect(value('plan')?.textContent?.trim()).toBe('Business annual')
    expect(value('last-order')?.textContent?.trim()).toBe('Dec 1, 2026')
    expect(value('last-refund')?.textContent?.trim()).toBe(en['ui.dashboard.no_value'])
    expect(value('last-refund')?.hasAttribute('data-xk-empty')).toBe(true)
    expect(value('sync-status')?.getAttribute('data-xk-value-type')).toBe('badge')
    expect(value('sync-status')?.textContent?.trim()).toBe('Healthy')
    expect(value('latest-invoice')?.getAttribute('href')).toBe('/admin/invoices/42')
    expect(value('latest-invoice')?.textContent?.trim()).toBe('INV-0042')
    expect(page.root.querySelector('[data-xk-widget="latest-invoice"] [data-xk="stat-delta"]')).toBeNull()
  })

  it.each(fixtureDir<StatWidget>('dashboard/defs/stat/invalid').filter(([, stat]) => !('url' in stat) && 'value' in stat && 'valueType' in stat))(
    'shows a dash and nothing of the value for %s',
    (path, stat) => {
      // D115 item 2: a valueType from a later spec is "unsupported", still nothing of the value.
      expect(statDisplay(stat, 'en', stat.href !== undefined).kind).toBe(path.endsWith('unknown-value-type.json') ? 'unsupported' : 'invalid')
    },
  )

  it.each([
    ['a delta next to a valueType', { valueType: 'text', value: 'x', delta: { value: 1, direction: 'up' } }],
    ['an unknown valueType that is not a type name', { valueType: 'Percent!', value: 'x' }],
    ['a raw badge color', { valueType: 'badge', value: { text: 'OK', color: '#00ff00' } }],
    ['an absolute link', { valueType: 'link', value: { label: 'x', href: 'https://example.com/' } }],
    ['a javascript link', { valueType: 'link', value: { label: 'x', href: 'javascript:alert(1)' } }],
    ['a text over 120 code points', { valueType: 'text', value: 'x'.repeat(121) }],
    ['a datetime with an offset', { valueType: 'datetime', value: '2026-12-04T08:30:00+02:00' }],
    ['a date that is not a calendar date', { valueType: 'date', value: '2026-02-30' }],
  ])('refuses %s', (_name, part) => {
    expect(statDisplay(part, 'en').kind).toBe('invalid')
  })

  it('shows an unknown valueType as unsupported (D115)', () => {
    expect(statDisplay({ valueType: 'percent', value: 'x' }, 'en').kind).toBe('unsupported')
  })

  it('refuses a link stat with a card href', () => {
    expect(statDisplay({ valueType: 'link', value: { label: 'x', href: '/admin' } }, 'en', true).kind).toBe('invalid')
  })
})

describe('lazy stats (D56)', () => {
  const STAT_URL = '/_xk/dashboard/admin.dashboard/widgets/revenue-year'
  const lazyStat = (widget: Record<string, unknown> = {}): Dashboard =>
    ({ $v: 1, kind: 'dashboard', id: 'admin.dashboard', title: 'Dashboard', grid: { cols: 12 }, widgets: [{ type: 'stat', id: 's', label: 'Revenue', url: STAT_URL, ...widget }] }) as Dashboard
  const stat = () => mounted!.root.querySelector('[data-xk-widget="s"]')

  it.each(fixtureDir<{ valueType?: string }>('dashboard/defs/statWidgetResponse/valid'))('loads %s', async (_path, answer) => {
    stubFetch(() => json(200, answer))
    const result = await loadStatWidget(STAT_URL, answer.valueType)
    expect(result.state).toBe('ready')
    expect(result.state === 'ready' && statDisplay(result.part, 'en').kind).not.toBe('invalid')
  })

  // The money scale (S4) is a server-side check:schema rule; the client formats money with the CLDR scale and does not refuse it.
  it.each(refusedFixtureDir<{ valueType?: string }>('dashboard/defs/statWidgetResponse/invalid').filter(([path]) => !path.includes('money')))('shows the error state for %s', async (_path, answer) => {
    stubFetch(() => json(200, answer))
    const valueType = typeof answer.valueType === 'string' ? answer.valueType : undefined
    const result = await loadStatWidget(STAT_URL, valueType)
    expect(result.state === 'ready' ? statDisplay(result.part, 'en').kind : result.state).toMatch(/^(invalid|error)$/)
  })

  it('shows the period of a lazy delta after the change (D64)', async () => {
    const answer = fixture<{ delta: { label: string } }>('dashboard/defs/statWidgetResponse/valid/delta-label.json')
    stubFetch(() => json(200, answer))
    await render(lazyStat())
    const delta = stat()?.querySelector('[data-xk="stat-delta"]')
    expect(delta?.querySelector('[data-xk="stat-delta-period"]')?.textContent).toBe(answer.delta.label)
    expect(delta?.textContent).toBe(`${en['ui.dashboard.delta_down']} 0.5% ${answer.delta.label}`)
  })

  it('refuses an answer whose valueType is not the widget’s', async () => {
    stubFetch(() => json(200, { valueType: 'date', value: '2026-12-01' }))
    expect(await loadStatWidget(STAT_URL, undefined)).toEqual({ state: 'error', reason: 'invalid' })
    expect(await loadStatWidget(STAT_URL, 'datetime')).toEqual({ state: 'error', reason: 'invalid' })
  })

  it('requests nothing for a url outside the widget namespace', async () => {
    const calls = stubFetch(() => json(200, { value: 1 }))
    expect(await loadStatWidget('/admin/../_xk/x', undefined)).toEqual({ state: 'error', reason: 'refused' })
    expect(calls).toEqual([])
  })

  it('shows a skeleton, then the value; one GET per mount', async () => {
    let release: (response: Response) => void = () => undefined
    const calls = stubFetch(() => new Promise<Response>((resolve) => (release = resolve)))
    mounted = await mount(XitekitPage, { schema: lazyStat(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(2)
    expect(stat()?.querySelector('[data-xk="stat-loading"]')).not.toBeNull()
    expect(stat()?.querySelector('[aria-busy="true"]')).not.toBeNull()
    release(json(200, { value: 42, delta: { value: '12.5', direction: 'up', tone: 'success', unit: 'percent' } }))
    await flush(10)
    expect(stat()?.querySelector('[data-xk="stat-value"]')?.textContent?.trim()).toBe('42')
    expect(stat()?.querySelector('[data-xk="stat-delta"]')?.getAttribute('data-xk-direction')).toBe('up')
    expect(calls).toHaveLength(1)
  })

  it.each([
    [403, 'forbidden', false],
    [404, 'not_found', false],
    [500, 'error', true],
  ])('shows HTTP %i as %s', async (status, state, retry) => {
    stubFetch(() => json(status, { message: 'Server says no' }))
    await render(lazyStat())
    const shown = stat()?.querySelector('[data-xk="stat-state"]')
    expect(shown?.getAttribute('data-xk-state')).toBe(state)
    expect(stat()?.textContent).not.toContain('Server says no')
    expect(stat()?.querySelector('[data-xk="stat-retry"]') !== null).toBe(retry)
  })

  it('retries an invalid answer on request', async () => {
    let answer: unknown = { value: 1.5 }
    const calls = stubFetch(() => json(200, answer))
    await render(lazyStat())
    expect(stat()?.querySelector('[data-xk="stat-state"]')?.getAttribute('data-xk-state')).toBe('error')
    answer = { value: 7 }
    ;(stat()?.querySelector('[data-xk="stat-retry"]') as HTMLElement).click()
    await flush(10)
    expect(stat()?.querySelector('[data-xk="stat-value"]')?.textContent?.trim()).toBe('7')
    expect(calls).toHaveLength(2)
  })

  it('shows the 429 message and does not retry before Retry-After (D50)', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ message: 'Slow down.' }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } }))
    await render(lazyStat())
    expect(stat()?.querySelector('[data-xk="stat-message"]')?.textContent).toBe('Slow down.')
    ;(stat()?.querySelector('[data-xk="stat-retry"]') as HTMLElement).click()
    await flush(10)
    expect(calls).toHaveLength(1)
  })

  it('shows no_value for a lazy null with a valueType', async () => {
    stubFetch(() => json(200, { valueType: 'date', value: null }))
    await render(lazyStat({ valueType: 'date' }))
    expect(stat()?.querySelector('[data-xk="stat-value"]')?.textContent?.trim()).toBe(en['ui.dashboard.no_value'])
  })
})

describe('widget state in the page URL (D72)', () => {
  const twoTables = fixture<Dashboard>('dashboard/valid/two-tables-history.json')
  const ORDERS = '/_xk/dashboard/admin.customer/widgets/orders'
  const REFUNDS = '/_xk/dashboard/admin.customer/widgets/refunds'

  function answer(meta: Record<string, unknown>, table: Record<string, unknown> = {}): Record<string, unknown> {
    const base = structuredClone(response) as { table: Record<string, unknown>; data: { meta: Record<string, unknown> } }
    return { table: { ...base.table, ...table }, data: { ...base.data, meta: { ...base.data.meta, lastPage: 9, ...meta } } }
  }

  async function renderAt(url: string): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema: twoTables, xk: app, errors: {} }, createXitekit(), url)
    await flush(30)
    return mounted
  }

  function location(): string {
    return `${window.location.pathname}${decodeURIComponent(window.location.search)}`
  }

  it('restores each widget from its own keys and leaves other keys alone', async () => {
    const calls = stubFetch(() => json(200, answer({})))
    window.history.replaceState(null, '', '/admin?tab=x&orders[page]=2&refunds[page]=3&ghost[page]=9&orders[sort]=x')
    await renderAt('/admin?tab=x&orders%5Bpage%5D=2&refunds[page]=3&ghost[page]=9&orders[sort]=x')
    expect(calls.map((call) => call.url).sort()).toEqual([`${ORDERS}?page=2&sort=x`, `${REFUNDS}?page=3`])
    // Both answers are page 1, default sort: each widget's keys go, the rest stays in order.
    expect(location()).toBe('/admin?tab=x&ghost[page]=9')
  })

  it('writes the applied state after an answer, without a request to the page', async () => {
    stubFetch((url) => json(200, answer(url.startsWith(ORDERS) ? { page: 4, perPage: 5 } : { page: 2 })))
    await renderAt('/admin?tab=x')
    expect(location()).toMatch(/^\/admin\?tab=x&(orders\[page\]=4&refunds\[page\]=2|refunds\[page\]=2&orders\[page\]=4)$/)
  })

  it('drops the keys of a filter the endpoint refuses, keeps its message, and asks once more', async () => {
    const table = {
      filters: [{ name: 'status', type: 'select', default: 'open', options: [{ value: 'open', label: 'Open' }, { value: 'paid', label: 'Paid' }] }],
    }
    const calls = stubFetch((url) => {
      if (url.startsWith(ORDERS) && url.includes('filter%5Bstatus%5D=nope') === false && url.includes('filter[status]=nope')) {
        return json(422, { message: 'Invalid.', errors: { 'filter.status': ['Unknown status.'] } })
      }
      return json(200, answer({}, table))
    })
    await renderAt('/admin?orders[filter][status]=nope&orders[page]=2')
    const orders = calls.filter((call) => call.url.startsWith(ORDERS)).map((call) => call.url)
    // The table arrives with the retry; its filter has a default, so its blank form follows once.
    expect(orders).toEqual([`${ORDERS}?filter[status]=nope&page=2`, `${ORDERS}?page=2`, `${ORDERS}?page=2&filter[status]=`])
    expect(location()).toContain('orders[filter][status]=')
    expect(location()).not.toContain('nope')
    expect(mounted!.root.querySelector('[data-xk-widget="orders"]')?.textContent).toContain('Unknown status.')
  })

  it('shows the error state when the retry fails too, and does not retry again', async () => {
    const calls = stubFetch((url) =>
      url.startsWith(ORDERS) ? json(422, { message: 'Invalid.', errors: { 'filter.status': ['Unknown status.'] } }) : json(200, answer({})),
    )
    await renderAt('/admin?orders[filter][status]=nope')
    expect(calls.filter((call) => call.url.startsWith(ORDERS))).toHaveLength(2)
    expect(mounted!.root.querySelector('[data-xk-widget="orders"] [data-xk="widget-alert"]')).not.toBeNull()
  })

  it('reads nothing and writes nothing without history', async () => {
    const plain = structuredClone(twoTables) as unknown as { widgets: { features: Record<string, boolean> }[] }
    for (const widget of plain.widgets) {
      delete widget.features.history
    }
    const calls = stubFetch(() => json(200, answer({ page: 3 })))
    window.history.replaceState(null, '', '/admin?orders[page]=2')
    mounted = await mount(XitekitPage, { schema: plain, xk: app, errors: {} }, createXitekit(), '/admin?orders[page]=2')
    await flush(30)
    expect(calls.map((call) => call.url).sort()).toEqual([ORDERS, REFUNDS])
    expect(location()).toBe('/admin?orders[page]=2')
  })
})
