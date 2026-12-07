// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, cellView, createXitekit, type Column, type SharedProps, type Table } from '../src/index.ts'
import TableFilters from '../src/table/TableFilters.vue'
import { appShared } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const labels = { yes: 'Yes', no: 'No' }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function fixture<T>(path: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), 'vendor', 'xitekit-spec', 'fixtures', path), 'utf8')) as T
}

function view(column: Record<string, unknown>, cell: unknown) {
  return cellView({ name: 'c', ...column } as unknown as Column, cell as never, 'en', labels)
}

describe('D90 cell views', () => {
  it('draws badges soft by default, solid for paintOverText, and the declared variant over both', () => {
    expect(view({ type: 'badge' }, { v: 'a', text: 'A' }).variant).toBe('soft')
    expect(view({ type: 'badge', paintOverText: true }, { v: 'a' }).variant).toBe('solid')
    expect(view({ type: 'badge', paintOverText: true, variant: 'dot' }, { v: 'a' }).variant).toBe('dot')
    expect(view({ type: 'badge', variant: 'glow' }, { v: 'a' }).variant).toBe('soft')
    expect(view({ type: 'badge' }, { v: 'a', icon: 'i-lucide-check' }).badgeIcon).toBe('i-lucide-check')
    expect(view({ type: 'badge' }, { v: 'a', icon: 'bad icon' }).badgeIcon).toBeUndefined()
    expect(view({ type: 'text', variant: 'dot' }, { v: 'a' }).variant).toBeUndefined()
  })

  it('shows a single relation as its label, linked only by a localHref', () => {
    expect(view({ type: 'relation' }, { v: 'Acme', href: '/admin/brands/3' })).toMatchObject({ text: 'Acme', href: '/admin/brands/3' })
    expect(view({ type: 'relation' }, { v: 'Acme', href: 'https://evil.example/x' }).href).toBeUndefined()
    expect(view({ type: 'relation' }, { v: 'Acme', href: '//evil.example/x' }).href).toBeUndefined()
    const single = view({ type: 'relation', variant: 'solid', display: 'text', limit: 1 }, { v: 'Acme', items: [{ label: 'X' }], more: 3 })
    expect(single.items).toBeUndefined()
    expect(single.more).toBeUndefined()
    expect(single.variant).toBeUndefined()
  })

  it('shows a many relation as chips or text, cut to limit, with a linked +N', () => {
    const cell = {
      v: null,
      items: [{ label: 'Bolt', href: '/p/1', color: 'success' }, { label: 'Nut', href: 'https://x.example/2' }, { label: 'Washer' }],
      more: 4,
      href: '/parts?filter%5Bmodel_id%5D=7',
    }
    const chips = view({ type: 'relation', many: true, limit: 2 }, cell)
    expect(chips.chips).toBe(true)
    expect(chips.variant).toBe('soft')
    expect(chips.items).toEqual([
      { label: 'Bolt', href: '/p/1', color: 'success' },
      { label: 'Nut', color: 'neutral' },
    ])
    expect(chips.href).toBeUndefined()
    expect(chips.moreHref).toBe('/parts?filter%5Bmodel_id%5D=7')
    const text = view({ type: 'relation', many: true, display: 'text', variant: 'outline' }, cell)
    expect(text.chips).toBeUndefined()
    expect(text.items).toHaveLength(3)
    expect(view({ type: 'relation', many: true }, { ...cell, href: 'javascript:alert(1)' }).moreHref).toBeUndefined()
  })

  it('never makes many-relation chips a quick filter', () => {
    const column = { type: 'relation', many: true, decorations: [{ kind: 'quick_filter', filter: 'brand' }] }
    expect(view(column, { v: null, items: [{ label: 'A' }], filter: { name: 'brand', value: 'a' } }).filter).toBeUndefined()
  })

  it('shows a counter as a number, muted at zero, linked by a localHref; count wins over many', () => {
    expect(view({ type: 'relation', many: true, count: true }, { v: 1234, href: '/parts?x=1', items: [{ label: 'A' }] })).toMatchObject({ text: '1,234', counter: true, href: '/parts?x=1' })
    const zero = view({ type: 'relation', count: true }, { v: 0, href: '/parts?x=1' })
    expect(zero).toMatchObject({ text: '0', zero: true, href: '/parts?x=1' })
    expect(view({ type: 'relation', count: true }, { v: 1.5 }).text).toBe('')
    expect(view({ type: 'relation', count: true }, { v: 2, href: 'https://x.example' }).href).toBeUndefined()
  })

  it('draws no decoration around an empty cell', () => {
    const column = {
      type: 'text',
      decorations: [
        { kind: 'prefix', text: '$' },
        { kind: 'suffix', text: 'pcs' },
        { kind: 'icon', icon: 'i-lucide-box' },
        { kind: 'copy' },
        { kind: 'quick_filter', filter: 'status' },
      ],
    }
    const empty = view(column, { v: null, filter: { name: 'status', value: 'x' } })
    expect(empty).toEqual({ text: '', badge: false, color: 'neutral', masked: false })
    expect(view(column, { v: 'A', filter: { name: 'status', value: 'x' } })).toMatchObject({ prefix: '$', suffix: 'pcs', icon: 'i-lucide-box', copy: 'A', filter: { name: 'status', value: 'x' } })
  })

  it('reads the D90 fixtures', () => {
    const table = fixture<Table>('table/valid/column-variants.json')
    const data = fixture<{ rows: { cells: Record<string, unknown> }[] }>('table-data/valid/column-variants.json')
    const cells = data.rows[0]!.cells
    const columns = Object.fromEntries(table.columns.map((column) => [column.name, column]))
    const children = Object.fromEntries(((columns.model as { columns: Column[] }).columns).map((column) => [column.name, column]))
    expect(cellView(children.brand!, cells.brand as never, 'en')).toMatchObject({ text: 'Acme', href: '/admin/brands/3', filter: { name: 'brand_id', value: '3' } })
    expect(cellView(columns.status!, cells.status as never, 'en')).toMatchObject({ text: 'Active', variant: 'dot', color: 'success', filter: { name: 'status', value: 'active' } })
    expect(cellView(columns.stock!, cells.stock as never, 'en')).toMatchObject({ text: '12 in stock', variant: 'outline' })
    expect(cellView(columns.parts!, cells.parts as never, 'en')).toMatchObject({ chips: true, more: 4, items: [{ label: 'Bolt', href: '/admin/parts/11' }, { label: 'Nut' }] })
    expect(cellView(columns.parts_count!, cells.parts_count as never, 'en')).toMatchObject({ text: '6', counter: true, href: '/admin/parts?filter%5Bmodel_id%5D=7' })
  })
})

