// @vitest-environment happy-dom
import { router, usePage } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  XitekitPage,
  createXitekit,
  safeHref,
  type SharedProps,
  type Table,
  type TableData,
  type Xitekit,
} from '../src/index.ts'
import { loadFilterOptions, readOptionsResponse } from '../src/table/options.ts'
import {
  ALL_FEATURES,
  blankPairs,
  NO_FEATURES,
  emptyQuery,
  encodePairs,
  featureGates,
  optionsTarget,
  queryFromMeta,
  queryPairs,
  tableControls,
  tableVisitTarget,
  widgetQueryTarget,
  type TableQuery,
} from '../src/table/query.ts'
import { appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubRequest, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app = appShared<SharedProps>()
const pageFixture = fixture<{ props: { schema: Table; data: TableData } }>('page/valid/table.json')
const fullTable = fixture<Table>('table/valid/full.json')
const minimalTable = fixture<Table>('table/valid/minimal.json')

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function query(patch: Partial<TableQuery> = {}): TableQuery {
  return { ...emptyQuery(), ...patch }
}

/** A table with search (allowlist, strict), sorting, every filter type and pagination. */
function richTable(): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    title: 'Items',
    endpoint: '/_xk/table/admin.items',
    columns: [
      { type: 'text', name: 'id', title: 'ID', format: 'id', sortable: true },
      { type: 'text', name: 'name', title: 'Name', sortable: true },
      { type: 'badge', name: 'status', title: 'Status', sortable: 'status', filterable: true },
      { type: 'text', name: 'phone', title: 'Phone', masked: true, mask: { kind: 'phone', keep: 2 }, sortable: false, filterable: false, searchable: false },
      { type: 'text', name: 'createdAt', title: 'Created', format: 'date', sortable: true },
    ],
    filters: [
      { type: 'select', name: 'status', title: 'Status', options: [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }] },
      { type: 'select', name: 'tag', title: 'Tag', multiple: true, state: 'list', options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }] },
      { type: 'async_select', name: 'brand_id', title: 'Brand', source: { options: 'brand_id' }, resetOnChange: ['tag'] },
      { type: 'text', name: 'code', title: 'Code' },
      { type: 'number', name: 'qty', title: 'Qty' },
      { type: 'boolean', name: 'active', title: 'Active' },
      { type: 'date', name: 'day', title: 'Day' },
      { type: 'date_range', name: 'createdAt', title: 'Created', state: 'range' },
      { type: 'number_range', name: 'price', title: 'Price', state: 'range' },
    ],
    search: { enabled: true, mode: 'hybrid', strictToggle: true, fields: ['name', 'sku'], allowlist: ['name', 'sku'], placeholder: 'Find items' },
    sort: { default: '-id', allowed: ['id', 'name', 'status', 'createdAt'] },
    pagination: { perPage: 25, perPageOptions: [10, 25, 50] },
  } as unknown as Table
}

function meta(patch: Record<string, unknown> = {}): TableData['meta'] {
  return {
    page: 1,
    perPage: 25,
    total: 3,
    lastPage: 1,
    sort: '-id',
    search: { term: '', fields: {}, strict: false },
    filters: {},
    ignored: [],
    ...patch,
  } as TableData['meta']
}

function rows(names: string[], start = 1): TableData['rows'] {
  return names.map((name, index) => ({
    key: start + index,
    cells: {
      id: { v: start + index },
      name: { v: name },
      status: { v: 'draft', text: 'Draft', color: 'gray' },
      phone: { v: '•••• •• 42', masked: true },
      createdAt: { v: '2026-11-02' },
    },
  }))
}

function data(names: string[], metaPatch: Record<string, unknown> = {}, start = 1): TableData {
  return { rows: rows(names, start), meta: meta({ total: names.length, ...metaPatch }) }
}

describe('table controls (what the client may send)', () => {
  it('reads the full table fixture', () => {
    const controls = tableControls(fullTable)
    expect(controls.search).toBe(true)
    expect(controls.searchPlaceholder).toBe('Search')
    expect(controls.searchFields).toEqual([{ key: 'name', label: 'Name' }])
    expect(controls.strict).toBe(true)
    expect(controls.sortKeys).toEqual({
      id: 'id',
      name: 'name',
      brand: 'brand_id',
      models: 'models_count',
      price: 'price_amount',
      createdAt: 'createdAt',
    })
    expect(controls.sortDefault).toBe('-id')
    expect(controls.filters.map((filter) => [filter.name, filter.type, filter.shape, filter.source])).toEqual([
      ['brand_id', 'async_select', 'scalar', 'brand_id'],
    ])
    expect(controls.pagination).toBe(true)
    expect(controls.perPage).toBe(25)
    expect(controls.perPageOptions).toEqual([25, 50, 100])
  })

  it('offers nothing for the minimal fixture but pagination', () => {
    const controls = tableControls(minimalTable)
    expect(controls).toMatchObject({ search: false, searchFields: [], strict: false, sortKeys: {}, filters: [], pagination: true, perPageOptions: [] })
  })

  it('never offers a masked column for sort, filter or search, even when the schema does', () => {
    const table = richTable()
    ;(table.columns as unknown as Record<string, unknown>[]).push({
      type: 'text',
      name: 'secret',
      masked: true,
      mask: { kind: 'phone' },
      sortable: 'secret_sort',
      filterable: 'secret_filter',
      searchable: true,
    })
    table.sort!.allowed.push('secret', 'secret_sort')
    table.filters!.push({ type: 'text', name: 'secret' }, { type: 'text', name: 'secret_filter' })
    table.search!.allowlist!.push('secret')
    const controls = tableControls(table)
    expect(Object.values(controls.sortKeys)).not.toContain('secret_sort')
    expect(Object.keys(controls.sortKeys)).not.toContain('secret')
    expect(controls.filters.map((filter) => filter.name)).not.toContain('secret')
    expect(controls.filters.map((filter) => filter.name)).not.toContain('secret_filter')
    expect(controls.searchFields.map((field) => field.key)).not.toContain('secret')
    // phone is masked too
    expect(Object.keys(controls.sortKeys)).toEqual(['id', 'name', 'status', 'createdAt'])
  })

  it('keeps option.disabled on declared choices', () => {
    const table = richTable()
    ;(table.filters![0] as { options: unknown[] }).options = [
      { value: 'draft', label: 'Draft' },
      { value: 'archived', label: 'Archived', disabled: true },
      { value: 'published', label: 'Published', disabled: false },
    ]
    expect(tableControls(table).filters[0]!.choices).toEqual([
      { value: 'draft', label: 'Draft' },
      { value: 'archived', label: 'Archived', disabled: true },
      { value: 'published', label: 'Published' },
    ])
  })

  it('adds no "not set" choice for nullable filters: only the options the server declares (D61)', () => {
    const table = richTable()
    table.filters = [
      fixture('filter/valid/select-nullable-not-set.json'),
      fixture('filter/valid/multi-select-nullable.json'),
      fixture('filter/valid/date-range-nullable.json'),
    ] as never
    const controls = tableControls(table)
    expect(controls.filters.map((filter) => filter.name)).toEqual(['category', 'status', 'createdAt'])
    expect(controls.filters[0]!.choices).toEqual([
      { value: 'hardware', label: 'Hardware' },
      { value: 'software', label: 'Software' },
      { value: 'none', label: 'Not set' },
    ])
    const declared = (fixture<{ options: unknown[] }>('filter/valid/multi-select-nullable.json').options ?? []).length
    expect(controls.filters[1]!.choices).toHaveLength(declared)
    expect(controls.filters[2]!.choices ?? []).toEqual([])
    expect(queryPairs(emptyQuery(), controls).filter(([key]) => key.startsWith('filter['))).toEqual([])
  })

  it('drops sort keys outside sort.allowed, malformed filters and duplicate names', () => {
    const table = richTable()
    table.sort!.allowed = ['name']
    table.filters!.push(
      { type: 'select', name: 'status', options: [{ value: 'x', label: 'X' }] },
      { type: 'nope', name: 'weird' } as never,
      { type: 'text', name: 'bad name' } as never,
      { type: 'text', name: 'a]&b' } as never,
      { type: 'async_select', name: 'nosource' } as never,
      { type: 'select', name: 'nooptions' } as never,
    )
    const controls = tableControls(table)
    expect(controls.sortKeys).toEqual({ name: 'name' })
    expect(controls.filters.map((filter) => filter.name)).toEqual(['status', 'tag', 'brand_id', 'code', 'qty', 'active', 'day', 'createdAt', 'price'])
    expect(controls.filters[0]!.choices).toEqual([
      { value: 'draft', label: 'Draft' },
      { value: 'published', label: 'Published' },
    ])
  })

  it('switches controls off per widget feature; only true counts', () => {
    expect(featureGates({ search: true, sort: 'true', filters: 1, pagination: true, selection: true })).toEqual({
      search: true,
      sort: false,
      filters: false,
      pagination: true,
    })
    expect(featureGates(undefined)).toEqual(NO_FEATURES)
    const controls = tableControls(richTable(), NO_FEATURES)
    expect(controls).toMatchObject({ search: false, searchFields: [], strict: false, sortKeys: {}, filters: [], pagination: false, perPageOptions: [] })
  })
})

describe('filter defaults and blank values (D36, D37)', () => {
  function withDefaults(): Table {
    const table = richTable()
    const filters = table.filters as unknown as Record<string, unknown>[]
    filters.find((filter) => filter.name === 'status')!.default = 'draft'
    filters.find((filter) => filter.name === 'tag')!.default = [1]
    filters.find((filter) => filter.name === 'createdAt')!.default = { from: '2026-01-01' }
    filters.find((filter) => filter.name === 'active')!.default = true
    return table
  }

  it('marks the filters that declare a default', () => {
    const controls = tableControls(withDefaults())
    expect(controls.filters.filter((filter) => filter.hasDefault).map((filter) => filter.name)).toEqual(['status', 'tag', 'active', 'createdAt'])
    expect(tableControls(fixture<Table>('table/valid/full.json')).filters.every((filter) => !filter.hasDefault)).toBe(true)
  })

  it('a filter with a default that meta.filters does not report is cleared', () => {
    const controls = tableControls(withDefaults())
    const state = queryFromMeta(meta({ filters: { status: 'published', active: false } }), controls)
    expect(state.filters).toEqual({ status: 'published', active: '0' })
    expect(state.cleared).toEqual(['tag', 'createdAt'])
    expect(queryFromMeta(meta({ filters: { status: 'draft', tag: [1], createdAt: { from: '2026-01-01' }, active: true } }), controls).cleared).toEqual([])
  })

  it('sends the blank form of each shape for a cleared filter with a default, and nothing for one without', () => {
    const controls = tableControls(withDefaults())
    expect(blankPairs({ name: 'x', shape: 'scalar' })).toEqual([['filter[x]', '']])
    expect(blankPairs({ name: 'x', shape: 'list' })).toEqual([['filter[x][]', '']])
    expect(blankPairs({ name: 'x', shape: 'range' })).toEqual([
      ['filter[x][from]', ''],
      ['filter[x][to]', ''],
    ])
    const pairs = queryPairs(query({ cleared: ['status', 'tag', 'createdAt', 'active', 'code', 'nope'] }), controls)
    expect(encodePairs(pairs)).toBe('filter[status]=&filter[tag][]=&filter[active]=&filter[createdAt][from]=&filter[createdAt][to]=')
    // A value wins over the blank form.
    expect(encodePairs(queryPairs(query({ filters: { status: 'published' }, cleared: ['status'] }), controls))).toBe('filter[status]=published')
    // Without a default, a cleared filter sends nothing.
    expect(queryPairs(query({ cleared: ['status'] }), tableControls(richTable()))).toEqual([])
  })

  it('never sends a blank form a widget does not enable', () => {
    const controls = tableControls(withDefaults(), { ...ALL_FEATURES, filters: false })
    expect(queryPairs(query({ cleared: ['status'] }), controls)).toEqual([])
  })
})

