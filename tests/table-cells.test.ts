// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, cellView, createXitekit, safeHref, type Column, type SharedProps, type Table } from '../src/index.ts'
import { formatDateValue } from '../src/dashboard/cells.ts'
import { appShared, fixtureDir, fixture } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

const labels = { yes: 'Yes', no: 'No' }

function view(column: Partial<Column>, cell: unknown, locale = 'en') {
  return cellView({ type: 'text', ...column } as Column, cell as never, locale, labels)
}

describe('cell formats', () => {
  it('formats numbers, percentages and ids from v when the server sends no text', () => {
    expect(view({ format: 'number' }, { v: 1234567 }).text).toBe(new Intl.NumberFormat('en').format(1234567))
    expect(view({ format: 'number' }, { v: '1234.5' }).text).toBe('1,234.5')
    expect(view({ format: 'number' }, { v: '1234.5' }, 'uk').text).toBe(new Intl.NumberFormat('uk', { minimumFractionDigits: 1 }).format(1234.5))
    expect(view({ format: 'percent' }, { v: '12.5' }).text).toBe('12.5%')
    // D68: a fractional JSON number is not a cell figure; it is not formatted.
    expect(view({ format: 'percent' }, { v: 12.5 }).text).toBe('12.5')
    expect(view({ format: 'number' }, { v: 2 ** 53 }).text).toBe(String(2 ** 53))
    expect(view({ format: 'id' }, { v: 123456 }).text).toBe('123456')
    // Not a number: shown as sent, never guessed.
    expect(view({ format: 'number' }, { v: 'n/a' }).text).toBe('n/a')
    expect(view({ format: 'number' }, { v: '1e400' }).text).toBe('1e400')
  })

  it('prefers the server text: formatted, then text', () => {
    expect(view({ format: 'number' }, { v: 5, text: 'five', formatted: 'FIVE' }).text).toBe('FIVE')
    expect(view({ format: 'number' }, { v: 5, text: 'five' }).text).toBe('five')
  })

  it('formats dates and instants in the display locale; anything else is shown as sent', () => {
    expect(view({ format: 'date' }, { v: '2026-11-02' }).text).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date('2026-11-02T00:00:00Z')),
    )
    expect(view({ format: 'datetime' }, { v: '2026-11-02T08:11:00Z' }).text).toBe(
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2026-11-02T08:11:00Z')),
    )
    expect(view({ format: 'datetime' }, { v: '2026-11-02T08:11:00Z', text: '02.11.2026 10:11' }).text).toBe('02.11.2026 10:11')
    expect(view({ format: 'date' }, { v: 'yesterday' }).text).toBe('yesterday')
    expect(formatDateValue('2026-13-45', 'date', 'en')).toBeUndefined()
    expect(formatDateValue(42, 'date', 'en')).toBeUndefined()
    // An unknown locale falls back to en instead of throwing.
    expect(formatDateValue('2026-11-02', 'date', 'not a locale')).toBeDefined()
  })

  it('shows booleans with the dictionary labels', () => {
    expect(view({ format: 'boolean' }, { v: true }).text).toBe('Yes')
    expect(view({ format: 'boolean' }, { v: false }).text).toBe('No')
  })

  it('shows money from formatted, else formats {amount, currency}', () => {
    expect(view({ format: 'money' }, { v: { amount: '12.50', currency: 'USD' }, formatted: '$12.50' }).text).toBe('$12.50')
    expect(view({ format: 'money' }, { v: { amount: '12.50', currency: 'USD' } }).text).toBe('$12.50')
  })
})