describe('D90 tables', () => {
  const app = appShared<SharedProps>()

  async function render(schema: Table, data: unknown): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data }, createXitekit(), '/admin/models')
    await flush(5)
    return mounted
  }

  function variants(filters: Record<string, unknown> = {}) {
    const schema = fixture<Table>('table/valid/column-variants.json')
    const data = fixture<{ meta: Record<string, unknown> }>('table-data/valid/column-variants.json')
    data.meta.filters = filters
    return { schema, data }
  }

  it('draws a stack without child headers, the dot status, chips, +N and the counter', async () => {
    const { schema, data } = variants()
    const page = await render(schema, data)
    const headers = [...page.root.querySelectorAll('thead th')].map((th) => th.textContent?.trim())
    expect(headers).toEqual(['Model', 'Status', 'Stock', 'Parts', 'Parts count'])
    const stack = page.root.querySelector('[data-xk="cell-stack"]')!
    expect(stack.getAttribute('data-xk-stack')).toBe('column')
    expect([...stack.querySelectorAll('[data-xk-stack-child]')].map((child) => child.getAttribute('data-xk-stack-child'))).toEqual(['name', 'brand'])
    expect(stack.querySelector('[data-xk-stack-child="name"]')?.className).toContain('font-semibold')
    expect(page.root.querySelector('[data-xk-variant="dot"]')?.textContent?.trim()).toBe('Active')
    expect(page.root.querySelector('[data-xk-variant="outline"]')?.textContent?.trim()).toBe('12 in stock')
    expect([...page.root.querySelectorAll('[data-xk="cell-item"]')].map((item) => [item.tagName, item.textContent?.trim()])).toEqual([
      ['A', 'Bolt'],
      ['SPAN', 'Nut'],
    ])
    expect(page.root.querySelector('[data-xk="cell-more"]')?.tagName).toBe('SPAN')
    const counter = page.root.querySelector('a[data-xk="cell-counter"]')!
    expect(counter.textContent).toBe('6')
    expect(counter.getAttribute('href')).toBe('/admin/parts?filter%5Bmodel_id%5D=7')
  })

  it('filters by a click on the value, keeps a link with a funnel button, and stores the async label', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const { schema, data } = variants()
    const page = await render(schema, data)
    const status = page.root.querySelector<HTMLButtonElement>('[data-xk="cell-quick-filter-value"]')!
    expect(status.getAttribute('aria-label')).toBe('Filter by Active')
    status.click()
    await flush()
    expect(decodeURIComponent(String(visit.mock.calls.at(-1)?.[0]))).toContain('filter[status]=active')
    const brand = page.root.querySelector('[data-xk-stack-child="brand"]')!
    expect(brand.querySelector('a')?.getAttribute('href')).toBe('/admin/brands/3')
    const funnel = brand.querySelector<HTMLButtonElement>('[data-xk="cell-quick-filter"]')!
    expect(funnel.getAttribute('aria-label')).toBe('Filter by Acme')
    funnel.click()
    await flush()
    const url = decodeURIComponent(String(visit.mock.calls.at(-1)?.[0]))
    expect(url).toContain('filter[brand_id]=3')
    expect(url).not.toContain('page=2')
  })

  it('labels an applied async value with the cell text until its options load', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined))
    const control = { name: 'brand_id', type: 'async_select', shape: 'scalar', label: 'Brand', choices: [], source: 'brand_id', resetOnChange: [], hasDefault: false }
    mounted = await mount(TableFilters, { filters: [control], values: { brand_id: '3' }, endpoint: '/_xk/table/admin.models', open: false, hints: { brand_id: { 3: 'Acme' } } })
    await flush(5)
    expect(mounted.root.textContent).toContain('Brand: Acme')
  })

  it('does nothing when the filter already holds exactly that value', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const { schema, data } = variants({ status: 'active' })
    const page = await render(schema, data)
    page.root.querySelector<HTMLButtonElement>('[data-xk="cell-quick-filter-value"]')!.click()
    await flush()
    expect(visit).not.toHaveBeenCalled()
  })

  it('replaces a list filter with the one value, and never offers a boolean filter', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = {
      $v: 1,
      kind: 'table',
      id: 'admin.items',
      endpoint: '/_xk/table/admin.items',
      columns: [
        { type: 'badge', name: 'tag', title: 'Tag', decorations: [{ kind: 'quick_filter', filter: 'tag' }] },
        { type: 'text', name: 'paid', title: 'Paid', decorations: [{ kind: 'quick_filter', filter: 'paid' }] },
      ],
      filters: [
        { type: 'select', name: 'tag', title: 'Tag', multiple: true, state: 'list', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        { type: 'boolean', name: 'paid', title: 'Paid' },
      ],
    } as unknown as Table
    const data = {
      rows: [{ key: 1, cells: { tag: { v: 'a', text: 'A', filter: { name: 'tag', value: 'a' } }, paid: { v: 'yes', filter: { name: 'paid', value: '1' } } } }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: { tag: ['a', 'b'] }, ignored: [] },
    }
    const page = await render(schema, data)
    const buttons = page.root.querySelectorAll<HTMLButtonElement>('[data-xk="cell-quick-filter-value"], [data-xk="cell-quick-filter"]')
    expect(buttons).toHaveLength(1)
    buttons[0]!.click()
    await flush()
    const url = decodeURIComponent(String(visit.mock.calls.at(-1)?.[0]))
    expect(url).toContain('filter[tag][]=a')
    expect(url).not.toContain('filter[tag][]=b')
  })

  it('pins the actions column, keeps headers one weight and skips interactive stack children', async () => {
    const schema = {
      $v: 1,
      kind: 'table',
      id: 'admin.items',
      endpoint: '/_xk/table/admin.items',
      columns: [
        { type: 'text', name: 'sku', title: 'SKU', bold: true, small: true },
        {
          type: 'stack',
          name: 'who',
          title: 'Who',
          asRow: true,
          columns: [
            { type: 'text', name: 'first' },
            { type: 'actions', name: 'acts' },
            { type: 'stack', name: 'inner', columns: [{ type: 'text', name: 'deep' }] },
            { type: 'badge', name: 'role' },
          ],
        },
        { type: 'actions', name: 'actions' },
      ],
      buttons: { row: [{ key: 'open', scope: 'row', kind: 'link', title: 'Open' }] },
    } as unknown as Table
    const data = {
      rows: [{ key: 1, cells: { sku: { v: 'A-1' }, first: { v: 'Ann' }, deep: { v: 'no' }, role: { v: 'admin' } } }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
    const page = await render(schema, data)
    const sku = page.root.querySelector('thead th')!
    expect(sku.className).not.toContain('font-semibold')
    expect(sku.className).not.toContain('text-xs')
    expect(page.root.querySelector('tbody td')!.className).toContain('font-semibold')
    const stack = page.root.querySelector('[data-xk="cell-stack"]')!
    expect(stack.getAttribute('data-xk-stack')).toBe('row')
    expect(stack.className).not.toContain('flex-wrap')
    expect([...stack.querySelectorAll('[data-xk-stack-child]')].map((child) => child.getAttribute('data-xk-stack-child'))).toEqual(['first', 'role'])
    const ths = page.root.querySelectorAll('thead th')
    expect(ths[ths.length - 1]!.getAttribute('data-pinned')).toBe('right')
    expect(ths[0]!.getAttribute('data-pinned')).toBe('false')
    const tds = page.root.querySelectorAll('tbody td')
    expect(tds[tds.length - 1]!.className).toContain('shadow-[inset_1px_0_0_var(--ui-border)]')
  })

  function items(columns: unknown[], cells: Record<string, unknown>, filters: unknown[], applied: Record<string, unknown> = {}) {
    return {
      schema: { $v: 1, kind: 'table', id: 'admin.items', endpoint: '/_xk/table/admin.items', columns, filters } as unknown as Table,
      data: { rows: [{ key: 1, cells }], meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: applied, ignored: [] } },
    }
  }

  it('offers no quick filter on a masked cell or a range filter, and none again for an applied one-value list', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const { schema, data } = items(
      [
        { type: 'text', name: 'secret', title: 'Secret', masked: true, decorations: [{ kind: 'quick_filter', filter: 'tag' }] },
        { type: 'text', name: 'price', title: 'Price', decorations: [{ kind: 'quick_filter', filter: 'price' }] },
        { type: 'badge', name: 'tag', title: 'Tag', decorations: [{ kind: 'quick_filter', filter: 'tag' }] },
      ],
      { secret: { v: '•••', masked: true, filter: { name: 'tag', value: 'a' } }, price: { v: '10', filter: { name: 'price', value: '10' } }, tag: { v: 'a', text: 'A', filter: { name: 'tag', value: 'a' } } },
      [
        { type: 'select', name: 'tag', title: 'Tag', multiple: true, state: 'list', options: [{ value: 'a', label: 'A' }] },
        { type: 'number_range', name: 'price', title: 'Price' },
      ],
      { tag: ['a'] },
    )
    const page = await render(schema, data)
    const buttons = page.root.querySelectorAll<HTMLButtonElement>('[data-xk="cell-quick-filter-value"], [data-xk="cell-quick-filter"]')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]!.closest('td')?.textContent).toContain('A')
    buttons[0]!.click()
    await flush()
    expect(visit).not.toHaveBeenCalled()
  })

  it('names a hidden-text badge button by its text, with the text as tooltip', async () => {
    const { schema, data } = items(
      [{ type: 'badge', name: 'status', title: 'Status', hideText: true, variant: 'dot', decorations: [{ kind: 'quick_filter', filter: 'status' }] }],
      { status: { v: 'draft', text: 'Draft', color: 'warning', filter: { name: 'status', value: 'draft' } } },
      [{ type: 'select', name: 'status', title: 'Status', options: [{ value: 'draft', label: 'Draft' }] }],
    )
    const page = await render(schema, data)
    const button = page.root.querySelector('[data-xk="cell-quick-filter-value"]')!
    expect(button.getAttribute('aria-label')).toBe('Filter by Draft')
    expect(button.getAttribute('title')).toBe('Draft')
    expect(button.querySelector('.sr-only')?.textContent).toBe('Draft')
  })

  it('draws a non-local chip link as text', async () => {
    const { schema, data } = items(
      [{ type: 'relation', name: 'parts', title: 'Parts', many: true }],
      { parts: { v: null, items: [{ label: 'Out', href: 'https://evil.example/' }, { label: 'In', href: '/parts/1' }] } },
      [],
    )
    const page = await render(schema, data)
    expect([...page.root.querySelectorAll('[data-xk="cell-item"]')].map((item) => [item.tagName, item.getAttribute('href')])).toEqual([
      ['SPAN', null],
      ['A', '/parts/1'],
    ])
  })
})