describe('table state from meta', () => {
  it('reads the effective state of the full data fixture; undeclared filters are dropped', () => {
    const controls = tableControls(fullTable)
    const state = queryFromMeta(fixture<TableData>('table-data/valid/full.json').meta, controls)
    // `createdAt` and `tag` are not filters of this table: never sent back.
    expect(state).toEqual({ page: 1, sort: '', search: 'al', fields: {}, strict: false, filters: { brand_id: '3' }, cleared: [] })
  })

  it('keeps an explicit sort, page size and page; drops what the controls do not offer', () => {
    const controls = tableControls(richTable())
    const state = queryFromMeta(
      meta({
        page: 3,
        perPage: 50,
        sort: 'name,-phone,nope,-id',
        search: { term: 'x', fields: { name: 'a', phone: '12', hidden: 'h' }, strict: true },
        filters: { status: 'draft', tag: [1, 2], createdAt: { from: '2026-01-01' }, active: true, phone: '+1', hidden: 'h' },
      }),
      controls,
    )
    expect(state).toEqual({
      page: 3,
      perPage: 50,
      sort: 'name,-id',
      search: 'x',
      fields: { name: 'a' },
      strict: true,
      filters: { status: 'draft', tag: ['1', '2'], createdAt: { from: '2026-01-01', to: '' }, active: '1' },
      cleared: [],
    })
  })

  it('reads the typed state (D38) and "1"/"0" (D53)', () => {
    const controls = tableControls(richTable())
    expect(queryFromMeta(meta({ filters: { active: true } }), controls).filters).toEqual({ active: '1' })
    expect(queryFromMeta(meta({ filters: { active: false } }), controls).filters).toEqual({ active: '0' })
    expect(queryFromMeta(meta({ filters: { active: '0' } }), controls).filters).toEqual({ active: '0' })
  })

  it('is the empty state for a missing or broken meta', () => {
    const controls = tableControls(richTable())
    expect(queryFromMeta(undefined, controls)).toEqual(emptyQuery())
    expect(queryFromMeta({ page: -1, perPage: 7, sort: 'x;y', search: 'term', filters: [] }, controls)).toEqual(emptyQuery())
  })
})

describe('table query string (§8.1)', () => {
  const controls = tableControls(richTable())

  it('emits page, perPage, sort, search, search[key], strict and filters in that order', () => {
    const pairs = queryPairs(
      query({
        page: 2,
        perPage: 50,
        sort: '-createdAt,name',
        search: 'audi a4',
        fields: { sku: 'AB-12' },
        strict: true,
        filters: {
          status: 'draft',
          tag: ['1', '2'],
          brand_id: '3',
          createdAt: { from: '2026-01-01', to: '2026-01-31' },
          price: { from: '', to: '10' },
          active: '0',
        },
      }),
      controls,
    )
    expect(encodePairs(pairs)).toBe(
      'page=2&perPage=50&sort=-createdAt%2Cname&search=audi%20a4&search[sku]=AB-12&strict=1' +
        '&filter[status]=draft&filter[tag][]=1&filter[tag][]=2&filter[brand_id]=3&filter[active]=0' +
        '&filter[createdAt][from]=2026-01-01&filter[createdAt][to]=2026-01-31&filter[price][to]=10',
    )
  })

  it('leaves defaults out: page 1, the default page size and sort, empty values', () => {
    expect(queryPairs(query({ page: 1, perPage: 25, sort: '-id', search: '  ', fields: { name: '' }, filters: { code: '' } }), controls)).toEqual([])
  })

  it('encodes hostile values and never sends what the schema does not offer', () => {
    const pairs = queryPairs(
      query({
        sort: 'phone,-nope,name',
        search: 'a&b=c#d\n/../%2e',
        fields: { phone: '1', hidden: '2', 'x]&y': '3' },
        filters: {
          status: 'archived', // not a declared option
          tag: ['1', '3'], // 3 is not an option
          phone: '+1', // masked column
          hidden: 'x', // not a filter
          code: 'a]&filter[x]=1',
          qty: { from: '1', to: '2' }, // wrong shape for a scalar filter
        } as never,
      }),
      controls,
    )
    expect(pairs).toEqual([
      ['sort', 'name'],
      ['search', 'a&b=c#d\n/../%2e'],
      ['filter[tag][]', '1'],
      ['filter[code]', 'a]&filter[x]=1'],
    ])
    expect(encodePairs(pairs)).toBe('sort=name&search=a%26b%3Dc%23d%0A%2F..%2F%252e&filter[tag][]=1&filter[code]=a%5D%26filter%5Bx%5D%3D1')
  })

  it('never sends page, sort, search or filters a widget does not enable', () => {
    const gated = tableControls(richTable(), { search: true, sort: false, filters: false, pagination: false })
    expect(queryPairs(query({ page: 4, perPage: 50, sort: 'name', search: 'x', filters: { status: 'draft' } }), gated)).toEqual([['search', 'x']])
  })
})

describe('table visit target (page URL + query, checked as a whole)', () => {
  it('builds the page path plus the table query', () => {
    expect(tableVisitTarget('/items', [['search', 'a b']])).toBe('/items?search=a%20b')
    expect(tableVisitTarget('/items?search=old&page=3&filter[x]=1&sort=id', [])).toBe('/items')
    expect(tableVisitTarget('/items#top', [['page', '2']])).toBe('/items?page=2')
  })

  it("keeps the page's own query parameters", () => {
    expect(tableVisitTarget('/items?tab=open&page=2&search[name]=x&perPage=50', [['page', '3']])).toBe('/items?tab=open&page=3')
    expect(tableVisitTarget('/items?filter%5Bx%5D=1&tab=a', [])).toBe('/items?tab=a')
  })

  it.each([
    ['//evil.example/items'],
    ['/\\evil.example/items'],
    ['https://evil.example/items'],
    ['javascript:alert(1)'],
    ['/items/%2e%2e/admin'],
    ['/items/%252e%252e/admin'],
    ['/items\t/x'],
    ['/a b'],
    ['items'],
    [''],
    [undefined],
  ])('refuses the page URL %j', (url) => {
    expect(tableVisitTarget(url, [['page', '2']])).toBeUndefined()
  })

  it('refuses a target that grows past the localHref length', () => {
    expect(tableVisitTarget('/items', [['search', 'x'.repeat(3000)]])).toBeUndefined()
  })
})

describe('lazy widget and options targets (D25)', () => {
  it('appends the query to a checked widget url', () => {
    expect(widgetQueryTarget('/_xk/dashboard/sales/widgets/top', [])).toBe('/_xk/dashboard/sales/widgets/top')
    expect(widgetQueryTarget('/_xk/dashboard/sales/widgets/top', [['search', 'a/b'], ['page', '2']])).toBe(
      '/_xk/dashboard/sales/widgets/top?search=a%2Fb&page=2',
    )
  })

  it.each(['//evil.example/_xk/x', 'https://evil.example/_xk/x', '/admin/logout', '/_xk/a/../../logout', '/_xk/a/%2e%2e/x', '/_xk/a?x=1', '/_xk/'])(
    'refuses the widget url %j',
    (url) => {
      expect(widgetQueryTarget(url, [['page', '2']])).toBeUndefined()
    },
  )

  it('builds exactly endpoint + "/options/" + name', () => {
    expect(optionsTarget('/_xk/table/admin.items', 'brand_id')).toBe('/_xk/table/admin.items/options/brand_id')
    expect(optionsTarget('/_xk/table/admin.items', 'brand_id', { search: 'a&b', limit: 25, cursor: 'eyJpZCI6Mn0' })).toBe(
      '/_xk/table/admin.items/options/brand_id?search=a%26b&limit=25&cursor=eyJpZCI6Mn0',
    )
    expect(optionsTarget('/_xk/table/admin.items', 'brand_id', { limit: 0, cursor: '' })).toBe('/_xk/table/admin.items/options/brand_id')
  })

  it('cuts the options search at 255 code points, never inside a surrogate pair', () => {
    const emoji = '\u{1F600}'
    // 128 emoji are 256 UTF-16 code units but 128 code points: kept whole.
    expect(optionsTarget('/_xk/table/items', 'brand_id', { search: emoji.repeat(128) })).toBe(
      `/_xk/table/items/options/brand_id?search=${encodeURIComponent(emoji).repeat(128)}`,
    )
    // 254 letters and two emoji: the cut falls after the first emoji (255
    // code points), where a cut by code units would split it in half.
    expect(optionsTarget('/_xk/table/items', 'brand_id', { search: `${'a'.repeat(254)}${emoji}${emoji}` })).toBe(
      `/_xk/table/items/options/brand_id?search=${'a'.repeat(254)}${encodeURIComponent(emoji)}`,
    )
  })

  it.each(['\uD800', 'a\uDFFFb', `x${'\uD83D'}`])('refuses a value with a lone surrogate (%j) instead of throwing', (value) => {
    expect(encodePairs([['search', value]])).toBeUndefined()
    expect(tableVisitTarget('/items', [['search', value]])).toBeUndefined()
    expect(widgetQueryTarget('/_xk/dashboard/sales/widgets/top', [['filter[code]', value]])).toBeUndefined()
    expect(optionsTarget('/_xk/table/items', 'brand_id', { search: value })).toBeUndefined()
    expect(optionsTarget('/_xk/table/items', 'brand_id', { cursor: value })).toBeUndefined()
  })

  it.each([
    ['/', 'brand_id'],
    ['/_xk/table/items/', 'brand_id'],
    ['//evil.example', 'brand_id'],
    ['https://evil.example/x', 'brand_id'],
    ['/_xk/table/%2e%2e', 'brand_id'],
    ['/_xk/table/items', '../admin'],
    ['/_xk/table/items', 'a/b'],
    ['/_xk/table/items', '%2e'],
    ['/_xk/table/items', ''],
    ['/_xk/table/items', 7],
  ])('refuses endpoint %j with name %j', (endpoint, name) => {
    expect(optionsTarget(endpoint, name)).toBeUndefined()
  })
})

