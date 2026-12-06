// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, cellView, createXitekit, type Column, type SharedProps, type Table } from '../src/index.ts'
import { contactHref } from '../src/dashboard/cells.ts'
import { appShared } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

const labels = { yes: 'Yes', no: 'No' }
const app = appShared<SharedProps>()

function view(column: Record<string, unknown>, cell: unknown, locale = 'en') {
  return cellView({ type: 'text', ...column } as unknown as Column, cell as never, locale, labels)
}

const usd = (amount: string) => ({ amount, currency: 'USD' })

describe('formatOptions (column.schema.json)', () => {
  it('fixes the fraction digits with precision, digits kept as strings', () => {
    expect(view({ format: 'number', formatOptions: { precision: 2 } }, { v: 1234 }).text).toBe('1,234.00')
    expect(view({ format: 'number', formatOptions: { precision: 1 } }, { v: '9007199254740993.25' }).text).toBe('9,007,199,254,740,993.3')
    expect(view({ format: 'percent', formatOptions: { precision: 0 } }, { v: '12.5' }).text).toBe('13%')
    expect(view({ format: 'money', formatOptions: { precision: 0 } }, { v: usd('12.50'), formatted: '$12.50' }).text).toBe('$13')
  })

  it('shows the sign of positive figures with showSign, never on zero', () => {
    expect(view({ format: 'number', formatOptions: { showSign: true } }, { v: 5 }).text).toBe('+5')
    expect(view({ format: 'number', formatOptions: { showSign: true } }, { v: -5 }).text).toBe('-5')
    expect(view({ format: 'number', formatOptions: { showSign: true } }, { v: 0 }).text).toBe('0')
    expect(view({ format: 'percent', formatOptions: { showSign: true } }, { v: '2.5' }).text).toBe('+2.5%')
    expect(view({ format: 'money', formatOptions: { showSign: true } }, { v: usd('3.20') }).text).toBe('+$3.20')
  })

  it('leaves the currency symbol out with hideSymbol, at the currency scale', () => {
    expect(view({ format: 'money', formatOptions: { hideSymbol: true } }, { v: usd('1250.5'), formatted: '$1,250.50' }).text).toBe('1,250.50')
    expect(view({ format: 'money', formatOptions: { hideSymbol: true } }, { v: { amount: '1250', currency: 'JPY' } }).text).toBe('1,250')
  })

  it('shows a zero as empty with hideZero, whatever the server text says', () => {
    expect(view({ format: 'money', formatOptions: { hideZero: true } }, { v: usd('0.00'), formatted: '$0.00' }).text).toBe('')
    expect(view({ format: 'number', formatOptions: { hideZero: true } }, { v: 0 }).text).toBe('')
    expect(view({ format: 'number', formatOptions: { hideZero: true } }, { v: 7 }).text).toBe('7')
  })

  it('keeps the server text when a value does not fit the format', () => {
    expect(view({ format: 'number', formatOptions: { precision: 2 } }, { v: 'n/a', text: 'n/a' }).text).toBe('n/a')
    expect(view({ format: 'money', formatOptions: { hideSymbol: true } }, { v: '12', formatted: '12 USD' }).text).toBe('12 USD')
  })

  it('links phones and emails with asLink, built from the checked value only', () => {
    const phone = view({ format: 'phone', formatOptions: { asLink: true } }, { v: { number: '+380671234567', country: 'UA' } })
    expect(phone.href).toBe('tel:+380671234567')
    expect(phone.text).toBe('+380 67 123 4567')
    expect(view({ format: 'phone' }, { v: '+380671234567' }).href).toBeUndefined()
    expect(view({ format: 'email', formatOptions: { asLink: true } }, { v: 'dana@example.com' }).href).toBe('mailto:dana@example.com')
    expect(contactHref('email', 'a@b.c?subject=x')).toBeUndefined()
    expect(contactHref('email', 'javascript:alert(1)//@x.y')).toBeUndefined()
    expect(contactHref('email', 'two words@x.y')).toBeUndefined()
    expect(contactHref('phone', '+38 (067) 123')).toBeUndefined()
    expect(contactHref('phone', 'javascript:1')).toBeUndefined()
    // A masked value never becomes a link.
    expect(view({ format: 'phone', formatOptions: { asLink: true } }, { v: '•••• 4567', masked: true }).href).toBeUndefined()
  })

  it('shows uuids in monospace, solid badges with paintOverText and the media innerClass', () => {
    expect(view({ format: 'uuid' }, { v: '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0' }).mono).toBe(true)
    expect(cellView({ type: 'badge', name: 's', paintOverText: true } as unknown as Column, { v: 'Paid' } as never, 'en').solid).toBe(true)
    const media = cellView({ type: 'media', name: 'm', innerClass: 'rounded-full' } as unknown as Column, { media: [{ url: '/media/1.png' }] } as never, 'en')
    expect(media.mediaClass).toBe('rounded-full')
    const hostile = cellView({ type: 'media', name: 'm', innerClass: '"><script>' } as unknown as Column, { media: [{ url: '/media/1.png' }] } as never, 'en')
    expect(hostile.mediaClass).toBeUndefined()
  })
})

describe('column header icon', () => {
  let mounted: Mounted | undefined
  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
  })

  it('draws titleIcon before the title, sortable or not', async () => {
    const table = {
      $v: 1,
      kind: 'table',
      id: 'admin.icons',
      endpoint: '/_xk/table/admin.icons',
      columns: [
        { type: 'text', name: 'name', title: 'Name', titleIcon: 'i-lucide-tag' },
        { type: 'text', name: 'price', title: 'Price', titleIcon: 'i-lucide-banknote', sortable: true },
        { type: 'text', name: 'bad', title: 'Bad', titleIcon: '<svg>' },
      ],
      sort: { allowed: ['price'] },
    } as unknown as Table
    const data = {
      rows: [{ key: 1, cells: { name: { v: 'A' }, price: { v: 1 }, bad: { v: 'x' } } }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
    mounted = await mount(XitekitPage, { schema: table, xk: app, errors: {}, data }, createXitekit(), '/icons')
    expect(mounted.errors).toEqual([])
    const heads = [...mounted.root.querySelectorAll('thead th')]
    expect(heads[0]?.querySelector('[data-xk="column-title-icon"]')).not.toBeNull()
    expect(heads[0]?.textContent).toContain('Name')
    expect(heads[1]?.querySelector('[data-xk-sort="price"] svg, [data-xk-sort="price"] [class*="iconify"], [data-xk-sort="price"] span')).not.toBeNull()
    expect(heads[2]?.querySelector('[data-xk="column-title-icon"]')).toBeNull()
    expect(mounted.root.innerHTML).not.toContain('<svg>')
  })
})
