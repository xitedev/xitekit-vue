// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps } from '../src/index.ts'
import { appShared, dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const app = appShared<SharedProps>()
const WIDGET_URL = '/_xk/dashboard/admin.sales/widgets/menu-items'
const REORDER_URL = '/_xk/table/admin.sales.menu-items/reorder'

type Call = { url: string; init: RequestInit; body?: unknown }
type Answer = { table: Record<string, unknown>; data: { rows: { key: number }[]; meta: Record<string, unknown> } }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  useToast().clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function answer(patch: { meta?: Record<string, unknown>; table?: Record<string, unknown> } = {}): Answer {
  const base = fixture<Answer>('dashboard/defs/tableWidgetResponse/valid/sortable-rows.json')
  return { table: { ...base.table, ...patch.table }, data: { ...base.data, meta: { ...base.data.meta, ...patch.meta } } }
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

/** `widget` answers each widget GET; `reorder` each reorder POST. */
function stub(widget: () => Response, reorder: () => Response | Promise<Response> = () => new Response(null, { status: 204 })): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      calls.push({ url, init, body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined })
      return url === REORDER_URL ? reorder() : widget()
    }),
  )
  return calls
}

async function render(schema: unknown = fixture('dashboard/valid/lazy-table-reorder.json'), xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, xitekit, '/admin')
  await flush(10)
  return mounted
}

const widget = () => mounted!.root.querySelector('[data-xk-widget="menu-items"]')!
const titles = () => [...widget().querySelectorAll('tbody tr')].map((row) => row.querySelectorAll('td')[1]?.textContent?.trim())
const up = (index: number) => widget().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[index]!
const down = (index: number) => widget().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[index]!
const reorders = (calls: Call[]) => calls.filter((call) => call.url === REORDER_URL)
const gets = (calls: Call[]) => calls.filter((call) => call.url.startsWith(WIDGET_URL))