describe('async filter options', () => {
  function stubOptionsFetch(answer: () => Response): { url: string; init: RequestInit }[] {
    const calls: { url: string; init: RequestInit }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit) => {
        calls.push({ url: String(input), init })
        return answer()
      }),
    )
    return calls
  }

  it('loads choices as plain JSON with X-Xitekit: 1 (D24)', async () => {
    const calls = stubOptionsFetch(() => new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 }))
    const result = await loadFilterOptions('/_xk/table/admin.items', 'brand_id', { search: 'ac', limit: 25 })
    expect(result).toEqual({
      state: 'ready',
      items: [
        { value: '1', label: 'Acme' },
        { value: '2', label: 'Acme Parts' },
      ],
      hasMore: true,
      cursor: 'eyJpZCI6Mn0',
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('/_xk/table/admin.items/options/brand_id?search=ac&limit=25')
    const headers = calls[0]!.init.headers as Record<string, string>
    expect(headers['X-Xitekit']).toBe('1')
    expect(headers.Accept).toBe('application/json')
    expect(headers['X-Inertia']).toBeUndefined()
    expect(calls[0]!.init).toMatchObject({ method: 'GET', credentials: 'same-origin', redirect: 'error' })
  })

  it('requests nothing for a refused target', async () => {
    const calls = stubOptionsFetch(() => new Response('{}', { status: 200 }))
    expect(await loadFilterOptions('//evil.example', 'brand_id')).toEqual({ state: 'error', reason: 'refused' })
    expect(await loadFilterOptions('/_xk/table/items', '../x')).toEqual({ state: 'error', reason: 'refused' })
    expect(calls).toEqual([])
  })

  it.each([
    [401, { state: 'expired', status: 401 }],
    [419, { state: 'expired', status: 419 }],
    [400, { state: 'error', reason: 'status', status: 400 }],
    [500, { state: 'error', reason: 'status', status: 500 }],
  ])('maps status %i', async (status, expected) => {
    stubOptionsFetch(() => new Response('{}', { status }))
    expect(await loadFilterOptions('/_xk/table/items', 'brand_id')).toEqual(expected)
  })

  it.each(fixtureDir('options/invalid'))('refuses %s as a whole', async (_path, body) => {
    expect(readOptionsResponse(body)).toBeUndefined()
    stubOptionsFetch(() => new Response(JSON.stringify(body), { status: 200 }))
    expect(await loadFilterOptions('/_xk/table/items', 'brand_id')).toEqual({ state: 'error', reason: 'invalid' })
  })

  it('refuses an HTML answer and a network error', async () => {
    stubOptionsFetch(() => new Response('<!doctype html>', { status: 200 }))
    expect(await loadFilterOptions('/_xk/table/items', 'brand_id')).toEqual({ state: 'error', reason: 'invalid' })
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    expect(await loadFilterOptions('/_xk/table/items', 'brand_id')).toEqual({ state: 'error', reason: 'network' })
  })

  it('keeps option.disabled, and refuses an answer with a non-boolean disabled', () => {
    expect(
      readOptionsResponse({ items: [{ value: 1, label: 'Acme' }, { value: 2, label: 'Old Brand', disabled: true }, { value: 3, label: 'C', disabled: false }], hasMore: false }),
    ).toEqual({
      items: [
        { value: '1', label: 'Acme' },
        { value: '2', label: 'Old Brand', disabled: true },
        { value: '3', label: 'C' },
      ],
      hasMore: false,
    })
    expect(readOptionsResponse({ items: [{ value: 1, label: 'A', disabled: 'yes' }], hasMore: false })).toBeUndefined()
  })

  it('reads every valid options fixture', () => {
    for (const [path, body] of fixtureDir('options/valid')) {
      expect(readOptionsResponse(body), path).toBeDefined()
    }
  })
})

// ---------------------------------------------------------------------------
// Rendering and requests
// ---------------------------------------------------------------------------

type Answer = (request: StubRequest, params: URLSearchParams) => { data?: TableData; status?: number; body?: unknown; headers?: Record<string, string>; network?: boolean }

/** Mounts a table page at `url` and answers its visits (GET `path`) with `answer`. */
async function renderTable(
  schema: Table,
  initial: unknown,
  answer: Answer = () => ({ data: initial as TableData }),
  url = '/items',
  xitekit: Xitekit = createXitekit(),
  delay = 0,
): Promise<Mounted> {
  server = installInertiaServer({ delay })
  const path = url.split('?')[0]!
  server.route('GET', path, (request) => {
    const params = new URL(request.url, window.location.origin).searchParams
    const result = answer(request, params)
    if (result.network) {
      return { networkError: true }
    }
    if (result.status !== undefined) {
      return { status: result.status, body: result.body ?? '', headers: result.headers }
    }
    const partial = request.headers['x-inertia-partial-data'] === 'data'
    const props = partial ? { data: result.data } : { schema, xk: app, data: result.data }
    return { page: { component: 'Test', url: new URL(request.url, window.location.origin).pathname + new URL(request.url, window.location.origin).search, props } }
  })
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data: initial }, xitekit, url)
  await flush(5)
  return mounted
}

function root(): HTMLElement {
  return mounted!.root
}

function state(): string | null | undefined {
  return root().querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-state')
}

function bodyRows(): string[] {
  return [...root().querySelectorAll('tbody > tr[data-slot="tr"]')].map((row) => row.textContent ?? '')
}

function requestUrls(): string[] {
  // Inertia sends absolute URLs; compare path and query exactly as sent.
  return (server?.requests ?? []).map((request) => request.url.replace(window.location.origin, ''))
}

async function submitSearch(term: string): Promise<void> {
  const input = root().querySelector<HTMLInputElement>('[data-xk="table-search"] input, input[name="search"]')!
  input.value = term
  input.dispatchEvent(new Event('input', { bubbles: true }))
  root().querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush(15)
}

async function setInput(selector: string, value: string): Promise<void> {
  const input = root().querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await flush(15)
}

