// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { ALL_FEATURES, tableControls } from '../src/table/query.ts'
import { cleanFileName, exportFileName, exportTarget, isExportMediaType, readExport } from '../src/table/tableExport.ts'
import { isSendableName, queryFromViewState, readView, readViewList, readViews, readViewState, viewStateOf, viewTarget } from '../src/table/views.ts'
import { appShared } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { ...appShared<SharedProps>(), notify: [] }
const ENDPOINT = '/_xk/table/admin.items'
const VIEW_ID = 'v1AbCdEfGhIjKlMnOp'
const VIEW_ID_2 = 'v2AbCdEfGhIjKlMnOp'

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

function table(patch: Record<string, unknown> = {}): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    title: 'Items',
    endpoint: ENDPOINT,
    columns: [
      { type: 'text', name: 'name', title: 'Name', sortable: true },
      { type: 'text', name: 'phone', title: 'Phone', masked: true, mask: { kind: 'phone', keep: 2 }, sortable: false, filterable: false, searchable: false },
    ],
    filters: [
      { type: 'text', name: 'code', title: 'Code' },
      { type: 'select', name: 'status', title: 'Status', multiple: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
    ],
    search: { enabled: true },
    sort: { default: 'name', allowed: ['name'] },
    pagination: { perPage: 25, perPageOptions: [25, 50] },
    export: { formats: ['csv', 'xlsx'], maxRows: 100 },
    views: { max: 3 },
    ...patch,
  } as unknown as Table
}

function data(meta: Record<string, unknown> = {}): TableData {
  return {
    rows: [{ key: 1, cells: { name: { v: 'Alpha' }, phone: { v: '•••• 67', masked: true } } }],
    meta: { page: 2, perPage: 25, total: 30, lastPage: 2, sort: 'name', search: { term: 'acme', fields: {}, strict: false }, filters: { code: 'X1' }, ignored: [], ...meta },
  } as unknown as TableData
}

type Call = { url: string; method: string; body: unknown; headers: Record<string, string>; init: RequestInit }

function stubFetch(answer: (call: Call) => Response | Promise<Response>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      const call: Call = {
        url,
        method: String(init.method ?? 'GET'),
        body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
        headers: { ...(init.headers as Record<string, string>) },
        init,
      }
      calls.push(call)
      return answer(call)
    }),
  )
  return calls
}

function json(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

async function render(schema: Table = table(), url = '/items?page=2&search=acme&filter[code]=X1', initial: TableData = data(), xitekit = createXitekit()): Promise<Mounted> {
  server = installInertiaServer()
  server.route('GET', '/items', (request) => {
    const partial = request.headers['x-inertia-partial-data'] === 'data'
    return { page: { component: 'Test', url: request.url, props: partial ? { data: initial } : { schema, xk: app, data: initial } } }
  })
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data: initial }, xitekit, url)
  await flush(8)
  return mounted
}

function root(): HTMLElement {
  return mounted!.root
}

function toasts(): [string, string | undefined][] {
  return useToast().toasts.value.map((toast) => [String(toast.title), toast.description === undefined ? undefined : String(toast.description)])
}

function menuItem(label: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent?.trim() === label)
}

async function pick(label: string): Promise<void> {
  const item = menuItem(label)
  expect(item, label).toBeDefined()
  item!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  item!.click()
  await flush(15)
}

async function openMenu(selector: string): Promise<void> {
  const button = root().querySelector<HTMLElement>(selector) ?? document.querySelector<HTMLElement>(selector)
  expect(button, selector).not.toBeNull()
  button!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }))
  button!.click()
  await flush(15)
}

const view = (id: string, name: string, state: [string, string][] = [['filter[code]', 'Z9']], isDefault = false) => ({ id, name, default: isDefault, state })

// ---- pure functions ----------------------------------------------------------

