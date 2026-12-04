import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  PAGE_COMPONENT,
  buildPageObject,
  findTable,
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
    expect(tableRoutes().map((route) => route.path)).toEqual(['/page/table', '/table/full', '/table/minimal'])
    for (const route of tableRoutes()) {
      const page = buildPageObject(route.path)!
      expect(page.component).toBe(PAGE_COMPONENT)
      expect(page.props.schema).toEqual(route.path === '/page/table' ? readFixture<{ props: { schema: unknown } }>('page/valid/table.json').props.schema : readFixture(route.fixture))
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

  it('answers a partial reload with props.data only and a 422 as plain JSON', () => {
    const partial = handleTableVisit('/table/full?search=beta', { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }, 'en')!
    const page = JSON.parse(partial.body!) as { component: string; url: string; props: Record<string, unknown> }
    expect(partial.headers).toMatchObject({ 'X-Inertia': 'true' })
    expect(page).toMatchObject({ component: PAGE_COMPONENT, url: '/table/full?search=beta' })
    expect(Object.keys(page.props)).toEqual(['data'])
    const full = JSON.parse(handleTableVisit('/table/full', {}, 'en')!.body!) as { props: Record<string, unknown> }
    expect(Object.keys(full.props).sort()).toEqual(['data', 'errors', 'schema', 'xk'])
    const invalid = handleTableVisit('/page/table?filter[status]=bogus', { 'x-inertia-partial-data': 'data', 'x-inertia-partial-component': PAGE_COMPONENT }, 'en')!
    expect(invalid.status).toBe(422)
    expect(invalid.headers).not.toHaveProperty('X-Inertia')
    expect(handleTableVisit('/dashboard/overview', {}, 'en')).toBeUndefined()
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
    expect(answerOptions(BRANDS, '/x?limit=500').status).toBe(422)
    expect(answerOptions(BRANDS, '/x?cursor=../../x').status).toBe(422)
    expect(handleTableOptions('GET', '/_xk/table/admin.items/options/nope')).toBeUndefined()
    expect(handleTableOptions('POST', '/_xk/table/admin.items/options/brand_id')).toBeUndefined()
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

    function send(path: string, headers: Record<string, string>): Promise<{ status: number; headers: IncomingHttpHeaders; body: string }> {
      return new Promise((resolve, reject) => {
        const req = request(`${base}${path}`, { method: 'GET', headers }, (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => (text += chunk))
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text }))
        })
        req.on('error', reject)
        req.end()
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
      const page = JSON.parse(answer.body) as { props: { data: Data } }
      expect(Object.keys(page.props)).toEqual(['data'])
      expect(page.props.data.meta).toMatchObject({ sort: 'name', filters: { brand_id: 2 } })
    })

    it('answers options only with X-Xitekit: 1 (D24)', async () => {
      const path = '/_xk/table/admin.items/options/brand_id?search=echo'
      expect((await send(path, { Accept: 'application/json' })).status).toBe(400)
      const answer = await send(path, { Accept: 'application/json', 'X-Xitekit': '1' })
      expect(answer.status).toBe(200)
      expect(JSON.parse(answer.body)).toEqual({ items: [{ value: 6, label: 'Echo Works' }], hasMore: false, cursor: null })
    })

    it('serves a table page as HTML on a first load', async () => {
      const answer = await send('/table/minimal?page=2', {})
      expect(answer.status).toBe(200)
      expect(answer.headers['content-type']).toContain('text/html')
      expect(answer.body).toContain('tag-26')
    })
  })
})