describe('table page rendering', () => {
  it('renders the page/valid/table fixture: columns, badges, money, title, sort state', async () => {
    await renderTable(pageFixture.props.schema, pageFixture.props.data)
    expect(mounted!.errors).toEqual([])
    expect(state()).toBe('ready')
    expect(root().querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-table-id')).toBe('items')
    expect(bodyRows()).toHaveLength(6)
    expect(root().textContent).toContain('Beta Gadget')
    expect(root().textContent).toContain('$12.50')
    expect(root().textContent).toContain('¥1,200')
    expect(root().querySelectorAll('tbody [data-slot="base"].inline-flex').length).toBeGreaterThan(0)
    // sort.default is "id": the ID header shows ascending.
    expect(root().querySelector('[data-xk-sort="id"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
    expect(root().querySelector('[data-xk="table-search-form"]')).toBeNull()
    expect(root().querySelector('[data-xk-filter="status"]')).not.toBeNull()
    expect(requestUrls()).toEqual([])
  })

  it.each([
    ['table/valid/full.json', fullTable],
    ['table/valid/minimal.json', minimalTable],
  ])('renders %s with every valid table-data fixture', async (_name, schema) => {
    for (const [path, rowsData] of fixtureDir<TableData>('table-data/valid')) {
      await renderTable(schema, rowsData)
      expect(mounted!.errors, path).toEqual([])
      expect(state(), path).toBe('ready')
      expect(bodyRows().length, path).toBe(rowsData.rows.length)
      for (const anchor of root().querySelectorAll('a[href]')) {
        expect(safeHref(anchor.getAttribute('href')), path).toBeDefined()
      }
      // Masked cells show the mask and nothing else.
      for (const row of rowsData.rows) {
        for (const cell of Object.values(row.cells)) {
          if (cell?.masked === true && schema.columns.some((column) => row.cells[column.name] === cell)) {
            expect(root().textContent, path).toContain(cell.v as string)
          }
        }
      }
      mounted!.unmount()
      mounted = undefined
      server?.restore()
    }
  }, 30_000) // many full renders: 4 s alone, more on a busy machine

  it('renders cells of the full fixture by column type', async () => {
    await renderTable(fullTable, fixture('table-data/valid/full.json'))
    const text = root().textContent ?? ''
    expect(text).toContain('Alpha Widget')
    expect(text).toContain('$12.50')
    expect(text).toContain('02.11.2026 10:11')
    expect(text).toContain('•••• •• 4567')
    expect(text).toContain('Acme')
    expect(text).toContain('+7')
    expect(root().querySelector('a[href="/admin/models/4"]')?.textContent).toBe('A4')
    expect(root().querySelector('img[data-xk="cell-image"]')?.getAttribute('src')).toBe('/media/5/thumb.png')
    // The table is selectable: its checkbox column shows; the actions column shows the row commands.
    expect(root().querySelectorAll('thead th').length).toBe(fullTable.columns.length)
    expect(root().querySelector('thead [data-xk="table-select-page"]')).not.toBeNull()
    expect(root().querySelector('[data-xk="row-commands"] [data-xk-command="archive"]')).not.toBeNull()
  })

  it('shows "no results" for an empty narrowed page and "empty" otherwise', async () => {
    const table = richTable()
    await renderTable(table, { rows: [], meta: meta({ total: 0 }) })
    expect(root().querySelector('tbody')?.textContent).toContain('Nothing here yet')
    mounted!.unmount()
    mounted = undefined
    server?.restore()
    await renderTable(table, { rows: [], meta: meta({ total: 0, search: { term: 'zzz', fields: {}, strict: false } }) })
    expect(root().querySelector('tbody')?.textContent).toContain('No results')
  })

  it.each([
    ['a slash in a string key', 'a/b'],
    ['a backslash', 'a\\b'],
    ['a dot segment', '..'],
    ['an empty string', ''],
    ['an unsafe integer', 2 ** 53],
    ['a fractional number', 1.5],
    ['null', null],
    ['an object', { id: 1 }],
  ])('refuses rows with %s as key: error state, no rows, no request', async (_name, key) => {
    const bad = data(['Alpha', 'Beta'])
    ;(bad.rows[1] as { key: unknown }).key = key
    await renderTable(richTable(), bad)
    expect(state()).toBe('error')
    expect(root().querySelector('[data-xk="table-invalid"]')).not.toBeNull()
    expect(root().querySelector('table')).toBeNull()
    expect(root().textContent).not.toContain('Alpha')
    expect(requestUrls()).toEqual([])
  })

  it('shows an error for a table page without data (page/invalid/table-without-data)', async () => {
    const page = fixture<{ props: { schema: Table } }>('page/invalid/table-without-data.json')
    await renderTable(page.props.schema, undefined)
    expect(state()).toBe('error')
    expect(root().querySelector('table')).toBeNull()
  })
})

describe('table page requests (Inertia partial visits of the page URL)', () => {
  it('searches: GET /items?search=... with only: ["data"], then shows the answer', async () => {
    const table = richTable()
    await renderTable(table, data(['Alpha', 'Beta', 'Gamma']), (_request, params) =>
      ({ data: data(['Beta'], { search: { term: params.get('search') ?? '', fields: {}, strict: false } }, 2) }),
    )
    const before = root().querySelector('[data-xk="table-page"]')
    await submitSearch('be ta')
    expect(requestUrls()).toEqual(['/items?search=be%20ta'])
    const request = server!.requests[0]!
    expect(request.headers['x-inertia']).toBe('true')
    expect(request.headers['x-inertia-partial-data']).toBe('data')
    expect(request.headers['x-inertia-partial-component']).toBe('Test')
    expect(request.headers['x-xitekit']).toBeUndefined()
    // Same component, new props: the rows and the controls follow the answer.
    expect(root().querySelector('[data-xk="table-page"]')).toBe(before)
    expect(bodyRows()).toHaveLength(1)
    expect(root().textContent).toContain('Beta')
    expect(root().textContent).not.toContain('Alpha')
    expect(root().querySelector<HTMLInputElement>('input[name="search"]')!.value).toBe('be ta')
    expect(state()).toBe('ready')
  })

  it('keeps the layout of the last full visit on a partial reload without xk (D65)', async () => {
    expect(app.layout?.kind).toBe('app')
    await renderTable(richTable(), data(['Alpha', 'Beta']), () => ({ data: data(['Beta']) }))
    expect(root().querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('app')
    await submitSearch('beta')
    expect(server!.requests[0]!.headers['x-inertia-partial-data']).toBe('data')
    expect(root().querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('app')
  })

  it('shows only the global search; the exact-match toggle in its group sends strict=1, from page 1', async () => {
    await renderTable(richTable(), data(['Alpha'], { page: 2, lastPage: 3, total: 60 }), () => ({ data: data(['Alpha'], { search: { term: '', fields: {}, strict: true } }) }))
    expect(root().querySelector('[data-xk-search-field]')).toBeNull()
    expect(root().querySelector('[data-xk="table-search-submit"]')).toBeNull()
    const strict = root().querySelector<HTMLButtonElement>('button[data-xk="table-strict"]')!
    expect(strict.getAttribute('aria-pressed')).toBe('false')
    strict.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?strict=1'])
    expect(root().querySelector('button[data-xk="table-strict"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('the filters panel starts closed; the button opens it and counts the active filters', async () => {
    await renderTable(richTable(), data(['Alpha'], { filters: { status: 'published', tag: [1, 2], price: { from: '10', to: '' } } }))
    const panel = root().querySelector<HTMLElement>('[data-xk="table-filters"]')!
    const toggle = root().querySelector<HTMLButtonElement>('[data-xk="table-filters-toggle"]')!
    expect(panel.style.display).toBe('none')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(root().querySelector('[data-xk="table-filters-count"]')?.textContent).toBe('3')
    toggle.click()
    await flush(2)
    expect(panel.style.display).toBe('')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    // Active filters show as chips with choice labels, list values joined, one-sided ranges.
    const chips = [...root().querySelectorAll('[data-xk-chip]')].map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim())
    expect(chips).toEqual(['Status: Published', 'Tag: One, Two', 'Price: ≥ 10'])
  })

  it('date filter chips show the days as the app formats dates (D88, D252)', async () => {
    await renderTable(richTable(), data(['Alpha'], { filters: { day: '2026-12-01', createdAt: { from: '2026-12-01', to: '2026-12-26' } } }))
    root().querySelector<HTMLButtonElement>('[data-xk="table-filters-toggle"]')!.click()
    await flush(2)
    const chips = [...root().querySelectorAll('[data-xk-chip]')].map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim())
    expect(chips).toEqual(['Day: Dec 1, 2026', 'Created: Dec 1, 2026 – Dec 26, 2026'])
  })

  it('a chip removes its filter', async () => {
    await renderTable(richTable(), data(['Alpha'], { filters: { status: 'published', code: 'X1' } }))
    root().querySelector<HTMLButtonElement>('[data-xk-chip="status"] [data-xk="table-filter-chip-remove"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[code]=X1'])
  })

  it('a search[key] value from the URL shows as a chip that removes it', async () => {
    await renderTable(richTable(), data(['Alpha'], { search: { term: '', fields: { sku: 'AB-12' }, strict: false } }))
    const chip = root().querySelector('[data-xk-chip="sku"]')!
    expect(chip.textContent).toContain('AB-12')
    chip.querySelector<HTMLButtonElement>('[data-xk="table-filter-chip-remove"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items'])
  })

  it('a search[key] and a filter of the same name get their own chips', async () => {
    const table = richTable()
    table.search = { ...table.search!, fields: ['name', 'status'], allowlist: ['name', 'status'] } as never
    await renderTable(table, data(['Alpha'], { filters: { status: 'draft' }, search: { term: '', fields: { status: 'x' }, strict: false } }))
    const chips = [...root().querySelectorAll<HTMLElement>('[data-xk-chip="status"]')]
    expect(chips.map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Status: x', 'Status: Draft'])
    chips[1]!.querySelector<HTMLButtonElement>('[data-xk="table-filter-chip-remove"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?search[status]=x'])
  })

  it('a chip clears the filters its filter resets', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 })))
    await renderTable(richTable(), data(['Alpha'], { filters: { brand_id: '1', tag: [1], code: 'x' } }))
    root().querySelector<HTMLButtonElement>('[data-xk-chip="brand_id"] [data-xk="table-filter-chip-remove"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[code]=x'])
  })

  it('an async filter chip shows its label before the select is opened', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await renderTable(richTable(), data(['Alpha'], { filters: { brand_id: '1' } }))
    await flush(15)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(root().querySelector('[data-xk-chip="brand_id"]')?.textContent).toContain('Acme')
  })

  it('"Clear all" drops a search[key] chip too, and focus goes back to the toolbar', async () => {
    await renderTable(richTable(), data(['Alpha'], { filters: { code: 'x' }, search: { term: '', fields: { sku: 'AB' }, strict: false } }), () => ({ data: data(['Alpha']) }))
    const clear = root().querySelector<HTMLButtonElement>('[data-xk="table-filters-clear"]')!
    clear.focus()
    clear.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items'])
    expect(root().querySelector('[data-xk="table-filter-chips"]')).toBeNull()
    expect(document.activeElement?.getAttribute('data-xk')).toBe('table-filters-toggle')
  })

  it('focus moves to the next chip when a chip goes', async () => {
    await renderTable(richTable(), data(['Alpha'], { filters: { status: 'draft', code: 'x' } }), () => ({ data: data(['Alpha'], { filters: { code: 'x' } }) }))
    const remove = root().querySelector<HTMLButtonElement>('[data-xk-chip="status"] [data-xk="table-filter-chip-remove"]')!
    remove.focus()
    remove.click()
    await flush(15)
    expect(document.activeElement?.closest('[data-xk-chip]')?.getAttribute('data-xk-chip')).toBe('code')
  })

  it('sorts by a column: ascending first, then descending', async () => {
    const table = richTable()
    let current = data(['Alpha', 'Beta'])
    await renderTable(table, current, (_request, params) => {
      current = data(['Beta', 'Alpha'], { sort: params.get('sort') ?? '-id' })
      return { data: current }
    })
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(15)
    expect(root().querySelector('[data-xk-sort="name"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?sort=name', '/items?sort=-name'])
    expect(root().querySelector('[data-xk-sort="name"]')?.getAttribute('data-xk-sort-dir')).toBe('desc')
    // The masked column has no sort control.
    expect(root().querySelector('[data-xk-sort="phone"]')).toBeNull()
  })

  it('offers to remove a chosen descending sort, back to the table default', async () => {
    await renderTable(richTable(), data(['A'], { sort: '-name' }), () => ({ data: data(['A']) }))
    const button = root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!
    expect(button.getAttribute('aria-label')).toBe('Name: Remove sorting')
    button.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items'])
    // The default (-id) is descending but not chosen: no "remove" there.
    expect(root().querySelector('[data-xk-sort="id"]')?.getAttribute('aria-label')).not.toContain('Remove sorting')
  })

  it('never offers to remove the default sort or a sort on the default column', async () => {
    // -id is the default itself: the next step is ascending.
    await renderTable(richTable(), data(['A'], { sort: '-id' }))
    expect(root().querySelector('[data-xk-sort="id"]')?.getAttribute('aria-label')).toBe('ID: Sort ascending')
  })

  it('goes back to the default sort without a sort parameter', async () => {
    // default -id; the user sorted by id ascending; clicking toggles to -id = the default.
    await renderTable(richTable(), data(['A'], { sort: 'id' }))
    root().querySelector<HTMLButtonElement>('[data-xk-sort="id"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items'])
  })

  it('paginates with UPagination: page=2 keeps the other parameters', async () => {
    await renderTable(
      richTable(),
      data(['A'], { total: 60, lastPage: 3, search: { term: 'x', fields: {}, strict: false } }),
      (_request, params) => ({ data: data(['B'], { page: Number(params.get('page') ?? 1), total: 60, lastPage: 3, search: { term: 'x', fields: {}, strict: false } }) }),
    )
    expect(root().querySelector('[data-xk="table-range"] .sr-only')?.textContent).toBe('1–25 of 60')
    const two = [...root().querySelectorAll<HTMLButtonElement>('[data-xk="table-pages"] button')].find((button) => button.textContent?.trim() === '2')
    expect(two).toBeDefined()
    two!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?page=2&search=x'])
    expect(root().querySelector('[data-xk="table-pagination"]')?.getAttribute('data-xk-page')).toBe('2')
    expect(root().querySelector('[data-xk="table-range"] .sr-only')?.textContent).toBe('26–50 of 60')
  })

  it('shows the total locale-formatted with the numbers emphasised, and a phone pager on the same navigation', async () => {
    await renderTable(
      richTable(),
      data(['A'], { total: 12345, lastPage: 494 }),
      (_request, params) => ({ data: data(['B'], { page: Number(params.get('page') ?? 1), total: 12345, lastPage: 494 }) }),
    )
    const range = root().querySelector('[data-xk="table-range"]')!
    expect(range.querySelector('.sr-only')?.textContent).toBe('1–25 of 12,345')
    expect([...range.querySelectorAll('bdi')].map((part) => part.textContent)).toEqual(['1', '25', '12,345'])
    const compact = root().querySelector('[data-xk="table-pager-compact"]')!
    expect(compact.classList.contains('sm:hidden')).toBe(true)
    expect(root().querySelector('[data-xk="table-pages"]')?.classList.contains('max-sm:hidden')).toBe(true)
    // Page 1: no previous page; the current page between its neighbours.
    expect(compact.querySelector('[data-xk="table-prev"]')).toBeNull()
    expect(compact.querySelector('[data-xk="table-page-current"]')?.getAttribute('aria-current')).toBe('page')
    expect(compact.querySelector('[data-xk="table-next"]')?.textContent?.trim()).toBe('2')
    expect(compact.querySelector('[data-xk="table-next"]')?.getAttribute('aria-label')).toBe('Go to page 2')
    compact.querySelector<HTMLButtonElement>('[data-xk="table-next"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?page=2'])
  })

  it('ends the phone pager at the last page and keeps the focus on the current page', async () => {
    await renderTable(
      richTable(),
      data(['A'], { page: 2, total: 60, lastPage: 3 }),
      (_request, params) => ({ data: data(['B'], { page: Number(params.get('page') ?? 1), total: 60, lastPage: 3 }) }),
    )
    const compact = () => root().querySelector('[data-xk="table-pager-compact"]')!
    expect(compact().getAttribute('aria-label')).toBe('Pagination')
    expect(compact().querySelector('[data-xk="table-prev"]')?.textContent?.trim()).toBe('1')
    compact().querySelector<HTMLButtonElement>('[data-xk="table-next"]')!.click()
    await flush(15)
    expect(compact().querySelector('[data-xk="table-next"]')).toBeNull()
    expect(document.activeElement?.getAttribute('data-xk')).toBe('table-page-current')
  })

  it('pages with previous / next in simple mode', async () => {
    const table = richTable()
    table.pagination = { perPage: 25, mode: 'simple' }
    await renderTable(table, data(['A'], { total: 60, lastPage: 3 }))
    expect(root().querySelector('[data-xk="table-prev"]')).toBeNull()
    root().querySelector<HTMLButtonElement>('[data-xk="table-next"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?page=2'])
  })

  it('filters with a text input and a date range, resetting the page', async () => {
    await renderTable(richTable(), data(['A'], { page: 2, lastPage: 3, total: 60 }))
    await setInput('[data-xk-filter="code"] input', ' AB&C ')
    expect(requestUrls()).toEqual(['/items?filter[code]=AB%26C'])
    await setInput('[data-xk-filter="createdAt"] [data-xk-range="from"] input, [data-xk-filter="createdAt"] input[data-xk-range="from"]', '2026-01-01')
    expect(requestUrls()[1]).toBe('/items?filter[createdAt][from]=2026-01-01')
  })

  it('filters with a number input and a number range, sent in canonical form (D68)', async () => {
    await renderTable(richTable(), data(['A']))
    await setInput('[data-xk-filter="qty"] input', '3')
    expect(requestUrls()).toEqual(['/items?filter[qty]=3'])
    await setInput('[data-xk-filter="price"] input[data-xk-range="from"], [data-xk-filter="price"] [data-xk-range="from"] input', '10.5')
    expect(requestUrls()[1]).toBe('/items?filter[price][from]=10.5')
    await setInput('[data-xk-filter="qty"] input', '12345678901234567890.50')
    expect(requestUrls()[2]).toContain('filter[qty]=12345678901234567890.5')
    expect(mounted!.errors).toEqual([])
  })

  it('filters with a select: opens the menu and picks a declared option', async () => {
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="status"] button')!.click()
    await flush(10)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('Published'))
    expect(option).toBeDefined()
    option!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[status]=published'])
  })

  it('loads async options with X-Xitekit from endpoint/options/name, never as an Inertia visit', async () => {
    const calls: { url: string; headers: Record<string, string> }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit) => {
        if (String(input).startsWith('/_xk/')) {
          calls.push({ url: String(input), headers: init.headers as Record<string, string> })
          return new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      }),
    )
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    expect(calls.map((call) => call.url)).toEqual(['/_xk/table/admin.items/options/brand_id?limit=25'])
    expect(calls[0]!.headers['X-Xitekit']).toBe('1')
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('Acme Parts'))
    expect(option).toBeDefined()
    option!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[brand_id]=2'])
  })

  it('loads more async filter options by cursor while hasMore, appended', async () => {
    const urls: string[] = []
    const pages: Record<string, unknown> = {
      '/_xk/table/admin.items/options/brand_id?limit=25': { items: [{ value: 1, label: 'Alpha' }, { value: 2, label: 'Beta' }], hasMore: true, cursor: 'c2' },
      '/_xk/table/admin.items/options/brand_id?limit=25&cursor=c2': { items: [{ value: 2, label: 'Beta' }, { value: 3, label: 'Gamma' }], hasMore: false },
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        urls.push(String(input))
        const page = pages[String(input)]
        return page === undefined ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(page), { status: 200 })
      }),
    )
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].map((element) => element.textContent?.trim())
    expect(options()).toEqual(['Alpha', 'Beta'])
    document.body.querySelector<HTMLButtonElement>('[data-xk="filter-options-more"]')!.click()
    await flush(15)
    expect(urls).toEqual(['/_xk/table/admin.items/options/brand_id?limit=25', '/_xk/table/admin.items/options/brand_id?limit=25&cursor=c2'])
    expect(options()).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(document.body.querySelector('[data-xk="filter-options-more"]')).toBeNull()
  })

  it('keeps loaded options when a next page fails, and never sends a cursor with another search', async () => {
    const urls: string[] = []
    const pages: Record<string, Response | (() => Response)> = {}
    const json = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status })
    pages['/_xk/table/admin.items/options/brand_id?limit=25'] = json({ items: [{ value: 1, label: 'Alpha' }], hasMore: true, cursor: 'c2' })
    pages['/_xk/table/admin.items/options/brand_id?limit=25&cursor=c2'] = json({}, 500)
    pages['/_xk/table/admin.items/options/brand_id?search=b&limit=25'] = json({ items: [{ value: 2, label: 'Beta' }], hasMore: true })
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        urls.push(String(input))
        const page = pages[String(input)]
        return page === undefined ? new Response('{}', { status: 404 }) : (page as () => Response)()
      }),
    )
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].map((element) => element.textContent?.trim())
    document.body.querySelector<HTMLButtonElement>('[data-xk="filter-options-more"]')!.click()
    await flush(15)
    expect(options()).toEqual(['Alpha'])
    expect(document.body.querySelector('[data-xk="filter-options-more-error"]')?.textContent?.trim()).not.toBe('')
    expect(document.body.querySelector('[data-xk="filter-options-more"]')).not.toBeNull()
    const input = document.body.querySelector<HTMLInputElement>('input[placeholder="Search…"], [role="combobox"] input, input[aria-autocomplete]')!
    input.value = 'b'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    // The cursor of the previous search is gone at once, before the debounced request.
    expect(document.body.querySelector('[data-xk="filter-options-more"]')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush(15)
    expect(urls.at(-1)).toBe('/_xk/table/admin.items/options/brand_id?search=b&limit=25')
    expect(urls.filter((url) => url.includes('cursor'))).toEqual(['/_xk/table/admin.items/options/brand_id?limit=25&cursor=c2'])
    expect(options()).toEqual(['Beta'])
    // hasMore without a cursor offers no next page.
    expect(document.body.querySelector('[data-xk="filter-options-more"]')).toBeNull()
  })

  it('shows a disabled declared option that cannot be picked', async () => {
    const table = richTable()
    ;(table.filters![0] as { options: unknown[] }).options = [
      { value: 'draft', label: 'Draft' },
      { value: 'archived', label: 'Archived', disabled: true },
    ]
    await renderTable(table, data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="status"] button')!.click()
    await flush(10)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('Archived'))
    expect(option).toBeDefined()
    expect(option!.hasAttribute('data-disabled')).toBe(true)
    option!.click()
    await flush(15)
    expect(requestUrls()).toEqual([])
  })

  it('shows a disabled async option that cannot be picked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [{ value: 1, label: 'Acme' }, { value: 9, label: 'Old Brand', disabled: true }], hasMore: false }), { status: 200 })),
    )
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('Old Brand'))
    expect(option).toBeDefined()
    expect(option!.hasAttribute('data-disabled')).toBe(true)
    option!.click()
    await flush(15)
    expect(requestUrls()).toEqual([])
  })

  it('loads async options again on reopen after a failed load', async () => {
    let fail = true
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        calls.push(String(input))
        return fail ? new Response('{}', { status: 500 }) : new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 })
      }),
    )
    await renderTable(richTable(), data(['A']))
    const trigger = root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!
    trigger.click()
    await flush(15)
    expect(calls).toHaveLength(1)
    expect(document.body.querySelector('[data-slot="empty"]')?.textContent).toBe('Something went wrong')
    // Close, then open again: the failed load is tried again.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(10)
    fail = false
    trigger.click()
    await flush(15)
    expect(calls).toHaveLength(2)
    expect([...document.body.querySelectorAll('[role="option"]')].map((element) => element.textContent?.trim())).toContain('Acme Parts')
  })

  it('stops the spinner and requests nothing for an options search with a lone surrogate', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        calls.push(String(input))
        return new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 })
      }),
    )
    await renderTable(richTable(), data(['A']))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    expect(calls).toHaveLength(1)
    const search = document.body.querySelector<HTMLInputElement>('input[placeholder="Search…"], [role="combobox"] input, input[aria-autocomplete]')
    expect(search).not.toBeNull()
    search!.value = 'a\uD800'
    search!.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush(10)
    expect(calls).toHaveLength(1)
    expect(root().querySelector('[data-xk-filter="brand_id"] .animate-spin')).toBeNull()
    expect(mounted!.errors).toEqual([])
  })

  it('refuses a table search with a lone surrogate: nothing is sent, no exception', async () => {
    await renderTable(richTable(), data(['Alpha']))
    await submitSearch('a\uD800')
    expect(server!.sent).toEqual([])
    expect(root().querySelector('[data-xk="table-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    expect(root().textContent).toContain('Alpha')
    expect(mounted!.errors).toEqual([])
  })

  it('an async filter answered 429 shows its message and asks again only after Retry-After (D50)', async () => {
    await renderTable(richTable(), data(['A']))
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Slow <b>down</b>.' }), { status: 429, headers: { 'Retry-After': '30', Location: '/elsewhere' } }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const trigger = root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!
    trigger.click()
    await flush(15)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('Slow <b>down</b>.')
    expect(document.body.querySelector('[role="listbox"] b')).toBeNull()
    trigger.click()
    await flush(5)
    trigger.click()
    await flush(15)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    now += 31_000
    trigger.click()
    await flush(5)
    trigger.click()
    await flush(15)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(server!.sent).toEqual([])
  })

  it('clears the filters a filter lists in resetOnChange, and all filters at once', async () => {
    await renderTable(richTable(), data(['A'], { filters: { tag: [1], code: 'x' } }))
    // brand_id resets tag
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(fixture('options/valid/page.json')), { status: 200 })))
    root().querySelector<HTMLButtonElement>('[data-xk-filter="brand_id"] button')!.click()
    await flush(15)
    ;[...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('Acme'))!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[brand_id]=1&filter[code]=x'])
    root().querySelector<HTMLButtonElement>('[data-xk="table-filters-clear"]')!.click()
    await flush(15)
    expect(requestUrls()[1]).toBe('/items')
  })

  it('D36: clearing a filter with a default sends its blank form, and keeps sending it while meta.filters lacks it', async () => {
    const table = richTable()
    ;(table.filters![0] as { default?: unknown }).default = 'draft'
    await renderTable(table, data(['A'], { filters: { status: 'draft' } }), (_request, params) => ({
      data: data(['B'], { sort: params.get('sort') ?? '-id', filters: params.get('filter[status]') === '' ? {} : { status: 'draft' } }),
    }))
    root().querySelector<HTMLButtonElement>('[data-xk="table-filters-clear"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?filter[status]='])
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(15)
    expect(requestUrls()[1]).toBe('/items?sort=name&filter[status]=')
  })

  it('never sends back filters or search keys the server echoes but the schema does not offer', async () => {
    await renderTable(
      richTable(),
      data(['A'], {
        filters: { phone: '+12025550143', team_id: '20', status: 'draft' },
        search: { term: '', fields: { phone: '4567', internal_code: '00' }, strict: false },
      }),
    )
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?sort=name&filter[status]=draft'])
  })

  it('changes the page size from perPageOptions and goes back to page 1', async () => {
    await renderTable(richTable(), data(['A'], { page: 2, total: 60, lastPage: 3 }))
    root().querySelector<HTMLButtonElement>('[data-xk="table-per-page"]')!.click()
    await flush(10)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.trim() === '50')
    expect(option).toBeDefined()
    // reka-ui's SelectItem selects on pointerup.
    option!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    await flush(15)
    expect(requestUrls()).toEqual(['/items?perPage=50'])
  })

  it("keeps the page's own query parameters on a visit", async () => {
    await renderTable(richTable(), data(['A']), undefined, '/items?tab=open&search=old')
    await submitSearch('new')
    expect(requestUrls()).toEqual(['/items?tab=open&search=new'])
  })
})