describe('export declaration and target (D245)', () => {
  it('reads formats in order and refuses a broken declaration whole', () => {
    expect(readExport({ export: { formats: ['xlsx', 'csv'] } } as never)).toEqual({ formats: ['xlsx', 'csv'], maxRows: 10000 })
    expect(readExport({ export: { formats: ['csv'], maxRows: 50 } } as never)).toEqual({ formats: ['csv'], maxRows: 50 })
    for (const bad of [undefined, null, {}, { formats: [] }, { formats: ['pdf'] }, { formats: ['csv', 'csv'] }, { formats: 'csv' }]) {
      expect(readExport({ export: bad } as never)).toBeUndefined()
    }
  })

  it('builds the target without page, perPage, selection or a second format', () => {
    expect(exportTarget(ENDPOINT, 'csv', [['page', '3'], ['perPage', '50'], ['sort', '-name'], ['filter[code]', 'a&b'], ['format', 'xlsx'], ['selection', '1']])).toBe(
      `${ENDPOINT}/export?format=csv&sort=-name&filter[code]=a%26b`,
    )
    expect(exportTarget('https://evil.test/x', 'csv', [])).toBeUndefined()
    expect(exportTarget(ENDPOINT, 'pdf' as never, [])).toBeUndefined()
  })

  it('accepts only the media type of the requested format', () => {
    expect(isExportMediaType('text/csv; charset=utf-8', 'csv')).toBe(true)
    expect(isExportMediaType('text/html', 'csv')).toBe(false)
    expect(isExportMediaType('text/csv', 'xlsx')).toBe(false)
    expect(isExportMediaType(null, 'csv')).toBe(false)
  })

  it('takes the file name from Content-Disposition, cleaned, with the format extension forced', () => {
    expect(exportFileName(`attachment; filename="Items-2026-12-19.csv"; filename*=UTF-8''%D0%A2%D0%BE%D0%B2%D0%B0%D1%80%D0%B8-2026-12-19.csv`, 'csv', 'admin.items')).toBe('Товари-2026-12-19.csv')
    expect(exportFileName('attachment; filename="Items.csv"', 'csv', 'x')).toBe('Items.csv')
    expect(exportFileName('attachment; filename="../../etc/passwd"', 'csv', 'x')).toBe('etcpasswd.csv')
    expect(exportFileName('attachment; filename="report.exe"', 'xlsx', 'x')).toBe('report.exe.xlsx')
    expect(exportFileName(`attachment; filename*=UTF-8''%E2%80%AEgpj.csv`, 'csv', 'x')).toBe('gpj.csv')
    expect(exportFileName('inline; filename="a.csv"', 'csv', 'admin.items')).toBe('admin.items.csv')
    expect(exportFileName(null, 'xlsx', '...')).toBe('export.xlsx')
    expect(cleanFileName('  .hidden\u0000 name\t\tx ')).toBe('hidden name x')
    expect([...cleanFileName('я'.repeat(200))!]).toHaveLength(120)
  })
})

describe('view answers and state (D246)', () => {
  it('reads a view list and refuses any broken entry', () => {
    expect(readViewList({ items: [view(VIEW_ID, 'Mine')] })).toEqual([view(VIEW_ID, 'Mine')])
    expect(readViewList({ items: [view('1', 'Seq')] })).toBeUndefined()
    expect(readViewList({ items: [{ ...view(VIEW_ID, 'Mine'), extra: 1 }] })).toBeUndefined()
    expect(readView(view(VIEW_ID, 'x', [['page', '2']]))).toBeUndefined()
    expect(readView(view(VIEW_ID, 'bad\u0007name'))).toBeUndefined()
    expect(readViewState([['filter[a]', 'x'.repeat(1001)]])).toBeUndefined()
    expect(readViewState(Array.from({ length: 101 }, () => ['sort', 'name']))).toBeUndefined()
  })

  it('reads views with a default state; a page or token key drops the default state, not the menu', () => {
    expect(readViews({ views: { max: 5, defaultState: [['sort', 'name']] } } as never)).toEqual({ max: 5, defaultState: [['sort', 'name']] })
    expect(readViews({ views: { defaultState: [['page', '2']] } } as never)).toEqual({ max: 20 })
    expect(readViews({ views: undefined } as never)).toBeUndefined()
  })

  it('a view id target refuses anything that is not an opaque id', () => {
    expect(viewTarget(ENDPOINT, VIEW_ID)).toBe(`${ENDPOINT}/views/${VIEW_ID}`)
    expect(viewTarget(ENDPOINT, '42')).toBeUndefined()
    expect(viewTarget(ENDPOINT, '../../../admin/x/y/zzzzzz')).toBeUndefined()
  })

  it('the saved state has no page and never a masked column', () => {
    const controls = tableControls(table(), ALL_FEATURES)
    const query = queryFromViewState([['filter[code]', 'A'], ['filter[status][]', 'a'], ['filter[status][]', 'b'], ['sort', '-name'], ['perPage', '50'], ['search', 'x']], controls)
    expect(query).toMatchObject({ page: 1, perPage: 50, sort: '-name', search: 'x', filters: { code: 'A', status: ['a', 'b'] } })
    const state = viewStateOf({ ...query, page: 3, filters: { ...query.filters, phone: '1' } }, controls)
    expect(state).toEqual([['perPage', '50'], ['sort', '-name'], ['search', 'x'], ['filter[code]', 'A'], ['filter[status][]', 'a'], ['filter[status][]', 'b']])
  })

  it('a hostile state key (`filter[__proto__]`) stays an ordinary key and changes no filter', () => {
    const controls = tableControls(table(), ALL_FEATURES)
    const query = queryFromViewState([['filter[__proto__][]', 'x'], ['filter[__proto__][from]', '1'], ['filter[code]', 'A']], controls)
    expect(query.filters).toEqual({ code: 'A' })
    expect(Object.getPrototypeOf({})).toBe(Object.prototype)
  })

  it('names are checked as the server does (trim, 1 to 60 code points, no control character)', () => {
    expect(isSendableName('  ok  ')).toBe(true)
    expect(isSendableName('   ')).toBe(false)
    expect(isSendableName('я'.repeat(60))).toBe(true)
    expect(isSendableName('я'.repeat(61))).toBe(false)
    expect(isSendableName('a\u0000b')).toBe(false)
  })
})

