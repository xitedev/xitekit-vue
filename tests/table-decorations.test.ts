// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { XitekitPage, cellView, createXitekit, defineRegistry, type Column, type SharedProps, type Table } from '../src/index.ts'
import { formatPattern } from '../src/dashboard/pattern.ts'
import { appShared } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const labels = { yes: 'Yes', no: 'No' }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function view(column: Partial<Column>, cell: unknown, locale = 'en') {
  return cellView({ type: 'text', ...column } as Column, cell as never, locale, labels)
}

describe('CLDR patterns', () => {
  const instant = new Date('2026-12-05T14:07:09Z')

  it('formats the supported letters with localised names', () => {
    expect(formatPattern(instant, 'dd.MM.yyyy HH:mm:ss', 'uk', 'UTC')).toBe('05.12.2026 14:07:09')
    expect(formatPattern(instant, "d MMMM yyyy 'р.'", 'uk', 'UTC')).toBe('5 грудня 2026 р.')
    expect(formatPattern(instant, 'LLLL', 'uk', 'UTC')).toBe('грудень')
    expect(formatPattern(instant, 'EEE, MMM d, yy h:mm a', 'en', 'UTC')).toBe('Sat, Dec 5, 26 2:07 PM')
    expect(formatPattern(instant, "h 'o''clock'", 'en', 'UTC')).toBe("2 o'clock")
    expect(formatPattern(instant, 'yyyy-MM-dd', 'ar-EG', 'UTC')).toBe('2026-12-05')
  })

  it('keeps numbers Gregorian, Latin and unpadded for one letter, in every locale and zone', () => {
    const morning = new Date('2026-03-05T09:05:03Z')
    expect(formatPattern(morning, 'H:mm', 'en', 'UTC')).toBe('9:05')
    expect(formatPattern(morning, 'd.M.yyyy', 'uk', 'UTC')).toBe('5.3.2026')
    expect(formatPattern(morning, 'dd/MM/yyyy', 'th', 'UTC')).toBe('05/03/2026')
    expect(formatPattern(morning, 'dd/MM/yyyy', 'fa', 'UTC')).toBe('05/03/2026')
    expect(formatPattern(morning, 'h:mm:ss', 'lt', 'UTC')).toBe('9:05:03')
    expect(formatPattern(morning, 'HH:mm', 'en', 'Asia/Kolkata')).toBe('14:35')
    expect(formatPattern(morning, 'd MMM', 'fi', 'UTC')).not.toMatch(/^5 \d+$/)
  })

  it('refuses letters the value kind does not have', () => {
    expect(view({ format: 'time', formatOptions: { pattern: 'dd.MM.yyyy HH:mm' } } as Partial<Column>, { v: '09:05' }).text).toBe('09:05')
    expect(view({ format: 'date', formatOptions: { pattern: 'HH:mm' } } as Partial<Column>, { v: '2026-11-02' }).text).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date('2026-11-02T00:00:00Z')),
    )
  })

  it('refuses unsupported letters, broken quotes and odd values', () => {
    expect(formatPattern(instant, 'Q yyyy', 'en')).toBeUndefined()
    expect(formatPattern(instant, 'yyy', 'en')).toBeUndefined()
    expect(formatPattern(instant, "'open", 'en')).toBeUndefined()
    expect(formatPattern(instant, 'x'.repeat(65), 'en')).toBeUndefined()
    expect(formatPattern(instant, 42, 'en')).toBeUndefined()
    expect(formatPattern(new Date('nope'), 'yyyy', 'en')).toBeUndefined()
  })

  it('applies formatOptions.pattern to date, datetime and time cells, else the locale default', () => {
    expect(view({ format: 'date', formatOptions: { pattern: 'dd.MM.yyyy' } } as Partial<Column>, { v: '2026-11-02' }).text).toBe('02.11.2026')
    expect(view({ format: 'time', formatOptions: { pattern: 'h:mm a' } } as Partial<Column>, { v: '18:30' }).text).toBe('6:30 PM')
    expect(view({ format: 'time' }, { v: '18:30' }).text).toBe('18:30')
    expect(view({ format: 'date', formatOptions: { pattern: 'Q' } } as Partial<Column>, { v: '2026-11-02' }).text).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date('2026-11-02T00:00:00Z')),
    )
    expect(view({ format: 'date' }, { v: '2026-02-30' }).text).toBe('2026-02-30')
    expect(view({ format: 'date', formatOptions: { pattern: 'yyyy' } } as Partial<Column>, { v: '2026-11-02', text: 'server' }).text).toBe('server')
  })
})