describe('cell structures', () => {
  it('lists many-relation items with their own safe links and the rest as +N', () => {
    const result = view(
      { type: 'relation', many: true },
      {
        items: [
          { label: 'A4', href: '/admin/models/4', color: 'gray' },
          { label: 'Evil', href: 'javascript:alert(1)' },
          { label: 'Far', href: '//evil.example/x' },
          { label: '' },
          'not an item',
        ],
        more: 7,
      },
    )
    expect(result.items).toEqual([
      { label: 'A4', href: '/admin/models/4', color: 'neutral' },
      { label: 'Evil', color: 'neutral' },
      { label: 'Far', color: 'neutral' },
    ])
    expect(result.more).toBe(7)
  })

  it('shows media with safe URLs only (app paths and http(s), never mailto:, tel: or ?query)', () => {
    const result = view(
      { type: 'media', display: 'gallery', count: 3 },
      {
        media: [
          { id: 1, url: '/media/1.png', thumbnail: '/media/1-thumb.png', name: 'One' },
          { id: 2, url: 'javascript:alert(1)' },
          { id: 3, url: 'mailto:a@example.com' },
          { id: 4, url: 'https://cdn.example.com/4.png', thumbnail: 'javascript:x' },
          { id: 5, url: '?x=1' },
          { id: 6, url: '/media/6.png' },
          { id: 7, url: '/media/7.png' },
        ],
      },
    )
    expect(result.media).toEqual([
      { kind: 'image', url: '/media/1.png', src: '/media/1-thumb.png', name: 'One' },
      { kind: 'image', url: 'https://cdn.example.com/4.png', src: 'https://cdn.example.com/4.png', name: '' },
      { kind: 'image', url: '/media/6.png', src: '/media/6.png', name: '' },
    ])
    expect(view({ type: 'media', display: 'file' }, { media: [{ id: 1, url: '/files/a.pdf', name: 'a.pdf' }] }).media).toEqual([
      { kind: 'file', url: '/files/a.pdf', src: '/files/a.pdf', name: 'a.pdf' },
    ])
  })

  it('renders link columns as a link or a button, opening _blank with noopener', () => {
    expect(view({ type: 'link', appearance: 'button', target: '_blank' }, { href: 'https://example.com/x', text: 'Site' })).toMatchObject({
      text: 'Site',
      href: 'https://example.com/x',
      button: true,
      newTab: true,
    })
    expect(view({ type: 'link' }, { href: '/admin/x' }).text).toBe('/admin/x')
    const unsafe = view({ type: 'link' }, { href: 'javascript:alert(1)', text: 'Click' })
    expect(unsafe.href).toBeUndefined()
    expect(unsafe.text).toBe('Click')
  })

  it('applies prefix, suffix, icon and tooltip decorations (plain text, checked icon tokens)', () => {
    const result = view(
      {
        decorations: [
          { kind: 'prefix', text: '<b>#</b>' },
          { kind: 'suffix', text: 'pcs' },
          { kind: 'icon', icon: 'i-lucide-box', position: 'end' },
          { kind: 'tooltip' },
        ],
      },
      { v: 3, tooltip: 'Three <img src=x>' },
    )
    expect(result).toMatchObject({ text: '3', prefix: '<b>#</b>', suffix: 'pcs', icon: 'i-lucide-box', iconEnd: true, tooltip: 'Three <img src=x>' })
    expect(view({ decorations: [{ kind: 'icon', icon: 'javascript:alert(1)' }] }, { v: 1 }).icon).toBeUndefined()
  })

  it('hides badge text visually for hideText, keeping it for screen readers', () => {
    expect(view({ type: 'badge', hideText: true }, { v: 'paid', text: 'Paid', color: 'success' })).toMatchObject({ text: 'Paid', badge: true, srOnly: true })
  })
})