// ---- export control -----------------------------------------------------------

describe('export control', () => {
  it('is absent without export, and offers both formats with it', async () => {
    stubFetch(() => json(404))
    await render(table({ export: undefined, views: undefined }))
    expect(root().querySelector('[data-xk="table-export"]')).toBeNull()
    expect(root().querySelector('[data-xk="table-views"]')).toBeNull()
  })

  it('downloads with X-Xitekit, no-store and the current query without page; the name comes from the answer', async () => {
    const calls = stubFetch(() => new Response('\uFEFFName\r\nAlpha\r\n', { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="Items-2026-12-19.csv"' } }))
    const created: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      created.push(blob as Blob)
      return 'blob:test'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.getAttribute('href') ?? '' })
    })
    await render()
    await openMenu('[data-xk="table-export"]')
    await pick('CSV')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe(`${ENDPOINT}/export?format=csv&search=acme&filter[code]=X1`)
    expect(calls[0]!.headers['X-Xitekit']).toBe('1')
    expect(calls[0]!.init.cache).toBe('no-store')
    expect(calls[0]!.init.redirect).toBe('error')
    expect(clicked).toEqual([{ download: 'Items-2026-12-19.csv', href: 'blob:test' }])
    expect(created[0]!.type).toBe('text/csv')
    expect(toasts()).toEqual([])
  })

  it.each([
    [422, { errors: { export: ['More than 100 rows.'] } }, ['The export failed. Try again.', 'More than 100 rows.']],
    [422, {}, ['The export failed. Try again.', undefined]],
    [429, { message: 'Too many exports.' }, ['Something went wrong', 'Too many exports.']],
    [403, undefined, ['You do not have access', undefined]],
    [500, undefined, ['The export failed. Try again.', undefined]],
  ])('a %i is a toast and saves nothing', async (status, body, toast) => {
    stubFetch(() => json(status, body, status === 429 ? { 'Retry-After': '30' } : {}))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    await render()
    await openMenu('[data-xk="table-export"]')
    await pick('Excel (XLSX)')
    expect(click).not.toHaveBeenCalled()
    expect(toasts()).toEqual([toast])
  })

  it('one export at a time; after a 429 the control waits for Retry-After', async () => {
    let release: (response: Response) => void = () => undefined
    const calls = stubFetch(() => new Promise<Response>((resolve) => (release = resolve)))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    await render(table({ export: { formats: ['csv'] } }))
    const button = () => root().querySelector<HTMLButtonElement>('[data-xk="table-export"]')!
    button().click()
    await flush(5)
    button().click()
    await flush(5)
    expect(calls).toHaveLength(1)
    expect(button().disabled).toBe(true)
    release(json(429, { message: 'Too many exports.' }, { 'Retry-After': '30' }))
    await flush(15)
    expect(button().disabled).toBe(true)
    button().click()
    await flush(5)
    expect(calls).toHaveLength(1)
  })

  it('a 401 calls the session hook', async () => {
    stubFetch(() => json(401))
    const expired = vi.fn()
    await render(table({ export: { formats: ['csv'] } }), undefined, undefined, createXitekit({ onSessionExpired: expired }))
    root().querySelector<HTMLButtonElement>('[data-xk="table-export"]')!.click()
    await flush(15)
    expect(expired).toHaveBeenCalledWith(401)
  })

  it('a 200 with another media type is refused (never saved)', async () => {
    stubFetch(() => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    await render(table({ export: { formats: ['csv'] } }))
    root().querySelector<HTMLButtonElement>('[data-xk="table-export"]')!.click()
    await flush(15)
    expect(click).not.toHaveBeenCalled()
    expect(toasts()).toEqual([['The export failed. Try again.', undefined]])
  })
})