describe('table page failures', () => {
  it('shows the messages of a 422 on a filter (§8.1) and keeps the rows', async () => {
    await renderTable(richTable(), data(['Alpha']), () => ({
      status: 422,
      body: { errors: { 'filter.createdAt.from': ['Created: invalid value.'] } },
    }))
    await setInput('[data-xk-filter="day"] input', '2026-13-45')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Created: invalid value.')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).not.toContain('filter.createdAt')
    expect(root().textContent).toContain('Alpha')
    expect(state()).toBe('ready')
  })

  it('shows filter errors that arrive in props.errors (one string per key)', async () => {
    server = installInertiaServer()
    mounted = await mount(XitekitPage, { schema: richTable(), xk: app, errors: { 'filter.status': 'Status: invalid value.' }, data: data(['A']) }, createXitekit(), '/items')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
  })

  /** A page mounted with `errors` whose partial reloads answer `data` only, or `data` and their own `errors`. */
  async function renderWithPropsErrors(answer: (params: URLSearchParams) => { data: TableData; errors?: Record<string, string> }, delay = 0): Promise<void> {
    server = installInertiaServer({ delay })
    server.route('GET', '/items', (request) => {
      const url = new URL(request.url, window.location.origin)
      const result = answer(url.searchParams)
      const props = result.errors === undefined ? { data: result.data } : { data: result.data, errors: result.errors }
      return { page: { component: 'Test', url: url.pathname + url.search, props }, omitErrors: result.errors === undefined }
    })
    mounted = await mount(XitekitPage, { schema: richTable(), xk: app, errors: { 'filter.status': 'Status: invalid value.' }, data: data(['Alpha']) }, createXitekit(), '/items')
    await flush(5)
  }

  it('hides props.errors once newer rows arrive in an answer without errors (D33: absent counts as {})', async () => {
    await renderWithPropsErrors(() => ({ data: data(['Zeta']) }))
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
    await submitSearch('ze')
    expect(requestUrls()).toEqual(['/items?search=ze'])
    expect(root().textContent).toContain('Zeta')
    // The answer had no bag: Inertia did not keep the old one, nothing is shown.
    expect(JSON.parse(JSON.stringify(usePage().props.errors ?? null))).toEqual({})
    expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
    expect(state()).toBe('ready')
    // Later answers without errors keep it hidden.
    await submitSearch('zet')
    expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
  })

  describe('errors on partial reloads (D33)', () => {
    const partialWithErrors = fixture<{ props: { data: TableData; errors: Record<string, string> } }>('page/valid/partial-data-with-errors.json')
    const partialWithout = fixture<{ props: { data: TableData } }>('page/invalid/partial-data-without-errors.json')

    function pageErrors(): unknown {
      return JSON.parse(JSON.stringify(usePage().props.errors ?? null))
    }

    it('treats an absent errors as {} on its own visit: props, history and Inertia events (page/invalid/partial-data-without-errors, tolerated since D68 made it invalid)', async () => {
      expect(partialWithout.props).not.toHaveProperty('errors')
      const events: string[] = []
      const stop = router.on('error', () => {
        events.push('error')
      })
      try {
        await renderWithPropsErrors(() => ({ data: partialWithout.props.data }))
        expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
        await submitSearch('ze')
        expect(requestUrls()).toEqual(['/items?search=ze'])
        expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
        // The merged copy of the old bag is not kept: the page, the history
        // entry and Inertia's error event all see {} (no error for a request that had none).
        expect(pageErrors()).toEqual({})
        expect((window.history.state as { page?: { props?: { errors?: unknown } } } | null)?.page?.props?.errors).toEqual({})
        expect(events).toEqual([])
        expect(state()).toBe('ready')
      } finally {
        stop()
      }
    })

    it('clears stale messages with the recommended answer page/valid/partial-data-with-errors (errors: {})', async () => {
      expect(partialWithErrors.props.errors).toEqual({})
      await renderWithPropsErrors(() => ({ data: partialWithErrors.props.data, errors: partialWithErrors.props.errors }))
      await submitSearch('ze')
      expect(root().textContent).toContain('Alpha Widget')
      expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
      expect(pageErrors()).toEqual({})
    })

    it('shows the errors a partial answer brings, and only those', async () => {
      const errors = { 'filter.status': 'Status: still invalid.', 'filter.active': 'Active: invalid value.' }
      await renderWithPropsErrors(() => ({ data: partialWithErrors.props.data, errors }))
      await submitSearch('ze')
      const text = root().querySelector('[data-xk="table-messages"]')?.textContent ?? ''
      expect(text).toContain('Status: still invalid.')
      expect(text).toContain('Active: invalid value.')
      expect(text).not.toContain('Status: invalid value.')
      expect(pageErrors()).toEqual(errors)
    })

    it('shows a bag the server sends again unchanged, and keeps it in props and history (equal to the one on the page)', async () => {
      // The same message for every invalid value of a filter: the second
      // answer's bag deep-equals the first, and Inertia swaps it for the old
      // object (preserveEqualProps). It is still the answer's own bag.
      const errors = { 'filter.status': 'Status: invalid value.' }
      const events: unknown[] = []
      const stop = router.on('error', (event) => {
        events.push(event.detail.errors)
      })
      try {
        await renderWithPropsErrors(() => ({ data: data(['Zeta']), errors: { ...errors } }))
        expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
        await submitSearch('ze')
        expect(requestUrls()).toEqual(['/items?search=ze'])
        expect(root().textContent).toContain('Zeta')
        expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
        expect(pageErrors()).toEqual(errors)
        expect((window.history.state as { page?: { props?: { errors?: unknown } } } | null)?.page?.props?.errors).toEqual(errors)
        expect(events).toEqual([errors])
        // And again: an answer of the same rows and the same bag.
        await submitSearch('zet')
        expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
        expect(pageErrors()).toEqual(errors)
      } finally {
        stop()
      }
    })

    it('treats an absent errors as {} on a partial reload the renderer did not make (a host router.reload)', async () => {
      const events: string[] = []
      const stop = router.on('error', () => {
        events.push('error')
      })
      try {
        await renderWithPropsErrors(() => ({ data: data(['Zeta']) }))
        router.reload({ only: ['data'] })
        await flush(15)
        expect(root().textContent).toContain('Zeta')
        expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
        expect(pageErrors()).toEqual({})
        expect((window.history.state as { page?: { props?: { errors?: unknown } } } | null)?.page?.props?.errors).toEqual({})
        expect(events).toEqual([])
      } finally {
        stop()
      }
    })

    it('shows a bag a host router.reload brings again unchanged', async () => {
      await renderWithPropsErrors(() => ({ data: data(['Zeta']), errors: { 'filter.status': 'Status: invalid value.' } }))
      router.reload({ only: ['data'] })
      await flush(15)
      expect(root().textContent).toContain('Zeta')
      expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
      expect(pageErrors()).toEqual({ 'filter.status': 'Status: invalid value.' })
    })

    it('renders markup in a partial answer\'s bag as text, and shows nothing for errors: null', async () => {
      const hostile = '<img src=x onerror="window.__xk_pwned=1"><b>Status</b>'
      let errors: Record<string, string> | null = { 'filter.status': hostile }
      await renderWithPropsErrors(() => ({ data: data(['Zeta']), errors: errors as Record<string, string> }))
      await submitSearch('ze')
      const area = root().querySelector('[data-xk="table-messages"]')
      expect(area?.textContent).toContain(hostile)
      expect(area?.querySelector('img, b')).toBeNull()
      expect((window as { __xk_pwned?: unknown }).__xk_pwned).toBeUndefined()
      // A bag that is not an object is the answer's own (not absent): it is
      // left alone and shows nothing.
      errors = null
      await submitSearch('zet')
      expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
      expect(state()).toBe('ready')
    })

    it('stops rewriting answers once the table is gone', async () => {
      await renderWithPropsErrors(() => ({ data: data(['Zeta']) }))
      mounted?.unmount()
      mounted = undefined
      // With the table unmounted Inertia's own merge applies again: the old bag stays.
      router.reload({ only: ['data'] })
      await flush(15)
      expect(pageErrors()).toEqual({ 'filter.status': 'Status: invalid value.' })
    })
  })

  it('keeps props.errors while the visit is on its way and shows the errors an answer brings', async () => {
    await renderWithPropsErrors((params) => (params.get('search') === 'bad' ? { data: data(['Beta']), errors: { 'filter.status': 'Status: still invalid.' } } : { data: data(['Zeta']) }), 100)
    const search = async (term: string): Promise<void> => {
      const input = root().querySelector<HTMLInputElement>('input[name="search"]')!
      input.value = term
      input.dispatchEvent(new Event('input', { bubbles: true }))
      root().querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await flush(3)
    }
    const settle = async (): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, 300))
      await flush(15)
    }
    await search('ze')
    expect(server!.sent).toHaveLength(1)
    expect(root().textContent).not.toContain('Zeta')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: invalid value.')
    await settle()
    expect(root().textContent).toContain('Zeta')
    expect(root().querySelector('[data-xk="table-messages"]')).toBeNull()
    await search('bad')
    await settle()
    expect(root().textContent).toContain('Beta')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Status: still invalid.')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).not.toContain('Status: invalid value.')
  })

  it('shows an error with a retry after a network error; retry sends the same URL', async () => {
    let fail = true
    await renderTable(richTable(), data(['Alpha']), () => (fail ? { network: true } : { data: data(['Zeta']) }))
    await submitSearch('ze')
    expect(root().querySelector('[data-xk="table-failure"]')?.getAttribute('data-xk-reason')).toBe('error')
    expect(root().textContent).toContain('Alpha')
    fail = false
    root().querySelector<HTMLButtonElement>('[data-xk="table-retry"]')!.click()
    await flush(15)
    expect(requestUrls()).toEqual(['/items?search=ze', '/items?search=ze'])
    expect(root().querySelector('[data-xk="table-failure"]')).toBeNull()
    expect(root().textContent).toContain('Zeta')
  })

  it.each([500, 400])('shows an error for a plain %i answer', async (status) => {
    await renderTable(richTable(), data(['Alpha']), () => ({ status, body: { message: 'x' } }))
    await submitSearch('x')
    expect(root().querySelector('[data-xk="table-failure"]')).not.toBeNull()
  })

  it.each([401, 419])('hands %i to onSessionExpired', async (status) => {
    const onSessionExpired = vi.fn()
    await renderTable(richTable(), data(['Alpha']), () => ({ status, body: {} }), '/items', createXitekit({ onSessionExpired }))
    await submitSearch('x')
    expect(onSessionExpired).toHaveBeenCalledWith(status)
  })

  it('sends nothing when the page URL is not a localHref', async () => {
    server = installInertiaServer()
    mounted = await mount(XitekitPage, { schema: richTable(), xk: app, errors: {}, data: data(['A']) }, createXitekit(), '/admin/%2e%2e/items')
    await submitSearch('x')
    expect(server.requests).toEqual([])
    expect(root().querySelector('[data-xk="table-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    expect(root().querySelector('[data-xk="table-retry"]')).toBeNull()
  })
})