describe('decorations', () => {
  it('copies cell.copy, else the shown text', () => {
    expect(view({ decorations: [{ kind: 'copy' }] }, { v: 'A-1', copy: 'full-id' }).copy).toBe('full-id')
    expect(view({ decorations: [{ kind: 'copy' }] }, { v: 'A-1' }).copy).toBe('A-1')
    expect(view({ decorations: [{ kind: 'copy' }] }, { v: '' }).copy).toBeUndefined()
    expect(view({}, { v: 'A-1', copy: 'x' }).copy).toBeUndefined()
  })

  it('reads a popover as text or {title, text}', () => {
    expect(view({ decorations: [{ kind: 'popover' }] }, { v: 1, popover: 'More' }).popover).toEqual({ text: 'More' })
    expect(view({ decorations: [{ kind: 'popover' }] }, { v: 1, popover: { title: 'T', text: 'More' } }).popover).toEqual({ title: 'T', text: 'More' })
    expect(view({ decorations: [{ kind: 'popover' }] }, { v: 1, popover: { title: 'T' } }).popover).toBeUndefined()
    expect(view({}, { v: 1, popover: 'More' }).popover).toBeUndefined()
  })

  it('takes a quick filter only when the cell names the decoration filter', () => {
    const column = { decorations: [{ kind: 'quick_filter', filter: 'status' }] } as Partial<Column>
    expect(view(column, { v: 'Draft', filter: { name: 'status', value: 'draft' } }).filter).toEqual({ name: 'status', value: 'draft' })
    expect(view(column, { v: 'Draft', filter: { name: 'status', value: 7 } }).filter).toEqual({ name: 'status', value: '7' })
    expect(view(column, { v: 'Draft', filter: { name: 'other', value: 'draft' } }).filter).toBeUndefined()
    expect(view(column, { v: 'Draft', filter: { name: 'status', value: 1.5 } }).filter).toBeUndefined()
    expect(view(column, { v: 'Draft' }).filter).toBeUndefined()
  })

  it('keeps a valid server class, masked cells included, and nothing else of a masked cell', () => {
    expect(view({}, { v: 1, class: 'text-error font-mono' }).className).toBe('text-error font-mono')
    expect(view({}, { v: 1, class: '"><script>' }).className).toBeUndefined()
    expect(view({}, { v: 1, class: 'x'.repeat(513) }).className).toBeUndefined()
    const masked = view({ decorations: [{ kind: 'copy' }, { kind: 'popover' }] }, { v: '•••', masked: true, class: 'italic', copy: 'raw', popover: 'raw' })
    expect(masked).toEqual({ text: '•••', badge: false, color: 'neutral', masked: true, className: 'italic' })
  })
})