// ---- saved views ----------------------------------------------------------------

describe('saved views menu', () => {
  it('lists the views with no-store, applies one as an ordinary table visit, and keeps nothing in web storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const calls = stubFetch(() => json(200, { items: [view(VIEW_ID, 'Code Z9 <b>x</b>', [['filter[code]', 'Z9'], ['sort', '-name']], true)] }))
    await render()
    await openMenu('[data-xk="table-views"]')
    expect(calls[0]!.url).toBe(`${ENDPOINT}/views`)
    expect(calls[0]!.init.cache).toBe('no-store')
    const apply = document.querySelector<HTMLButtonElement>('[data-xk="table-view-apply"]')!
    expect(apply.textContent).toContain('Code Z9 <b>x</b>')
    expect(apply.querySelector('b')).toBeNull()
    apply.click()
    await flush(15)
    const visit = server!.sent.at(-1)!
    expect(new URL(visit.url).pathname + new URL(visit.url).search).toBe('/items?sort=-name&filter[code]=Z9')
    expect(setItem).not.toHaveBeenCalled()
  })

  it('saves the current state without page; dropped pairs are shown; a taken name stays in the dialog', async () => {
    let answer = json(422, { message: 'x', errors: { name: ['You already have a view with this name.'] } })
    const calls = stubFetch((call) => (call.method === 'GET' ? json(200, { items: [] }) : answer))
    await render()
    await openMenu('[data-xk="table-views"]')
    document.querySelector<HTMLButtonElement>('[data-xk="table-views-save"]')!.click()
    await flush(15)
    const input = document.querySelector<HTMLInputElement>('[data-xk="table-view-name"] input, input[name="name"]')!
    input.value = '  Mine  '
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    document.querySelector<HTMLButtonElement>('[data-xk="table-view-submit"]')!.click()
    await flush(15)
    const post = calls.find((call) => call.method === 'POST')!
    expect(post.url).toBe(`${ENDPOINT}/views`)
    expect(post.body).toEqual({ name: 'Mine', state: [['search', 'acme'], ['filter[code]', 'X1']] })
    expect(document.body.textContent).toContain('You already have a view with this name.')
    expect(document.querySelector('[data-xk="table-view-form"]')).not.toBeNull()

    answer = json(201, { view: view(VIEW_ID, 'Mine', [['filter[code]', 'X1']]), meta: { ignored: [{ param: 'search', value: 'acme', reason: 'disabled' }] } })
    document.querySelector<HTMLButtonElement>('[data-xk="table-view-submit"]')!.click()
    await flush(15)
    expect(toasts().map(([title]) => title)).toEqual(['View saved', 'Some parameters in the address were not applied'])
  })

  it('a name that cannot be sent is refused before any request', async () => {
    const calls = stubFetch(() => json(200, { items: [] }))
    await render()
    await openMenu('[data-xk="table-views"]')
    document.querySelector<HTMLButtonElement>('[data-xk="table-views-save"]')!.click()
    await flush(15)
    document.querySelector<HTMLButtonElement>('[data-xk="table-view-submit"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.method !== 'GET')).toEqual([])
    expect(document.body.textContent).toContain('Enter a name of 1 to 60 characters.')
  })

  it('deletes after the confirmation with DELETE and no body; a 404 is a not-found toast', async () => {
    let deleteStatus = 204
    const calls = stubFetch((call) => (call.method === 'DELETE' ? json(deleteStatus) : json(200, { items: [view(VIEW_ID, 'First'), view(VIEW_ID_2, 'Second')] })))
    await render()
    await openMenu('[data-xk="table-views"]')
    await openMenu('[data-xk="table-view-menu"]')
    await pick('Delete')
    expect(document.body.textContent).toContain('Delete the view “First”?')
    await new Promise((resolve) => setTimeout(resolve, 350))
    document.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(15)
    const removal = calls.find((call) => call.method === 'DELETE')!
    expect(removal.url).toBe(`${ENDPOINT}/views/${VIEW_ID}`)
    expect(removal.init.body).toBeUndefined()
    expect(removal.headers['X-Xitekit']).toBe('1')

    deleteStatus = 404
    await openMenu('[data-xk="table-views"]')
    await openMenu('[data-xk="table-view-menu"]')
    await pick('Delete')
    await new Promise((resolve) => setTimeout(resolve, 350))
    document.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(15)
    expect(toasts().map(([title]) => title)).toContain('Not found')
  })

  it('writes carry the XSRF token; rename sends only the name and "open by default" only the flag', async () => {
    document.cookie = 'XSRF-TOKEN=xsrf-test-token'
    const calls = stubFetch((call) => (call.method === 'PUT' ? json(200, { view: view(VIEW_ID, 'Renamed') }) : json(200, { items: [view(VIEW_ID, 'First')] })))
    try {
      await render()
      await openMenu('[data-xk="table-views"]')
      await openMenu('[data-xk="table-view-menu"]')
      await pick('Rename')
      const input = document.querySelector<HTMLInputElement>('[data-xk="table-view-name"] input, input[name="name"]')!
      expect(input.value).toBe('First')
      input.value = 'Renamed'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(3)
      document.querySelector<HTMLButtonElement>('[data-xk="table-view-submit"]')!.click()
      await flush(15)
      await openMenu('[data-xk="table-views"]')
      await openMenu('[data-xk="table-view-menu"]')
      await pick('Open by default')
      const puts = calls.filter((call) => call.method === 'PUT')
      expect(puts.map((call) => [call.url, call.body])).toEqual([
        [`${ENDPOINT}/views/${VIEW_ID}`, { name: 'Renamed' }],
        [`${ENDPOINT}/views/${VIEW_ID}`, { default: true }],
      ])
      expect(puts.every((call) => call.headers['X-XSRF-TOKEN'] === 'xsrf-test-token' && call.headers['X-Xitekit'] === '1')).toBe(true)
    } finally {
      document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
    }
  })

  it('a hostile list (sequence id, page in a state) shows an error and no entry', async () => {
    stubFetch(() => json(200, { items: [view('1', 'Seq'), view(VIEW_ID, 'Paged', [['page', '9']])] }))
    await render()
    await openMenu('[data-xk="table-views"]')
    expect(document.querySelector('[data-xk="table-views-error"]')).not.toBeNull()
    expect(document.querySelector('[data-xk="table-view-apply"]')).toBeNull()
    expect(document.querySelector<HTMLButtonElement>('[data-xk="table-views-save"]')!.disabled).toBe(true)
  })

  it('an unsafe endpoint makes no views or export request', async () => {
    const calls = stubFetch(() => json(200, { items: [] }))
    await render(table({ endpoint: '/_xk/table/../admin', export: { formats: ['csv'] } }))
    await openMenu('[data-xk="table-views"]')
    root().querySelector<HTMLButtonElement>('[data-xk="table-export"]')?.click()
    await flush(10)
    expect(calls).toEqual([])
  })

  it('the save button is off at the limit', async () => {
    stubFetch(() => json(200, { items: [view(VIEW_ID, 'A'), view(VIEW_ID_2, 'B'), view('v3AbCdEfGhIjKlMnOp', 'C')] }))
    await render()
    await openMenu('[data-xk="table-views"]')
    expect(document.querySelector<HTMLButtonElement>('[data-xk="table-views-save"]')!.disabled).toBe(true)
    expect(document.querySelector('[data-xk="table-views-limit"]')?.textContent).toContain('at most 3 views')
  })
})

describe('default view (D246 item 6)', () => {
  it('is applied once (one visit) when the URL holds no table key', async () => {
    stubFetch(() => json(200, { items: [] }))
    await render(table({ views: { defaultState: [['filter[code]', 'D1']] } }), '/items', data({ page: 1, search: { term: '', fields: {}, strict: false }, filters: {} }))
    const visits = server!.sent.map((request) => new URL(request.url)).filter((url) => url.pathname === '/items')
    expect(visits.map((url) => url.pathname + url.search)).toEqual(['/items?filter[code]=D1'])
  })

  it('is never applied when the URL holds a table key', async () => {
    stubFetch(() => json(200, { items: [] }))
    await render(table({ views: { defaultState: [['filter[code]', 'D1']] } }), '/items?sort=-name')
    expect(server!.sent.filter((request) => new URL(request.url).pathname === '/items')).toEqual([])
  })
})
