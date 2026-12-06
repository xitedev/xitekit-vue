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

  it('rounds half away from zero and never shows a negative zero', () => {
    expect(view({ format: 'number', formatOptions: { precision: 0 } }, { v: '2.5' }).text).toBe('3')
    expect(view({ format: 'number', formatOptions: { precision: 0 } }, { v: '-2.5' }).text).toBe('-3')
    expect(view({ format: 'number', formatOptions: { precision: 2 } }, { v: '1.005' }).text).toBe('1.01')
    expect(view({ format: 'number', formatOptions: { precision: 0 } }, { v: '-0.4' }).text).toBe('0')
    expect(view({ format: 'money', formatOptions: { precision: 2 } }, { v: { amount: '-0.004', currency: 'USD' } }).text).toBe('$0.00')
  })

  it('formats in the display locale', () => {
    expect(view({ format: 'money', formatOptions: { precision: 2 } }, { v: { amount: '1250.5', currency: 'UAH' } }, 'uk').text).toMatch(/^1\s250,50\s₴$/)
    expect(view({ format: 'percent', formatOptions: { showSign: true } }, { v: '-1.5' }, 'uk').text).toMatch(/^-1,5\s?%$/)
  })

  it('hides a figure that shows as zero after rounding, with its link and decorations', () => {
    expect(view({ format: 'number', formatOptions: { hideZero: true, precision: 0 } }, { v: '0.4' }).text).toBe('')
    expect(view({ format: 'money', formatOptions: { hideZero: true, showSign: true } }, { v: { amount: '0.004', currency: 'USD' } }).text).toBe('')
    expect(view({ format: 'percent', formatOptions: { hideZero: true } }, { v: 0 }).text).toBe('')
    expect(view({ format: 'number', formatOptions: { hideZero: true, precision: 0 } }, { v: '0.5' }).text).toBe('1')
    const empty = view({ format: 'number', prefix: '$', copyable: true, formatOptions: { hideZero: true } }, { v: 0, href: '/orders/1', copy: '0', class: 'font-bold' })
    expect(empty).toEqual({ text: '', badge: false, color: 'neutral', masked: false, className: 'font-bold' })
  })

  it('ignores precision outside 0 to 8 and still formats unknown currencies', () => {
    expect(view({ format: 'number', formatOptions: { precision: 9, showSign: true } }, { v: '1.5' }).text).toBe('+1.5')
    expect(view({ format: 'number', formatOptions: { precision: 2.5, showSign: true } }, { v: '1.5' }).text).toBe('+1.5')
    expect(view({ format: 'money', formatOptions: { showSign: true } }, { v: { amount: '3.2', currency: 'ZZZ' } }).text).toContain('3.20')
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
    // Only a possible E.164 number links, and the link is the parsed number.
    expect(contactHref('phone', '380671234567')).toBeUndefined()
    expect(contactHref('phone', '112')).toBeUndefined()
    expect(contactHref('phone', '+1234')).toBeUndefined()
    expect(contactHref('phone', { number: '0671234567', country: 'UA' })).toBeUndefined()
    expect(view({ format: 'phone', formatOptions: { asLink: true } }, { v: { number: '0671234567', country: 'UA' } }).href).toBeUndefined()
    // `%` would be decoded by the mail client into headers or extra recipients.
    expect(contactHref('email', 'a%0Abcc%3Ax@x.y')).toBeUndefined()
    expect(contactHref('email', '.a..b.@x.yz')).toBeUndefined()
    expect(contactHref('email', 'a@-x-.yz')).toBeUndefined()
    expect(contactHref('email', 'a@x')).toBeUndefined()
    expect(contactHref('email', 'first.last+tag@mail.example.org')).toBe('mailto:first.last+tag@mail.example.org')
    // The server href wins; asLink applies to text columns only.
    expect(view({ format: 'email', formatOptions: { asLink: true } }, { v: 'dana@example.com', href: '/users/1' }).href).toBe('/users/1')
    expect(cellView({ type: 'badge', name: 'e', format: 'email', formatOptions: { asLink: true } } as unknown as Column, { v: 'dana@example.com' } as never, 'en').href).toBeUndefined()
    // Without asLink an email stays text.
    expect(view({ format: 'email' }, { v: 'dana@example.com' }).href).toBeUndefined()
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
        { type: 'text', name: 'qty', title: 'Qty', sortable: true },
        { type: 'text', name: 'blank', title: '', titleIcon: 'i-lucide-tag' },
        { type: 'text', name: 'id', title: 'Id', format: 'uuid' },
        { type: 'badge', name: 'status', title: 'Status', paintOverText: true },
        { type: 'media', name: 'photo', title: 'Photo', innerClass: 'rounded-full' },
      ],
      sort: { allowed: ['price', 'qty'] },
    } as unknown as Table
    const data = {
      rows: [{ key: 1, cells: { name: { v: 'A' }, price: { v: 1 }, bad: { v: 'x' }, qty: { v: 2 }, blank: { v: 'y' }, id: { v: '0f1e2d3c-4b5a-4978-8796-a5b4c3d2e1f0' }, status: { v: 'Paid', color: 'success' }, photo: { media: [{ id: 1, url: '/media/1.png' }] } } }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
    mounted = await mount(XitekitPage, { schema: table, xk: app, errors: {}, data }, createXitekit(), '/icons')
    expect(mounted.errors).toEqual([])
    const heads = [...mounted.root.querySelectorAll('thead th')]
    expect(heads[0]?.querySelector('[data-xk="column-title-icon"]')).not.toBeNull()
    expect(heads[0]?.textContent).toContain('Name')
    expect(mounted.root.querySelector('[data-xk-sort="price"] [data-slot="leadingIcon"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk-sort="qty"] [data-slot="leadingIcon"]')).toBeNull()
    expect(heads[2]?.querySelector('[data-xk="column-title-icon"]')).toBeNull()
    // A header without a title gets no icon: it would have no accessible name.
    expect(heads[4]?.querySelector('[data-xk="column-title-icon"]')).toBeNull()
    expect(mounted.root.innerHTML).not.toContain('<svg>')
    const cells = [...mounted.root.querySelectorAll('tbody td')]
    expect(cells.some((cell) => cell.textContent?.includes('0f1e2d3c') && cell.querySelector('.font-mono') !== null)).toBe(true)
    expect(mounted.root.querySelector('[data-xk="cell-image"]')?.className).toContain('rounded-full')
    const badge = cells.find((cell) => cell.textContent?.trim() === 'Paid')?.querySelector('span > span')
    expect(badge?.className).toMatch(/bg-success(?!\/)/)
  })
})