describe('decorated cells on a table page', () => {
  const app = appShared<SharedProps>()

  function table(columns: unknown[]): Table {
    return {
      $v: 1,
      kind: 'table',
      id: 'admin.items',
      endpoint: '/_xk/table/admin.items',
      columns,
      filters: [
        { type: 'select', name: 'status', title: 'Status', options: [{ value: 'draft', label: 'Draft' }] },
        { type: 'select', name: 'tag', title: 'Tag', multiple: true, state: 'list', options: [{ value: 'a', label: 'A' }] },
      ],
    } as unknown as Table
  }

  function data(cells: Record<string, unknown>, row: Record<string, unknown> = {}) {
    return {
      rows: [{ key: 1, cells, ...row }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
  }

  async function render(schema: Table, rows: unknown, registry = createXitekit()): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data: rows }, registry, '/items')
    await flush(5)
    return mounted
  }

  it('copies to the clipboard and shows popover content as text', async () => {
    const write = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    const page = await render(
      table([{ type: 'text', name: 'sku', title: 'SKU', decorations: [{ kind: 'copy' }, { kind: 'popover' }] }]),
      data({ sku: { v: 'A-1', copy: 'sku:A-1', popover: { title: '<b>T</b>', text: 'Line' } } }),
    )
    expect(page.errors).toEqual([])
    page.root.querySelector<HTMLButtonElement>('[data-xk="cell-copy"]')!.click()
    await flush()
    expect(write).toHaveBeenCalledWith('sku:A-1')
    const trigger = page.root.querySelector<HTMLButtonElement>('[data-xk="cell-popover"]')!
    expect(trigger.getAttribute('aria-label')).toBe('<b>T</b>')
    trigger.click()
    await flush(5)
    const content = document.querySelector('[data-xk="cell-popover-content"]')
    expect(content?.textContent).toContain('<b>T</b>')
    expect(content?.querySelector('b')).toBeNull()
  })

  it('applies a quick filter as one value or a list, and offers none for a filter the table lacks', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(
      table([
        { type: 'badge', name: 'status', title: 'Status', decorations: [{ kind: 'quick_filter', filter: 'status' }] },
        { type: 'text', name: 'tag', title: 'Tag', decorations: [{ kind: 'quick_filter', filter: 'tag' }] },
        { type: 'text', name: 'brand', title: 'Brand', decorations: [{ kind: 'quick_filter', filter: 'brand' }] },
      ]),
      data({
        status: { v: 'draft', text: 'Draft', filter: { name: 'status', value: 'draft' } },
        tag: { v: 'a', filter: { name: 'tag', value: 'a' } },
        brand: { v: 'b', filter: { name: 'brand', value: 'b' } },
      }),
    )
    const buttons = page.root.querySelectorAll<HTMLButtonElement>('[data-xk="cell-quick-filter-value"]')
    expect(buttons.length).toBe(2)
    expect(buttons[0].getAttribute('aria-label')).toBe('Filter by Draft')
    buttons[0].click()
    await flush()
    expect(String(visit.mock.calls.at(-1)?.[0])).toContain('filter[status]=draft')
    buttons[1].click()
    await flush()
    expect(decodeURIComponent(String(visit.mock.calls.at(-1)?.[0]))).toContain('filter[tag][]=a')
  })

  it('puts server classes on the row, the column cells and the cell', async () => {
    const page = await render(table([{ type: 'text', name: 'sku', title: 'SKU', class: 'font-mono' }]), data({ sku: { v: 'A-1', class: 'text-error' } }, { class: 'bg-elevated' }))
    expect(page.root.querySelector('tbody tr')?.className).toContain('bg-elevated')
    expect(page.root.querySelector('tbody td')?.className).toContain('font-mono')
    expect(page.root.querySelector('tbody td span.text-error')).not.toBeNull()
  })

  it('renders a registered column component with copies of its props, else the cell text', async () => {
    const seen: unknown[] = []
    const Stars = defineComponent({
      props: { props: { type: Object, required: true }, cellProps: { type: Object, required: true }, column: { type: Object, required: true }, cell: { type: Object, required: true } },
      setup(props) {
        seen.push(props)
        ;(props.props as Record<string, unknown>).max = 99
        return () => h('span', { 'data-test': 'stars' }, `${String(props.cellProps.value)}/${String(props.props.max)}`)
      },
    })
    const columns = [{ type: 'component', name: 'rating', title: 'Rating', component: 'Stars', props: { max: 5 }, decorations: [{ kind: 'copy' }] }]
    const schema = table(columns)
    const rows = data({ rating: { v: 4, text: '4 of 5', props: { value: 4 } } })
    const page = await render(schema, rows, createXitekit({ registry: defineRegistry({ columnComponents: { Stars } }) }))
    expect(page.root.querySelector('[data-test="stars"]')?.textContent).toBe('4/99')
    expect(page.root.querySelector('[data-xk="cell-component"]')).not.toBeNull()
    expect((schema.columns[0] as unknown as { props: { max: number } }).props.max).toBe(5)
    expect(page.root.querySelector('[data-xk="cell-component"] [data-xk="cell-copy"]')).not.toBeNull()
    mounted!.unmount()
    mounted = undefined
    const plain = await render(table(columns), rows)
    expect(plain.root.querySelector('tbody td')?.textContent).toContain('4 of 5')
  })
})
