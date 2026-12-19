import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  PAGE_COMPONENT,
  TABLE_WITHOUT_ERRORS_PATH,
  REORDER_TABLE_PATH,
  buildPageObject,
  findTable,
  handleTableButton,
  handleFormOptions,
  handleTableOptions,
  handleTableVisit,
  handleWidget,
  lookupPage,
  mockHostMiddleware,
  readFixture,
  tableRoutes,
  widgetGates,
} from '../playground/vue-mock/inertia-mock-host.ts'
import { BRANDS, answerOptions, answerTable, parseQuery, type MockTable } from '../playground/vue-mock/mock-tables.ts'
import { isTableData, isTableSchema } from '../src/index.ts'

type Data = {
  rows: { key: number; cells: Record<string, { v?: unknown }> }[]
  meta: {
    page: number
    perPage: number
    total: number
    lastPage: number
    sort: string
    search: { term: string; fields: Record<string, string>; strict: boolean }
    filters: Record<string, unknown>
    ignored: { param: string; value?: string; reason: string }[]
  }
}

function table(path: string): MockTable {
  return findTable(path)!
}

function data(path: string, url = path): Data {
  const answer = answerTable(table(path), url)
  expect(answer.status).toBe(200)
  return (answer as unknown as { data: Data }).data
}

function names(result: Data): string[] {
  return result.rows.map((row) => String(row.cells.name?.v))
}