describe('table page: rapid changes build on the visit on its way', () => {
  const DELAY = 250

  /** The server's effective state for the parameters it got (what `meta` echoes). */
  function echo(params: URLSearchParams): TableData {
    const filters: Record<string, unknown> = {}
    for (const name of ['code', 'qty', 'status']) {
      const value = params.get(`filter[${name}]`)
      if (value !== null) {
        filters[name] = value
      }
    }
    return data(['Answer'], {
      page: Number(params.get('page') ?? 1),
      total: 60,
      lastPage: 3,
      sort: params.get('sort') ?? '-id',
      search: { term: params.get('search') ?? '', fields: {}, strict: false },
      filters,
    })
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, DELAY * 3))
    await flush(15)
  }

  function sentUrls(): { url: string; aborted: boolean }[] {
    return server!.sent.map((request) => ({ url: request.url.replace(window.location.origin, ''), aborted: request.aborted }))
  }

  /** Sets a filter input and fires its change, flushing less than the server delay. */
  async function quickInput(selector: string, value: string): Promise<void> {
    const input = root().querySelector<HTMLInputElement>(selector)!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(3)
  }

  function typeSearch(term: string): void {
    const input = root().querySelector<HTMLInputElement>('input[name="search"]')!
    input.value = term
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('two quick filter changes: the second visit carries both', async () => {
    await renderTable(richTable(), data(['A'], { total: 60, lastPage: 3 }), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await quickInput('[data-xk-filter="code"] input', 'x')
    await quickInput('[data-xk-filter="qty"] input', '3')
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?filter[code]=x', '/items?filter[code]=x&filter[qty]=3'])
    await settle()
    // Inertia cancelled the first visit; the answer to the second shows both.
    expect(sentUrls()[0]!.aborted).toBe(true)
    expect(requestUrls()).toEqual(['/items?filter[code]=x&filter[qty]=3'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('x')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('3')
  })

  it('a term typed, then a filter picked before the debounce: both go, no second search', async () => {
    await renderTable(richTable(), data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    typeSearch('ab')
    await flush(2)
    await quickInput('[data-xk-filter="code"] input', 'x')
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?search=ab&filter[code]=x'])
    await new Promise((resolve) => setTimeout(resolve, 450))
    await settle()
    // The debounced search was sent with the filter: it does not fire again.
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?search=ab&filter[code]=x'])
    expect(root().querySelector<HTMLInputElement>('input[name="search"]')!.value).toBe('ab')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('x')
  })

  it('a search, then a filter while the search is on its way: the filter visit keeps the term', async () => {
    await renderTable(richTable(), data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    typeSearch('ab')
    root().querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush(3)
    await quickInput('[data-xk-filter="code"] input', 'x')
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?search=ab', '/items?search=ab&filter[code]=x'])
  })

  it('text typed while a visit is on its way stays when its answer arrives, and is searched', async () => {
    await renderTable(richTable(), data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await quickInput('[data-xk-filter="code"] input', 'x')
    typeSearch('late')
    await settle()
    expect(root().querySelector<HTMLInputElement>('input[name="search"]')!.value).toBe('late')
    await new Promise((resolve) => setTimeout(resolve, 450))
    await settle()
    expect(requestUrls()).toEqual(['/items?filter[code]=x', '/items?search=late&filter[code]=x'])
  })

  /** Types into an input without committing it (no `change` event yet). */
  async function typeOnly(selector: string, value: string): Promise<void> {
    const input = root().querySelector<HTMLInputElement>(selector)!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
  }

  it('text typed in text, number and date filters while a visit is on its way survives its answer', async () => {
    await renderTable(richTable(), data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await quickInput('[data-xk-filter="code"] input', 'x')
    await typeOnly('[data-xk-filter="qty"] input', '7')
    await typeOnly('[data-xk-filter="day"] input', '2026-01-02')
    await typeOnly('[data-xk-filter="price"] input', '5')
    await settle()
    expect(requestUrls()).toEqual(['/items?filter[code]=x'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('x')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('7')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="day"] input')!.value).toBe('2026-01-02')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="price"] input')!.value).toBe('5')
    // Committing one now sends it with what the answer brought.
    root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(3)
    await settle()
    expect(requestUrls()).toEqual(['/items?filter[code]=x', '/items?filter[code]=x&filter[qty]=7'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="day"] input')!.value).toBe('2026-01-02')
  })

  it('a filter whose value the answer changes shows the new value, not the typed text', async () => {
    // The server drops `code` (an ignored value): its input follows the answer.
    await renderTable(
      richTable(),
      data(['A'], { filters: { code: 'old' } }),
      (_request, params) => {
        params.delete('filter[code]')
        return { data: echo(params) }
      },
      '/items',
      createXitekit(),
      DELAY,
    )
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('old')
    await quickInput('[data-xk-filter="qty"] input', '3')
    await typeOnly('[data-xk-filter="code"] input', 'typed')
    await settle()
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('3')
  })

  it('clear all drops text typed in filters', async () => {
    await renderTable(richTable(), data(['A'], { filters: { code: 'x' } }), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await typeOnly('[data-xk-filter="qty"] input', '7')
    root().querySelector<HTMLButtonElement>('[data-xk="table-filters-clear"]')!.click()
    await flush(3)
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('')
    await settle()
    expect(requestUrls()).toEqual(['/items'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('')
  })

  it('a filter reset by another one loses its typed text with it', async () => {
    const table = richTable()
    const qty = table.filters!.find((filter) => filter.name === 'qty') as unknown as Record<string, unknown>
    qty.resetOnChange = ['code']
    await renderTable(table, data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await typeOnly('[data-xk-filter="code"] input', 'typed')
    await quickInput('[data-xk-filter="qty"] input', '3')
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('')
    await settle()
    expect(requestUrls()).toEqual(['/items?filter[qty]=3'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('')
  })

  it('a sort, then a page before the answer: the page visit keeps the sort', async () => {
    const table = richTable()
    table.pagination = { perPage: 25, mode: 'simple' }
    await renderTable(table, data(['A'], { total: 60, lastPage: 3 }), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(5)
    root().querySelector<HTMLButtonElement>('[data-xk="table-next"]')!.click()
    await flush(5)
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?sort=name', '/items?page=2&sort=name'])
    await settle()
    expect(root().querySelector('[data-xk="table-pagination"]')?.getAttribute('data-xk-page')).toBe('2')
    expect(root().querySelector('[data-xk-sort="name"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
  })

  it('a page, then a sort before the answer: the sort goes back to page 1', async () => {
    const table = richTable()
    table.pagination = { perPage: 25, mode: 'simple' }
    await renderTable(table, data(['A'], { total: 60, lastPage: 3 }), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    root().querySelector<HTMLButtonElement>('[data-xk="table-next"]')!.click()
    await flush(5)
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(5)
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(5)
    // The second click toggles the pending ascending sort, not the server's.
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?page=2', '/items?sort=name', '/items?sort=-name'])
  })

  it('a failed visit stops being the base: the next change builds on the rows shown', async () => {
    let fail = true
    await renderTable(richTable(), data(['A']), (_request, params) => (fail ? { status: 500, body: {} } : { data: echo(params) }), '/items', createXitekit(), DELAY)
    await quickInput('[data-xk-filter="code"] input', 'x')
    await settle()
    expect(root().querySelector('[data-xk="table-failure"]')).not.toBeNull()
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="code"] input')!.value).toBe('')
    fail = false
    await quickInput('[data-xk-filter="qty"] input', '3')
    expect(sentUrls().map((sent) => sent.url)).toEqual(['/items?filter[code]=x', '/items?filter[qty]=3'])
  })

  it('a refused change keeps the visit on its way as the base', async () => {
    await renderTable(richTable(), data(['A']), (_request, params) => ({ data: echo(params) }), '/items', createXitekit(), DELAY)
    await quickInput('[data-xk-filter="qty"] input', '3')
    await quickInput('[data-xk-filter="code"] input', 'x'.repeat(3000))
    expect(root().querySelector('[data-xk="table-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    await settle()
    expect(requestUrls()).toEqual(['/items?filter[qty]=3'])
    expect(root().querySelector<HTMLInputElement>('[data-xk-filter="qty"] input')!.value).toBe('3')
  })
})

describe('table page follows new props', () => {
  it('replaces rows, controls and typed text when a reload brings new data', async () => {
    let current = data(['Alpha'])
    await renderTable(richTable(), current, () => ({ data: current }))
    const input = root().querySelector<HTMLInputElement>('input[name="search"]')!
    input.value = 'typed but not sent'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    current = data(['Omega'], { search: { term: 'om', fields: {}, strict: false }, sort: 'name', filters: { status: 'published' } })
    router.reload({ only: ['data'] })
    await flush(20)
    expect(root().textContent).toContain('Omega')
    expect(root().textContent).not.toContain('Alpha')
    expect(root().querySelector<HTMLInputElement>('input[name="search"]')!.value).toBe('om')
    expect(root().querySelector('[data-xk-sort="name"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
    // The debounced search for the typed text was dropped with the new state.
    await new Promise((resolve) => setTimeout(resolve, 450))
    await flush(5)
    expect(requestUrls().filter((url) => url.includes('typed'))).toEqual([])
  })

  it('drops a newly masked cell value and a stale failure on new data', async () => {
    let fail = true
    let current = data(['Alpha'])
    await renderTable(richTable(), current, () => (fail ? { network: true } : { data: current }))
    await submitSearch('x')
    expect(root().querySelector('[data-xk="table-failure"]')).not.toBeNull()
    fail = false
    current = data(['Alpha'])
    current.rows[0]!.cells.name = { v: '•••', masked: true }
    router.reload({ only: ['data'] })
    await flush(20)
    expect(root().querySelector('[data-xk="table-failure"]')).toBeNull()
    expect(root().textContent).not.toContain('Alpha')
    expect(root().querySelector('[data-xk-masked]')).not.toBeNull()
  })
})

describe('lazy table widget with features (D14)', () => {
  const dashboard = fixture('dashboard/valid/lazy-table-features.json') as { widgets: { url?: string }[] }
  const response = fixture<{ table: Table; data: TableData }>('dashboard/defs/tableWidgetResponse/valid/recent-orders.json')

  function widgetResponse(): { table: Table; data: TableData } {
    const body = structuredClone(response)
    body.table.search = { enabled: true, fields: ['number'] } as never
    body.table.sort = { allowed: ['id'], default: '-id' }
    ;(body.table.columns[0] as { sortable?: unknown }).sortable = true
    body.table.filters = [{ type: 'text', name: 'number' }]
    body.data.meta = { ...body.data.meta, total: 12, lastPage: 3 }
    return body
  }

  it('shows the enabled controls only and reloads with the query on the widget URL', async () => {
    const url = dashboard.widgets.find((widget) => typeof widget.url === 'string')!.url!
    const calls: { url: string; headers: Record<string, string> }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit) => {
        if (!String(input).startsWith('/_xk/')) {
          return new Response('{}', { status: 404 })
        }
        calls.push({ url: String(input), headers: init.headers as Record<string, string> })
        return new Response(JSON.stringify(widgetResponse()), { status: 200 })
      }),
    )
    mounted = await mount(XitekitPage, { schema: dashboard, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    const widget = root().querySelector('[data-xk="table-widget"]')!
    expect(widget.getAttribute('data-xk-state')).toBe('ready')
    // features: search, sort and pagination on; filters off.
    expect(widget.querySelector('[data-xk="table-search-form"]')).not.toBeNull()
    expect(widget.querySelector('[data-xk-sort="id"]')).not.toBeNull()
    expect(widget.querySelector('[data-xk="table-filters"]')).toBeNull()
    expect(widget.querySelector('[data-xk="table-pagination"]')).not.toBeNull()
    await submitSearch('ORD/42')
    expect(calls.map((call) => call.url)).toEqual([url, `${url}?search=ORD%2F42`])
    expect(calls[1]!.headers['X-Xitekit']).toBe('1')
    expect(root().querySelector('[data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('ready')
  })

  /** The dashboard with every widget feature on (filters too). */
  function dashboardWithFilters(): unknown {
    const schema = structuredClone(dashboard) as { widgets: { features?: Record<string, boolean> }[] }
    for (const widget of schema.widgets) {
      if (widget.features) {
        widget.features.filters = true
      }
    }
    return schema
  }

  interface WidgetCall {
    url: string
    aborted: boolean
  }

  /**
   * Stubs `fetch` for the widget: the first load answers the widget, later
   * ones `answer(url)` (a Response, or `'network'`), after `delay` ms;
   * an aborted call rejects like the browser does.
   */
  function stubWidget(answer: (url: string) => Response | 'network', delay = 0): WidgetCall[] {
    const calls: WidgetCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string, init: RequestInit) => {
        const url = String(input)
        if (!url.startsWith('/_xk/')) {
          return Promise.resolve(new Response('{}', { status: 404 }))
        }
        const call = { url, aborted: false }
        calls.push(call)
        const first = calls.length === 1
        return new Promise<Response>((resolve, reject) => {
          let settled = false
          const timer = setTimeout(() => {
            settled = true
            const result = first ? new Response(JSON.stringify(widgetResponse()), { status: 200 }) : answer(url)
            if (result === 'network') {
              reject(new TypeError('Failed to fetch'))
            } else {
              resolve(result)
            }
          }, first ? 0 : delay)
          init.signal?.addEventListener('abort', () => {
            if (settled) {
              return
            }
            clearTimeout(timer)
            call.aborted = true
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }),
    )
    return calls
  }

  function widget(): Element {
    return root().querySelector('[data-xk="table-widget"]')!
  }

  /** The widget answer for a query URL: rows and a `meta` that echoes it. */
  function answerFor(url: string): Response {
    const params = new URL(url, window.location.origin).searchParams
    const body = widgetResponse()
    const filters: Record<string, string> = {}
    if (params.get('filter[number]') !== null) {
      filters.number = params.get('filter[number]')!
    }
    body.data.meta = {
      ...body.data.meta,
      page: Number(params.get('page') ?? 1),
      sort: params.get('sort') ?? '-id',
      search: { term: params.get('search') ?? '', fields: {}, strict: false },
      filters,
    }
    body.data.rows = body.data.rows.slice(0, 1)
    return new Response(JSON.stringify(body), { status: 200 })
  }

  async function setWidgetFilter(value: string): Promise<void> {
    const input = widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(15)
  }

  function widgetRows(): number {
    return widget().querySelectorAll('tbody > tr[data-slot="tr"]').length
  }

  const url = (): string => dashboard.widgets.find((entry) => typeof entry.url === 'string')!.url!

  it('a 422 on a query reload shows its messages and keeps the rows and controls; the filter stays changeable', async () => {
    let invalid = true
    const calls = stubWidget((target) =>
      invalid ? new Response(JSON.stringify({ message: 'Invalid.', errors: { 'filter.number': ['Number: invalid value.'] } }), { status: 422 }) : answerFor(target),
    )
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    expect(widgetRows()).toBe(2)
    await setWidgetFilter('bad')
    expect(widget().getAttribute('data-xk-state')).toBe('ready')
    expect(widget().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Number: invalid value.')
    expect(widget().querySelector('[data-xk="table-messages"]')?.textContent).not.toContain('filter.number')
    // Messages only: no generic alert, no retry (the same query gets the same answer).
    expect(widget().querySelector('[data-xk="widget-failure"], [data-xk="widget-retry"], [data-xk="widget-failure-retry"]')).toBeNull()
    expect(widgetRows()).toBe(2)
    expect(widget().textContent).toContain('ORD-0042')
    // The controls show the rows on screen again: the failed value is gone.
    expect(widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!.value).toBe('')
    invalid = false
    await setWidgetFilter('ORD-1')
    expect(calls.map((call) => call.url)).toEqual([url(), `${url()}?filter[number]=bad`, `${url()}?filter[number]=ORD-1`])
    expect(widget().querySelector('[data-xk="table-messages"]')).toBeNull()
    expect(widgetRows()).toBe(1)
    expect(widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!.value).toBe('ORD-1')
  })

  it.each([
    ['a 500', () => new Response('{"message":"Server Error"}', { status: 500 })],
    ['a network error', () => 'network' as const],
    ['an invalid answer', () => new Response('<html>login</html>', { status: 200 })],
  ])('%s on a query reload keeps the rows and offers a retry of that request', async (_name, failing) => {
    let fail = true
    const calls = stubWidget((target) => (fail ? failing() : answerFor(target)))
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    await submitSearch('ORD')
    expect(widget().getAttribute('data-xk-state')).toBe('ready')
    expect(widget().querySelector('[data-xk="widget-failure"]')?.getAttribute('data-xk-reason')).toBe('error')
    expect(widgetRows()).toBe(2)
    expect(widget().querySelector('[data-xk="table-search-form"]')).not.toBeNull()
    expect(widget().getAttribute('aria-busy')).toBeNull()
    // No automatic retry.
    await flush(10)
    expect(calls).toHaveLength(2)
    fail = false
    widget().querySelector<HTMLButtonElement>('[data-xk="widget-failure-retry"]')!.click()
    await flush(15)
    expect(calls.map((call) => call.url)).toEqual([url(), `${url()}?search=ORD`, `${url()}?search=ORD`])
    expect(widget().querySelector('[data-xk="widget-failure"]')).toBeNull()
    expect(widgetRows()).toBe(1)
  })

  it('a refused over-long term keeps the rows and controls, sends nothing and offers no retry', async () => {
    const calls = stubWidget((target) => answerFor(target))
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    await submitSearch('x'.repeat(3000))
    expect(calls.map((call) => call.url)).toEqual([url()])
    expect(widget().getAttribute('data-xk-state')).toBe('ready')
    expect(widget().querySelector('[data-xk="widget-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    expect(widget().querySelector('[data-xk="widget-failure-retry"], [data-xk="widget-retry"]')).toBeNull()
    expect(widgetRows()).toBe(2)
    // The typed text stays (it is the user's), so the user can fix it; with
    // the term cleared the next change goes out.
    const input = widget().querySelector<HTMLInputElement>('input[name="search"]')!
    expect(input.value).toHaveLength(3000)
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await setWidgetFilter('ORD-1')
    expect(calls.map((call) => call.url)).toEqual([url(), `${url()}?filter[number]=ORD-1`])
    expect(widget().querySelector('[data-xk="widget-failure"]')).toBeNull()
  })

  it('a refused change while a reload is on its way: that reload still lands and clears the refusal', async () => {
    const calls = stubWidget((target) => answerFor(target), 150)
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    widget().querySelector<HTMLButtonElement>('[data-xk-sort="id"]')!.click()
    await flush(3)
    const filter = widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!
    filter.value = 'x'.repeat(3000)
    filter.dispatchEvent(new Event('input', { bubbles: true }))
    filter.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(3)
    expect(widget().querySelector('[data-xk="widget-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush(10)
    expect(calls.map((call) => [call.url, call.aborted])).toEqual([
      [url(), false],
      [`${url()}?sort=id`, false],
    ])
    expect(widget().querySelector('[data-xk="widget-failure"]')).toBeNull()
    expect(widget().querySelector('[data-xk-sort="id"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
  })

  it('refuses a lone surrogate in a widget search without throwing', async () => {
    const calls = stubWidget((target) => answerFor(target))
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    await submitSearch('\uD800')
    expect(calls).toHaveLength(1)
    expect(widget().querySelector('[data-xk="widget-failure"]')?.getAttribute('data-xk-reason')).toBe('refused')
    expect(mounted.errors).toEqual([])
  })

  it.each([401, 419])('a %i on a query reload keeps the rows and goes to onSessionExpired once', async (status) => {
    const onSessionExpired = vi.fn()
    const calls = stubWidget(() => new Response('{}', { status }))
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit({ onSessionExpired }), '/admin')
    await flush(15)
    await submitSearch('ORD')
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(onSessionExpired).toHaveBeenCalledWith(status)
    expect(widgetRows()).toBe(2)
    await flush(10)
    expect(calls).toHaveLength(2)
  })

  it('rapid changes: a sort and a filter while a search is on its way carry the search', async () => {
    const calls = stubWidget((target) => answerFor(target), 200)
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    const input = widget().querySelector<HTMLInputElement>('input[name="search"]')!
    input.value = 'ORD'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    widget().querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush(3)
    widget().querySelector<HTMLButtonElement>('[data-xk-sort="id"]')!.click()
    await flush(3)
    const filter = widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!
    filter.value = 'N1'
    filter.dispatchEvent(new Event('input', { bubbles: true }))
    filter.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(3)
    expect(calls.map((call) => [call.url, call.aborted])).toEqual([
      [url(), false],
      [`${url()}?search=ORD`, true],
      [`${url()}?sort=id&search=ORD`, true],
      [`${url()}?sort=id&search=ORD&filter[number]=N1`, false],
    ])
    await new Promise((resolve) => setTimeout(resolve, 400))
    await flush(10)
    expect(widget().querySelector<HTMLInputElement>('input[name="search"]')!.value).toBe('ORD')
    expect(widget().querySelector('[data-xk-sort="id"]')?.getAttribute('data-xk-sort-dir')).toBe('asc')
    expect(widget().querySelector<HTMLInputElement>('[data-xk-filter="number"] input')!.value).toBe('N1')
  })

  it('rapid changes: a term typed, then a filter before the debounce: one load with both', async () => {
    const calls = stubWidget((target) => answerFor(target), 100)
    mounted = await mount(XitekitPage, { schema: dashboardWithFilters(), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    const input = widget().querySelector<HTMLInputElement>('input[name="search"]')!
    input.value = 'ORD'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    await setWidgetFilter('N1')
    await new Promise((resolve) => setTimeout(resolve, 500))
    await flush(10)
    expect(calls.map((call) => call.url)).toEqual([url(), `${url()}?search=ORD&filter[number]=N1`])
  })

  it('shows no controls on an embedded widget, even with features', async () => {
    mounted = await mount(XitekitPage, { schema: fixture('dashboard/valid/embedded-table-selection.json'), xk: app, errors: {} }, createXitekit(), '/admin')
    const widget = root().querySelector('[data-xk="table-widget"]')!
    expect(widget.getAttribute('data-xk-state')).toBe('ready')
    expect(widget.querySelector('[data-xk="table-search-form"], [data-xk="table-filters"], [data-xk="table-pagination"], [data-xk-sort]')).toBeNull()
  })
})

describe('feature sets', () => {
  it('ALL_FEATURES switches every control on', () => {
    expect(ALL_FEATURES).toEqual({ search: true, sort: true, filters: true, pagination: true })
  })
})

describe('boolean filters (D32)', () => {
  const booleanFilter = fixture<Record<string, unknown>>('filter/valid/boolean.json')
  const booleanOptions = fixture<Record<string, unknown>>('filter/valid/boolean-options.json')

  function booleanTable(): Table {
    return {
      $v: 1,
      kind: 'table',
      id: 'admin.items',
      title: 'Items',
      endpoint: '/_xk/table/admin.items',
      columns: [
        { type: 'text', name: 'id', title: 'ID', format: 'id' },
        { type: 'text', name: 'name', title: 'Name' },
      ],
      filters: [booleanFilter, booleanOptions],
    } as unknown as Table
  }

  async function pick(filter: string, label: string): Promise<void> {
    root().querySelector<HTMLButtonElement>(`[data-xk-filter="${filter}"] button`)!.click()
    await flush(10)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.trim() === label)
    expect(option, label).toBeDefined()
    option!.click()
    await flush(15)
  }

  it('offers Yes / No (ui.common.yes / no) as 1 / 0 without options, and the option values with options', () => {
    const controls = tableControls(booleanTable(), ALL_FEATURES, ['Yes', 'No'])
    expect(controls.filters.map((control) => [control.name, control.type, control.shape, control.choices])).toEqual([
      ['active', 'boolean', 'scalar', [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]],
      ['archived', 'boolean', 'scalar', [{ value: 'only', label: 'Archived only' }, { value: 'with', label: 'With archived' }]],
    ])
  })

  it('sends filter[active]=1 for Yes and filter[active]=0 for No (filter/valid/boolean)', async () => {
    await renderTable(booleanTable(), data(['A']))
    await pick('active', 'Yes')
    await pick('active', 'No')
    expect(requestUrls()).toEqual(['/items?filter[active]=1', '/items?filter[active]=0'])
  })

  it('sends the chosen option value of a boolean filter with options (filter/valid/boolean-options)', async () => {
    await renderTable(booleanTable(), data(['A']))
    await pick('archived', 'With archived')
    expect(requestUrls()).toEqual(['/items?filter[archived]=with'])
  })

  it.each([
    [true, '1'],
    ['1', '1'],
    [false, '0'],
    ['0', '0'],
  ])('reads the applied state %j of meta.filters (open question 16) and sends it back as %s', (applied, wire) => {
    const controls = tableControls(booleanTable(), ALL_FEATURES, ['Yes', 'No'])
    const state = queryFromMeta(meta({ filters: { active: applied } }), controls)
    expect(state.filters.active).toBe(wire)
    expect(encodePairs(queryPairs({ ...state, page: 2 }, controls))).toBe(`page=2&filter[active]=${wire}`)
  })

  it.each(['true', 'yes', '2', 'on'])('never sends %j for a boolean filter without options', (value) => {
    const controls = tableControls(booleanTable(), ALL_FEATURES, ['Yes', 'No'])
    expect(queryPairs(query({ filters: { active: value } }), controls)).toEqual([])
    expect(queryPairs(query({ filters: { archived: value } }), controls)).toEqual([])
  })

  it('shows a 422 with the key filter.active in the table error area and keeps the rows', async () => {
    await renderTable(booleanTable(), data(['Alpha']), () => ({ status: 422, body: { message: 'Invalid.', errors: { 'filter.active': ['Active: invalid value.'] } } }))
    await pick('active', 'Yes')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Active: invalid value.')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).not.toContain('filter.active')
    expect(root().textContent).toContain('Alpha')
  })

  it('shows filter.active from props.errors in the table error area', async () => {
    server = installInertiaServer()
    mounted = await mount(XitekitPage, { schema: booleanTable(), xk: app, errors: { 'filter.active': 'Active: invalid value.' }, data: data(['A']) }, createXitekit(), '/items')
    expect(root().querySelector('[data-xk="table-messages"]')?.textContent).toContain('Active: invalid value.')
  })
})