describe('masked cells and masked columns', () => {
  const leak = {
    v: '•••• •• 42',
    masked: true,
    text: '+380 50 123 4542',
    formatted: '+380501234542',
    href: '/people/42',
    tooltip: '+380501234542',
    items: [{ label: '+380501234542', href: '/x' }],
    media: [{ id: 1, url: '/media/secret.png' }],
    more: 3,
  }

  it('shows the mask only, whatever else the cell carries', () => {
    const result = view({ decorations: [{ kind: 'tooltip' }, { kind: 'prefix', text: 'tel' }] }, leak)
    expect(result).toEqual({ text: '•••• •• 42', badge: false, color: 'neutral', masked: true })
  })

  it('shows nothing of an unflagged cell in a masked column (fail closed)', () => {
    expect(view({ masked: true }, { v: '+380501234542', text: '+380 50 123 4542', href: '/x' })).toEqual({
      text: '',
      badge: false,
      color: 'neutral',
      masked: true,
    })
    expect(view({ masked: true }, { v: '•••• •• 42', masked: true }).text).toBe('•••• •• 42')
    expect(view({ masked: 'yes' as never }, { v: { number: '+380501234542', country: 'UA' }, formatted: '+380 50 123 4542' })).toEqual({
      text: '',
      badge: false,
      color: 'neutral',
      masked: true,
    })
  })
})

describe('every valid column fixture renders in a table page', () => {
  const app = appShared<SharedProps>()
  let mounted: Mounted | undefined

  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
  })

  const cells: Record<string, Record<string, unknown>> = {
    status: { v: 'paid', text: 'Paid', color: 'success' },
    progress: { v: 2, props: { steps: 4 } },
    website: { href: 'https://example.com/site', text: 'Website' },
    logo: { media: [{ id: 5, url: '/media/5/logo.png', thumbnail: '/media/5/thumb.png' }] },
    models: { items: [{ label: 'A4', href: '/admin/models/4' }], more: 2 },
    brand: { v: 'Acme', href: '/admin/brands/3', id: 3 },
    name: { v: 'Alpha' },
    sku: { v: 'AB-12' },
    createdAt: { v: '2026-11-02T08:11:00Z', text: '02.11.2026 10:11' },
    phone_country: { v: '•••', masked: true },
    id: { v: 12 },
    phone: { v: '•••• •• 4567', masked: true },
    price: { v: { amount: '12.50', currency: 'USD' }, formatted: '$12.50', format: 'money' },
  }

  it.each(fixtureDir<Column>('column/valid'))('%s', async (_path, column) => {
    const table = { $v: 1, kind: 'table', id: 'admin.columns', endpoint: '/_xk/table/admin.columns', columns: [column] } as unknown as Table
    const data = {
      rows: [{ key: 1, cells }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
    mounted = await mount(XitekitPage, { schema: table, xk: app, errors: {}, data }, createXitekit(), '/columns')
    expect(mounted.errors).toEqual([])
    expect(mounted.root.querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-state')).toBe('ready')
    const interactive = ['actions', 'checkbox', 'drag_handle'].includes(column.type)
    expect(mounted.root.querySelectorAll('thead th').length).toBe(interactive ? 0 : 1)
    for (const anchor of mounted.root.querySelectorAll('a[href]')) {
      expect(safeHref(anchor.getAttribute('href'))).toBeDefined()
      if (anchor.getAttribute('target') === '_blank') {
        expect(anchor.getAttribute('rel')).toContain('noopener')
      }
    }
    if (column.masked === true) {
      const cell = cells[column.name]!
      expect(mounted.root.querySelector('tbody [data-xk-masked]')?.textContent).toBe(`Hidden value: ${cell.v}`)
    }
    // Component props are never rendered.
    expect(mounted.root.innerHTML).not.toContain('steps')
  })

  it('renders stack children in one cell', async () => {
    const column = fixture<Column>('column/valid/stack.json')
    const table = { $v: 1, kind: 'table', id: 'admin.stack', endpoint: '/_xk/table/admin.stack', columns: [column] } as unknown as Table
    const data = {
      rows: [{ key: 1, cells }],
      meta: { page: 1, perPage: 25, total: 1, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
    }
    mounted = await mount(XitekitPage, { schema: table, xk: app, errors: {}, data }, createXitekit(), '/columns')
    const stack = mounted.root.querySelector('[data-xk="cell-stack"]')
    expect(stack?.textContent).toContain('Alpha')
    expect(stack?.textContent).toContain('AB-12')
  })
})