describe('mock table pages', () => {
  it('serves the table fixtures and the page table with synthetic rows that the renderer accepts', () => {
    expect(tableRoutes().map((route) => route.path)).toEqual(['/page/table', '/table/full', '/table/minimal', TABLE_WITHOUT_ERRORS_PATH, REORDER_TABLE_PATH])
    for (const route of tableRoutes()) {
      const page = buildPageObject(route.path)!
      expect(page.component).toBe(PAGE_COMPONENT)
      const expected = route.fixture === 'page/valid/table.json' ? readFixture<{ props: { schema: unknown } }>('page/valid/table.json').props.schema : readFixture(route.fixture)
      if (route.path === '/table/full') {
        // The fixture plus the synthetic row link command `open`, the global action fixture (D39), two synthetic bulk commands, the boolean filter fixture, export (D245) and views (D246).
        const { buttons, actions, filters, export: exported, views, ...rest } = page.props.schema as { buttons: { global: unknown[]; row: unknown[] }; actions: { key: string }[]; filters: unknown[]; export: unknown; views: unknown }
        expect(exported).toEqual({ formats: ['csv', 'xlsx'], maxRows: 50, filename: 'Items' })
        expect(views).toEqual({ max: 5 })
        const fixtureButtons = (expected as { buttons: { global: unknown[]; row: unknown[] } }).buttons
        expect(rest).toEqual(Object.fromEntries(Object.entries(expected as object).filter(([key]) => key !== 'buttons' && key !== 'actions' && key !== 'filters')))
        expect(filters).toEqual([...(expected as { filters: unknown[] }).filters, readFixture('filter/valid/boolean.json')])
        expect(buttons).toEqual({ global: [...fixtureButtons.global, readFixture('command/valid/global-action.json'), { key: 'refresh-prices', scope: 'global', kind: 'action', title: 'Refresh prices', icon: 'i-lucide-refresh-cw' }], row: [{ key: 'open', scope: 'row', kind: 'link', title: 'Open', icon: 'i-lucide-search' }, ...fixtureButtons.row] })
        expect(actions.slice(0, -2)).toEqual((expected as { actions: unknown[] }).actions)
        expect(actions.slice(-2).map((action) => action.key)).toEqual(['tag', 'archive-selected'])
      } else if (route.path === REORDER_TABLE_PATH) {
        expect(page.props.schema).toMatchObject({ id: 'mock.reorder', endpoint: '/_xk/table/mock.reorder', sortableRows: true, sort: { default: 'position' } })
      } else {
        expect(page.props.schema).toEqual(expected)
      }
      expect(isTableSchema(page.props.schema), route.path).toBe(true)
      expect(isTableData(page.props.data), route.path).toBe(true)
    }
    expect((lookupPage('/')!.props.routes as { path: string }[]).map((route) => route.path)).toEqual(
      expect.arrayContaining(['/table/full', '/table/minimal', '/page/table']),
    )
  })

  it('pages with page and perPage (the table size or a perPageOptions entry only)', () => {
    const first = data('/table/full')
    expect(first.meta).toMatchObject({ page: 1, perPage: 25, total: 57, lastPage: 3, sort: '-id' })
    expect(first.rows[0]!.key).toBe(57)
    const third = data('/table/full', '/table/full?page=3&perPage=50')
    expect(third.meta).toMatchObject({ page: 3, perPage: 50, lastPage: 2 })
    expect(third.rows).toEqual([])
    const odd = data('/table/full', '/table/full?perPage=7&page=-1')
    expect(odd.meta.perPage).toBe(25)
    expect(odd.meta.page).toBe(1)
    expect(odd.meta.ignored).toEqual([{ param: 'perPage', value: '7', reason: 'not_allowed' }])
  })

  it('sorts by allowed keys and reports the others (Q13)', () => {
    const result = data('/table/full', '/table/full?sort=name,-phone,nope,-created_at,name')
    expect(result.meta.sort).toBe('name')
    expect(names(result).slice(0, 3)).toEqual([...names(result)].sort((a, b) => a.localeCompare(b, 'en')).slice(0, 3))
    expect(result.meta.ignored).toEqual([
      { param: 'sort', value: '-phone', reason: 'masked' },
      { param: 'sort', value: 'nope', reason: 'unknown' },
      { param: 'sort', value: '-created_at', reason: 'unknown' },
    ])
  })

  it('searches every word in the search fields, search[key] on the allowlist, strict as a LIKE pattern', () => {
    const hybrid = data('/table/full', '/table/full?search=alpha%20gadget&perPage=100')
    expect(names(hybrid).length).toBeGreaterThan(0)
    expect(names(hybrid).every((name) => /alpha/i.test(name) && /gadget/i.test(name))).toBe(true)
    const field = data('/table/full', '/table/full?search[name]=gamma&search[phone]=1&search[sku]=2')
    expect(names(field).every((name) => /gamma/i.test(name))).toBe(true)
    expect(field.meta.search.fields).toEqual({ name: 'gamma' })
    expect(field.meta.ignored).toEqual([
      { param: 'search[phone]', reason: 'masked' },
      { param: 'search[sku]', reason: 'unknown' },
    ])
    const strict = data('/table/full', '/table/full?search=Beta%25&strict=1&perPage=100')
    expect(strict.meta.search).toEqual({ term: 'Beta%', fields: {}, strict: true })
    expect(names(strict).every((name) => name.startsWith('Beta'))).toBe(true)
    // minimal has no search: disabled (N2).
    expect(data('/table/minimal', '/table/minimal?search=x&strict=1').meta.ignored).toEqual([
      { param: 'search', value: 'x', reason: 'disabled' },
      { param: 'strict', value: '1', reason: 'disabled' },
    ])
  })

  it('filters by declared filters, reports unknown and masked ones, ignores the legacy string', () => {
    const result = data('/table/full', '/table/full?filter[brand_id]=3&filter[phone]=%2B1&filter[team_id]=20&filter=a:1;b:2&perPage=100')
    expect(result.rows.length).toBeGreaterThan(0)
    expect(result.rows.every((row) => (row.cells as Record<string, { v?: unknown }>).brand!.v === 'Bolt')).toBe(true)
    expect(result.meta.filters).toEqual({ brand_id: 3 })
    expect(result.meta.ignored).toEqual([
      { param: 'filter[phone]', reason: 'masked' },
      { param: 'filter[team_id]', reason: 'unknown' },
      { param: 'filter', value: 'a:1;b:2', reason: 'unknown' },
    ])
    const status = data('/page/table', '/page/table?filter[status]=archived&perPage=25')
    expect(status.rows.every((row) => (row.cells as Record<string, { v?: unknown }>).status!.v === 'archived')).toBe(true)
  })

  it('answers 422 with Q7 keys for a value the filter cannot take (§8.1)', () => {
    expect(answerTable(table('/page/table'), '/page/table?filter[status]=bogus')).toEqual({
      status: 422,
      body: { errors: { 'filter.status': ['Status: invalid value.'] } },
    })
    expect(answerTable(table('/table/full'), '/table/full?filter[brand_id]=999')).toMatchObject({ status: 422 })
  })

  it('answers a partial reload with props.data and errors: {} (D33), a bad filter with the page and props.errors (D48)', () => {
    const partial = handleTableVisit('/table/full?search=beta', { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }, 'en')!
    const page = JSON.parse(partial.body!) as { component: string; url: string; props: Record<string, unknown> }
    expect(partial.headers).toMatchObject({ 'X-Inertia': 'true' })
    expect(page).toMatchObject({ component: PAGE_COMPONENT, url: '/table/full?search=beta' })
    expect(Object.keys(page.props)).toEqual(['data', 'errors'])
    expect(page.props.errors).toEqual({})
    const full = JSON.parse(handleTableVisit('/table/full', {}, 'en')!.body!) as { props: Record<string, unknown> }
    expect(Object.keys(full.props).sort()).toEqual(['data', 'errors', 'schema', 'xk'])
    const invalid = handleTableVisit('/page/table?filter[status]=bogus&sort=-name', { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }, 'en')!
    expect(invalid.status).toBe(200)
    expect(invalid.headers).toMatchObject({ 'X-Inertia': 'true' })
    const dropped = JSON.parse(invalid.body!) as { props: { data: Data; errors: Record<string, string> } }
    expect(dropped.props.errors).toEqual({ 'filter.status': 'Status: invalid value.' })
    // Only the invalid filter is dropped: the sort stays.
    expect(dropped.props.data.meta.sort).toBe('-name')
    expect(dropped.props.data.meta.filters).toEqual({})
    expect(handleTableVisit('/dashboard/overview', {}, 'en')).toBeUndefined()
  })

  it('carries the errors a save left for the page in a partial reload (D33)', () => {
    const headers = { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }
    const errors = { 'filter.status': 'Status: invalid value.' }
    const page = JSON.parse(handleTableVisit('/page/table', headers, 'en', { errors })!.body!) as { props: Record<string, unknown> }
    expect(page.props.errors).toEqual(errors)
    const onlyErrors = JSON.parse(handleTableVisit('/page/table', { ...headers, 'x-inertia-partial-data': 'errors' }, 'en')!.body!) as { props: Record<string, unknown> }
    expect(onlyErrors.props).toEqual({ errors: {} })
  })

  it('leaves errors out of the partial reloads of the old-style table (D33, the absent case)', () => {
    const headers = { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }
    const page = JSON.parse(handleTableVisit(`${TABLE_WITHOUT_ERRORS_PATH}?sort=name`, headers, 'en')!.body!) as { props: Record<string, unknown> }
    expect(Object.keys(page.props)).toEqual(['data'])
    // A full visit still has its errors.
    expect(buildPageObject(TABLE_WITHOUT_ERRORS_PATH)!.props.errors).toEqual({})
  })

  it('shows a first load with a bad filter as the unfiltered page with props.errors (D23)', () => {
    const page = buildPageObject('/page/table?filter[status]=bogus')!
    expect(page.props.errors).toEqual({ 'filter.status': 'Status: invalid value.' })
    expect(isTableData(page.props.data)).toBe(true)
  })

  it('answers async filter options with search, limit and an opaque cursor', () => {
    const first = handleTableOptions('GET', '/_xk/table/admin.items/options/brand_id?search=ac&limit=1')!
    expect(JSON.parse(first.body!)).toEqual({ items: [{ value: 1, label: 'Acme' }], hasMore: true, cursor: 'o1' })
    const next = answerOptions(BRANDS, '/x?search=ac&limit=1&cursor=o1')
    expect(next).toEqual({ status: 200, body: { items: [{ value: 2, label: 'Acme Parts' }], hasMore: false, cursor: null } })
    // D42: lenient and bounded, never a 422.
    expect(answerOptions(BRANDS, '/x?limit=500')).toMatchObject({ status: 200 })
    expect(answerOptions(BRANDS, '/x?limit=abc&cursor=../../x')).toEqual(answerOptions(BRANDS, '/x?limit=20'))
    expect(handleTableOptions('GET', '/_xk/table/admin.items/options/nope')).toBeUndefined()
    expect(handleTableOptions('POST', '/_xk/table/admin.items/options/brand_id')).toBeUndefined()
  })

  it('answers the options of the async select fields of the form pages', () => {
    const answer = handleFormOptions('GET', '/_xk/form/admin.items.create-form/options/brand_id?search=bolt&limit=20')!
    expect(JSON.parse(answer.body!)).toEqual({ items: [{ value: 3, label: 'Bolt' }], hasMore: false, cursor: null })
    expect(handleFormOptions('GET', '/_xk/form/admin.items.create-form/options/other')).toBeUndefined()
    expect(handleFormOptions('POST', '/_xk/form/admin.items.create-form/options/brand_id')).toBeUndefined()
  })

  it('answers a lazy widget only the parameters its features enable (D14)', () => {
    const url = '/_xk/dashboard/admin.sales/widgets/top-products'
    expect(widgetGates(url)).toEqual({ search: true, sort: true, filters: false, pagination: true })
    const answer = JSON.parse(handleWidget('GET', `${url}?search=ORD-009&filter[status]=paid&sort=number&page=1`)!.body!) as { data: Data }
    expect(answer.data.meta.search.term).toBe('ORD-009')
    expect(answer.data.meta.sort).toBe('number')
    expect(answer.data.meta.filters).toEqual({})
    expect(answer.data.meta.ignored).toEqual([{ param: 'filter[status]', reason: 'disabled' }])
  })

  it('answers row actions (buttons/{key}) like a backend: 303 + toast, buttonResponse, 404, 422, 403 (D39, D40)', () => {
    const path = '/_xk/table/admin.items/buttons/archive'
    const visit = handleTableButton('POST', path, { rowKey: 2 }, { 'x-inertia': 'true' })!
    expect(visit.status).toBe(303)
    expect(visit.headers?.Location).toBe('/table/full')
    expect(String(visit.headers?.['Set-Cookie'])).toContain('xk_flash=')
    // D40: `return` of the table page is the Location; anything else is the bare page path.
    expect(handleTableButton('POST', path, { rowKey: 2, return: '/table/full?sort=name' }, { 'x-inertia': 'true' })!.headers?.Location).toBe('/table/full?sort=name')
    for (const hostile of ['//evil.example/x', 'https://evil.example/table/full', '/elsewhere?x=1', 42]) {
      expect(handleTableButton('POST', path, { rowKey: 2, return: hostile }, { 'x-inertia': 'true' })!.headers?.Location).toBe('/table/full')
    }
    const answer = handleTableButton('POST', path, { rowKey: 2 }, { 'x-xitekit': '1' })!
    expect(answer.status).toBe(200)
    const body = JSON.parse(answer.body!) as { notify: { message: string }[] }
    expect(Object.keys(body)).toEqual(['notify'])
    expect(body.notify[0]!.message).toContain('Demo only')
    // A refusal the user must read: 303 with the message under the command key, or a 422 for JSON.
    const refused = handleTableButton('POST', path, { rowKey: 7 }, { 'x-inertia': 'true' })!
    expect(refused.status).toBe(303)
    expect(decodeURIComponent(String(refused.headers?.['Set-Cookie']))).toContain('"archive":["Demo refusal')
    expect(JSON.parse(handleTableButton('POST', path, { rowKey: 7 }, {})!.body!)).toMatchObject({ errors: { archive: [expect.stringContaining('Demo refusal')] } })
    // D39: a global action without rowKey.
    const global = handleTableButton('POST', '/_xk/table/admin.items/buttons/recalculate', { return: '/table/full' }, { 'x-inertia': 'true' })!
    expect(global.status).toBe(303)
    expect(handleTableButton('POST', path, { rowKey: 999 }, {})!.status).toBe(404)
    expect(handleTableButton('POST', path, { rowKey: '2' }, {})!.status).toBe(404)
    expect(handleTableButton('POST', path, { rowKey: 13 }, {})!.status).toBe(403)
    for (const bad of [{}, { rowKey: 1.5 }, { rowKey: null }, null]) {
      expect(handleTableButton('POST', path, bad, {})!.status, JSON.stringify(bad)).toBe(422)
    }
    // Other keys are ignored (D39).
    expect(handleTableButton('POST', path, { rowKey: 1, keys: [1] }, {})!.status).toBe(200)
    // Not a row action of any table: left to the next handler.
    expect(handleTableButton('POST', '/_xk/table/admin.items/buttons/edit', { rowKey: 2 }, {})).toBeUndefined()
    expect(handleTableButton('GET', path, { rowKey: 2 }, {})).toBeUndefined()
  })

  it('serves /table/full with a row link and the archive action on every row', () => {
    const first = data('/table/full').rows[0] as unknown as { buttons: string[]; links: Record<string, string> }
    expect(first.buttons).toEqual(['open', 'edit', 'archive'])
    expect(first.links.open.startsWith('/table/full?search=')).toBe(true)
    const schema = table('/table/full').schema as { buttons: { row: { key: string }[] } }
    expect(schema.buttons.row.map((command) => command.key)).toEqual(['open', 'edit', 'archive'])
  })

  it('applies a filter default without a parameter, clears it with a blank one, and reads blank values as no value (D36, D37)', () => {
    const base = table('/table/full')
    const filters = (base.schema.filters as { name: string }[]).map((filter) => (filter.name === 'active' ? readFixture('filter/valid/boolean-default.json') : filter))
    const withDefault: MockTable = { ...base, schema: { ...base.schema, filters } }
    const answer = (url: string) => answerTable(withDefault, url) as unknown as { status: number; data: Data }
    expect(answer('/table/full').data.meta.filters).toEqual({ active: true })
    expect(answer('/table/full?filter[active]=').data.meta.filters).toEqual({})
    expect(answer('/table/full?filter[active][]=').data.meta.filters).toEqual({})
    expect(answer('/table/full?filter[active]=0').data.meta.filters).toEqual({ active: false })
    expect(answer('/table/full?filter[active]=').data.meta.total).toBeGreaterThan(answer('/table/full').data.meta.total)
    expect(answer('/table/full?filter[createdAt][from]=%20&filter[createdAt][to]=').status).toBe(200)
  })

  it('reports perPage as disabled on a table without perPageOptions (D42)', () => {
    const meta = data('/table/minimal', '/table/minimal?perPage=10').meta
    expect(meta.ignored).toEqual([{ param: 'perPage', value: '10', reason: 'disabled' }])
  })

  it('parses Spatie query strings', () => {
    expect(parseQuery('/x?filter[a][]=1&filter[a][]=2&search=a+b&q=%E0%A4%A&x')).toEqual([
      ['filter[a][]', '1'],
      ['filter[a][]', '2'],
      ['search', 'a b'],
      ['x', ''],
    ])
  })

  describe('over HTTP', () => {
    let server: Server
    let base: string

    beforeAll(async () => {
      const middleware = mockHostMiddleware(async () => '<html><body><div id="app"></div></body></html>')
      server = createServer((req, res) =>
        middleware(req, res, () => {
          res.statusCode = 404
          res.end()
        }),
      )
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    })

    afterAll(async () => {
      await new Promise((resolve) => server.close(resolve))
    })

    function send(path: string, headers: Record<string, string>, method = 'GET', payload?: string): Promise<{ status: number; headers: IncomingHttpHeaders; body: string }> {
      return new Promise((resolve, reject) => {
        const req = request(`${base}${path}`, { method, headers }, (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => (text += chunk))
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text }))
        })
        req.on('error', reject)
        req.end(payload)
      })
    }

    const partial = {
      'X-Inertia': 'true',
      'X-Inertia-Version': 'dev',
      'X-Inertia-Partial-Data': 'data',
      'X-Inertia-Partial-Component': PAGE_COMPONENT,
    }

    it('answers the renderer partial visit with props.data', async () => {
      const answer = await send('/table/full?filter[brand_id]=2&sort=name', partial)
      expect(answer.status).toBe(200)
      expect(answer.headers['x-inertia']).toBe('true')
      const page = JSON.parse(answer.body) as { props: { data: Data; errors: unknown } }
      expect(Object.keys(page.props)).toEqual(['data', 'errors'])
      expect(page.props.errors).toEqual({})
      expect(page.props.data.meta).toMatchObject({ sort: 'name', filters: { brand_id: 2 } })
    })

    it('answers an Inertia GET without the current asset version with 409 and X-Inertia-Location (D30)', async () => {
      for (const headers of [{ ...partial, 'X-Inertia-Version': 'stale' }, Object.fromEntries(Object.entries(partial).filter(([name]) => name !== 'X-Inertia-Version'))]) {
        const answer = await send('/table/full?sort=name', headers)
        expect(answer.status).toBe(409)
        expect(answer.headers['x-inertia-location']).toBe('/table/full?sort=name')
        expect(answer.body).toBe('')
      }
      // A first load (no X-Inertia) and plain-JSON calls are not checked.
      expect((await send('/table/full', {})).status).toBe(200)
      const options = await send('/_xk/table/admin.items/options/brand_id', { Accept: 'application/json', 'X-Xitekit': '1', 'X-Inertia-Version': 'stale' })
      expect(options.status).toBe(200)
    })

    it('answers options only with X-Xitekit: 1 (D24)', async () => {
      const path = '/_xk/table/admin.items/options/brand_id?search=echo'
      expect((await send(path, { Accept: 'application/json' })).status).toBe(400)
      const answer = await send(path, { Accept: 'application/json', 'X-Xitekit': '1' })
      expect(answer.status).toBe(200)
      expect(JSON.parse(answer.body)).toEqual({ items: [{ value: 6, label: 'Echo Works' }], hasMore: false, cursor: null })
    })

    it('answers a row action visit with a 303 whose toast arrives on the table page', async () => {
      const visit = {
        'X-Inertia': 'true',
        'X-Inertia-Version': 'dev',
        'Content-Type': 'application/json',
      }
      const posted = await send('/_xk/table/admin.items/buttons/archive', visit, 'POST', JSON.stringify({ rowKey: 3 }))
      expect(posted.status).toBe(303)
      expect(posted.headers.location).toBe('/table/full')
      const cookie = (posted.headers['set-cookie'] ?? []).map((entry) => entry.split(';')[0]).join('; ')
      const page = await send('/table/full', { 'X-Inertia': 'true', 'X-Inertia-Version': 'dev', Cookie: cookie })
      expect(page.status).toBe(200)
      const props = (JSON.parse(page.body) as { props: { xk: { notify?: { message: string }[] } } }).props
      expect(props.xk.notify?.some((toast) => toast.message.includes('Demo only'))).toBe(true)
      expect(String(page.headers['set-cookie'])).toContain('xk_flash=;')
      // A plain request without X-Xitekit is refused before routing (D24).
      const plain = await send('/_xk/table/admin.items/buttons/archive', { 'Content-Type': 'application/json' }, 'POST', JSON.stringify({ rowKey: 3 }))
      expect(plain.status).toBe(400)
    })

    it('serves a table page as HTML on a first load', async () => {
      const answer = await send('/table/minimal?page=2', {})
      expect(answer.status).toBe(200)
      expect(answer.headers['content-type']).toContain('text/html')
      expect(answer.body).toContain('tag-26')
    })
  })
})