describe('reorder in lazy table widgets (D92)', () => {
  it('moves two adjacent rows on screen with an order call, then re-requests the widget', async () => {
    const calls = stub(() => json(200, answer()))
    await render()
    expect(titles()).toEqual(['Home', 'Catalog', 'Contacts'])
    up(1).click()
    await flush(10)
    const [call] = reorders(calls)
    expect(call!.body).toEqual({ op: 'order', keys: [9, 7] })
    expect(new Headers(call!.init.headers).get('X-Xitekit')).toBe('1')
    expect(gets(calls)).toHaveLength(2)
    down(1).click()
    await flush(10)
    expect(reorders(calls)[1]!.body).toEqual({ op: 'order', keys: [4, 9] })
  })

  it('never moves past the rows on screen, whatever the page', async () => {
    stub(() => json(200, answer({ meta: { page: 2, lastPage: 3, total: 30 } })))
    await render()
    expect(up(0).disabled).toBe(true)
    expect(down(2).disabled).toBe(true)
    expect(up(1).disabled).toBe(false)
  })

  it('sends the rows on screen in their new order on a drop', async () => {
    const calls = stub(() => json(200, answer()))
    await render()
    const handles = widget().querySelectorAll<HTMLElement>('[data-xk="row-drag"]')
    const rows = widget().querySelectorAll<HTMLElement>('tbody tr')
    handles[0]!.dispatchEvent(new Event('dragstart', { bubbles: true }))
    rows[2]!.querySelector('td')!.dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true }))
    rows[2]!.querySelector('td')!.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
    await flush(10)
    expect(reorders(calls)[0]!.body).toEqual({ op: 'order', keys: [9, 4, 7] })
  })

  it.each([
    ['another sort', { meta: { sort: '-position' } }],
    ['a filter', { meta: { filters: { status: 'x' } } }],
    ['a search term', { meta: { search: { term: 'a', fields: {}, strict: false } } }],
    ['a field search', { meta: { search: { term: '', fields: { title: 'a' }, strict: false } } }],
    ['a descending default', { meta: { sort: '-position' }, table: { sort: { allowed: [], default: '-position' } } }],
  ])('is disabled with a hint outside the default order: %s', async (_name, patch) => {
    const calls = stub(() => json(200, answer(patch)))
    await render()
    expect([...widget().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"], [data-xk="row-move-down"]')].every((button) => button.disabled)).toBe(true)
    expect(widget().querySelector('[data-xk="row-reorder"]')?.getAttribute('title')).toBe(en['ui.table.reorder_default_order'])
    widget().querySelector('[data-xk="row-drag"]')!.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    await flush()
    expect(reorders(calls)).toEqual([])
  })

  it('offers nothing without the flag, without a drag_handle column or without sortableRows', async () => {
    stub(() => json(200, answer()))
    const dashboard = fixture<{ widgets: Record<string, unknown>[] }>('dashboard/valid/lazy-table-reorder.json')
    const off = { ...dashboard, widgets: dashboard.widgets.map((w) => (w.id === 'menu-items' ? { ...w, features: { pagination: true } } : w)) }
    await render(off)
    expect(widget().querySelector('[data-xk="row-reorder"]')).toBeNull()
    expect(widget().querySelectorAll('thead th')).toHaveLength(2)
    mounted!.unmount()
    stub(() => {
      const base = answer()
      return json(200, { ...base, table: { ...base.table, columns: (base.table.columns as { type: string }[]).filter((column) => column.type !== 'drag_handle') } })
    })
    await render()
    expect(widget().querySelector('[data-xk="row-reorder"]')).toBeNull()
    mounted!.unmount()
    stub(() => json(200, answer({ table: { sortableRows: false } })))
    await render()
    expect(widget().querySelector('[data-xk="row-reorder"]')).toBeNull()
  })

  it.each([
    [403, en['ui.state.forbidden']],
    [404, en['ui.state.not_found']],
    [400, en['ui.state.error']],
  ])('rolls back a %i, shows the server message as text, then re-requests', async (status, title) => {
    const calls = stub(() => json(200, answer()), () => json(status, { message: 'No <b>way</b>' }))
    await render()
    up(1).click()
    await flush(10)
    expect(titles()).toEqual(['Home', 'Catalog', 'Contacts'])
    expect(document.body.textContent).toContain(title)
    expect(document.body.textContent).toContain('No <b>way</b>')
    expect(document.body.querySelector('b')).toBeNull()
    expect(gets(calls)).toHaveLength(2)
  })

  it('does not re-request after a 429 or a session expiry', async () => {
    const onSessionExpired = vi.fn()
    let status = 429
    const calls = stub(() => json(200, answer()), () => json(status, { message: 'Slow down' }, { 'Retry-After': '30' }))
    await render(undefined, createXitekit({ onSessionExpired }))
    up(1).click()
    await flush(10)
    expect(titles()).toEqual(['Home', 'Catalog', 'Contacts'])
    expect(document.body.textContent).toContain('Slow down')
    expect(gets(calls)).toHaveLength(1)
    status = 419
    up(1).click()
    await flush(10)
    expect(onSessionExpired).toHaveBeenCalledWith(419)
    expect(gets(calls)).toHaveLength(1)
  })

  it('keeps the controls disabled while the move is on its way', async () => {
    let release: (response: Response) => void = () => undefined
    const calls = stub(() => json(200, answer()), () => new Promise<Response>((resolve) => (release = resolve)))
    await render()
    up(1).click()
    await flush()
    expect(titles()).toEqual(['Catalog', 'Home', 'Contacts'])
    expect(up(2).disabled).toBe(true)
    down(0).click()
    await flush()
    expect(reorders(calls)).toHaveLength(1)
    release(new Response(null, { status: 204 }))
    await flush(10)
  })

  it('never reorders an embedded widget, even with the flag', async () => {
    const base = answer()
    const schema = {
      $v: 1,
      kind: 'dashboard',
      id: 'admin.x',
      widgets: [{ type: 'table', id: 'menu-items', table: base.table, data: base.data, features: { reorder: true } }],
    }
    stub(() => json(200, base))
    await render(schema)
    expect(widget().querySelector('[data-xk="row-reorder"]')).toBeNull()
  })
})
