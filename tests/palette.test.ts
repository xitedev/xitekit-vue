// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, navigationItems, type Layout, type Menu, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { palettePages, readRecent, rememberRecent } from '../src/layouts/palette.ts'
import { paletteMinLength, paletteTarget, paletteTerm, readPaletteResponse } from '../src/layouts/paletteSearch.ts'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const tree = fixture<Menu>('menu/valid/tree.json')
const app: SharedProps = { ...fixture<SharedProps>('shared-props/valid/full.json'), layout: fixture<Layout>('layout/valid/app.json'), menu: tree }
const table = fixture<Table>('table/valid/full.json')
const rows = fixture<TableData>('table-data/valid/full.json')

let mounted: Mounted | undefined

beforeEach(() => window.localStorage.clear())

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function palette(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[data-xk="palette"]')
}

function item(label: string): HTMLElement {
  const found = [...document.body.querySelectorAll<HTMLElement>('[data-xk="palette"] [data-slot="item"]')].find((el) => el.textContent?.includes(label))
  if (!found) {
    throw new Error(`no palette item ${label}`)
  }
  return found
}

async function search(term: string): Promise<void> {
  const input = document.body.querySelector<HTMLInputElement>('[data-xk="palette"] input')!
  input.value = term
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush(10)
}

async function press(init: KeyboardEventInit): Promise<void> {
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  await flush(10)
}

async function render(shared: SharedProps = app, xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema: table, xk: shared, errors: {}, data: rows }, xitekit, '/admin/items')
  await flush(5)
  return mounted
}

describe('palettePages', () => {
  it('lists every menu link with its group path, in menu order', () => {
    const pages = palettePages(navigationItems(tree))
    expect(pages.map((page) => [page.id, page.label, page.path, page.href, page.external])).toEqual([
      ['dashboard', 'Dashboard', [], '/admin', false],
      ['catalog.items', 'Items', ['Catalog'], '/admin/items', false],
      ['catalog.docs', 'Docs', ['Catalog'], 'https://example.com/docs', true],
    ])
    expect(pages[2]!.target).toBe('_blank')
  })
})

describe('recent pages', () => {
  it('keeps menu ids only, newest first, without repeats, at most five', () => {
    for (const id of ['a', 'b', 'c', 'a', 'd', 'e', 'f']) {
      rememberRecent(id)
    }
    expect(readRecent()).toEqual(['f', 'e', 'd', 'a', 'c'])
  })

  it('reads anything else as empty', () => {
    window.localStorage.setItem('xitekit:palette-recent', '{nope')
    expect(readRecent()).toEqual([])
    window.localStorage.setItem('xitekit:palette-recent', JSON.stringify([1, 'x', null]))
    expect(readRecent()).toEqual(['x'])
  })
})

describe('command palette', () => {
  it('opens with Ctrl+K and offers the menu pages and the page commands', async () => {
    await render()
    expect(mounted!.root.querySelector('[data-xk="palette-button"] kbd')?.textContent).toContain('Ctrl')
    expect(mounted!.root.querySelector('[data-xk="palette-button"]')).not.toBeNull()
    await press({ key: 'k', ctrlKey: true })
    expect(palette()).not.toBeNull()
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.outerHTML).toContain('animate-[scale-in')
    expect(palette()!.innerHTML).toContain('motion-safe:data-highlighted:not-data-disabled:translate-x-0.5')
    const opened = palette()!.textContent ?? ''
    expect(opened).toContain(table.buttons!.global![0]!.title)
    expect(opened).toContain('Dashboard')
    await search('d')
    const text = palette()!.textContent ?? ''
    for (const label of ['Dashboard', 'Docs']) {
      expect(text).toContain(label)
    }
    // A second Ctrl+K closes it.
    await press({ key: 'k', ctrlKey: true })
    expect(palette()).toBeNull()
  })

  it('opens from the navbar button and with Cmd+K', async () => {
    await render()
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="palette-button"]')!.click()
    await flush(10)
    expect(palette()).not.toBeNull()
    await press({ key: 'Escape' })
    await press({ key: 'K', metaKey: true })
    expect(palette()).not.toBeNull()
  })

  it('leaves a Ctrl+K an editor already handled, and other chords, alone', async () => {
    await render()
    const handled = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true })
    handled.preventDefault()
    window.dispatchEvent(handled)
    await press({ key: 'k', ctrlKey: true, shiftKey: true })
    await press({ key: 'k' })
    expect(palette()).toBeNull()
  })

  it('visits a page through Inertia and lists it under recent next time', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined as never)
    await render()
    await press({ key: 'k', ctrlKey: true })
    await search('dash')
    item('Dashboard').click()
    await flush(10)
    expect(visit).toHaveBeenCalledWith('/admin')
    expect(palette()).toBeNull()
    expect(readRecent()).toEqual(['dashboard'])
    await press({ key: 'k', ctrlKey: true })
    const recent = document.body.querySelector('[data-xk="palette"] [role="group"]')
    expect(recent?.textContent).toContain('Dashboard')
  })

  it('runs a table command: a toolbar link is followed', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined as never)
    await render()
    await press({ key: 'k', ctrlKey: true })
    const create = table.buttons!.global![0]!
    item(create.title).click()
    await flush(10)
    expect(visit).toHaveBeenCalledWith(create.href)
  })

  it('lists at most five pages before a search, recent ones first', async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ type: 'item' as const, id: `p${index}`, title: `Page ${index}`, href: `/admin/p${index}` }))
    rememberRecent('p6')
    mounted = await mount(
      XitekitPage,
      { schema: { $v: 1, kind: 'dashboard', id: 'home', title: 'Home', widgets: [] }, xk: { ...app, menu: many }, errors: {} },
      createXitekit(),
      '/admin',
    )
    await flush(5)
    await press({ key: 'k', ctrlKey: true })
    const labels = () => [...document.body.querySelectorAll('[data-xk="palette"] [data-slot="item"]')].map((el) => el.textContent?.trim())
    expect(labels()).toEqual(['Page 6', 'Page 0', 'Page 1', 'Page 2', 'Page 3'])
    await search('page')
    expect(labels()).toHaveLength(8)
    await search('zzzz')
    expect(palette()!.querySelector('[role="status"]')?.textContent).toBe('No results')
  })

  it('is not shown without menu links or page commands', async () => {
    mounted = await mount(
      XitekitPage,
      { schema: { $v: 1, kind: 'dashboard', id: 'home', title: 'Home', widgets: [] }, xk: { ...app, menu: [] }, errors: {} },
      createXitekit(),
      '/admin',
    )
    await flush(5)
    expect(mounted.root.querySelector('[data-xk="palette-button"]')).toBeNull()
    await press({ key: 'k', ctrlKey: true })
    expect(palette()).toBeNull()
  })

  it('opens without the modal transition under motion: false', async () => {
    await render(app, createXitekit({ motion: false }))
    await press({ key: 'k', ctrlKey: true })
    expect(palette()).not.toBeNull()
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.outerHTML).not.toContain('animate-[scale-in')
    expect(palette()!.innerHTML).not.toContain('motion-safe:data-highlighted:not-data-disabled:translate-x-0.5')
  })

  it('opens without the modal transition when the system asks for reduced motion', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
    await render()
    await press({ key: 'k', ctrlKey: true })
    expect(document.body.querySelector('[role="dialog"]')!.outerHTML).not.toContain('animate-[scale-in')
  })

  it('opens on a Cyrillic layout (by key code), ignores held keys and stays shut over another dialog', async () => {
    await render()
    await press({ key: 'л', code: 'KeyK', ctrlKey: true })
    expect(palette()).not.toBeNull()
    await press({ key: 'k', ctrlKey: true, repeat: true })
    expect(palette()).not.toBeNull()
    await press({ key: 'Escape' })
    const other = document.createElement('div')
    other.setAttribute('role', 'dialog')
    other.dataset.state = 'open'
    document.body.appendChild(other)
    await press({ key: 'k', ctrlKey: true })
    other.remove()
    expect(palette()).toBeNull()
  })

  it('asks for confirmation before a confirmed action or link chosen in the palette', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined as never)
    const post = vi.spyOn(router, 'post').mockImplementation(() => undefined as never)
    const confirmed: Table = {
      ...table,
      buttons: {
        ...table.buttons!,
        global: [
          ...table.buttons!.global!,
          { key: 'recalculate', kind: 'action', scope: 'global', title: 'Recalculate all', confirm: 'Recalculate every price?' },
          { key: 'export', kind: 'link', scope: 'global', title: 'Export', href: '/admin/items/export', confirm: 'Export everything?' },
        ],
      } as Table['buttons'],
    }
    mounted = await mount(XitekitPage, { schema: confirmed, xk: app, errors: {}, data: rows }, createXitekit(), '/admin/items')
    await flush(5)
    for (const [label, question] of [['Recalculate all', 'Recalculate every price?'], ['Export', 'Export everything?']] as const) {
      await press({ key: 'k', ctrlKey: true })
      item(label).click()
      await flush(10)
      expect(document.body.querySelector('[data-xk="command-confirm"]')).not.toBeNull()
      expect(mounted.bodyText()).toContain(question)
      expect(post).not.toHaveBeenCalled()
      expect(visit).not.toHaveBeenCalled()
      document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')!.click()
      await flush(10)
    }
  })
})

describe('palette server search (D79)', () => {
  const modulesAnswer = fixture<unknown>('shared-props/defs/paletteResponse/valid/modules.json')
  const searchable: SharedProps = { ...app, palette: { search: true } } as SharedProps

  function stubPalette(answer: (url: string) => Response | Promise<Response>): string[] {
    const urls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = String(input)
        if (!url.startsWith('/_xk/palette')) {
          return new Response('{}', { status: 404 })
        }
        urls.push(url)
        return answer(url)
      }),
    )
    return urls
  }

  function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 250))
    await flush(10)
  }

  afterEach(() => vi.unstubAllGlobals())

  it('reads settings, terms and answers by the spec', () => {
    expect(paletteMinLength(undefined)).toBeUndefined()
    expect(paletteMinLength({ search: false })).toBeUndefined()
    expect(paletteMinLength({ search: true })).toBe(2)
    expect(paletteMinLength({ search: true, minLength: 0 })).toBeUndefined()
    expect(paletteTerm('  a  ', 2)).toBeUndefined()
    expect(paletteTerm(' ab ', 2)).toBe('ab')
    expect(paletteTerm('a\u0007b', 1)).toBeUndefined()
    expect(paletteTerm('x'.repeat(201), 1)).toBeUndefined()
    expect(paletteTarget('/_xk/palette', 'a&b c')).toBe('/_xk/palette?q=a%26b%20c')
    expect(paletteTarget('/_xk/palette', 'ab', { module: 'orders', cursor: 'c2lk' })).toBe('/_xk/palette?q=ab&module=orders&cursor=c2lk')
    for (const [path, body] of fixtureDir('shared-props/defs/paletteResponse/valid')) {
      expect(readPaletteResponse(body), path).toBeDefined()
    }
    for (const [path, body] of refusedFixtureDir('shared-props/defs/paletteResponse/invalid')) {
      expect(readPaletteResponse(body), path).toBeUndefined()
    }
  })

  it('never asks without xk.palette.search, nor for a term below minLength', async () => {
    const urls = stubPalette(() => json(200, modulesAnswer))
    await render()
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    expect(urls).toEqual([])
    mounted!.unmount()
    mounted = undefined
    await render(searchable)
    await press({ key: 'k', ctrlKey: true })
    await search('a')
    await settle()
    expect(urls).toEqual([])
  })

  it('shows server modules after its own groups, runs url and event results, and loads more of one module', async () => {
    const urls = stubPalette((url) =>
      url.includes('cursor=')
        ? json(200, { modules: [{ id: 'orders', title: 'Orders', items: [{ id: 'orders.1042', title: 'Order A-1042', action: { url: '/admin/orders/1042' } }, { id: 'orders.1043', title: 'Order A-1043', action: { url: '/admin/orders/1043' } }], cursor: null }] })
        : json(200, modulesAnswer),
    )
    const onClientEvent = vi.fn()
    await render(searchable, createXitekit({ onClientEvent }))
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    expect(urls).toEqual(['/_xk/palette?q=alpha'])
    const text = palette()!.textContent ?? ''
    expect(text).toContain('Orders')
    expect(text).toContain('Order A-1041')
    expect(text.indexOf('Order A-1041')).toBeGreaterThan(text.indexOf('Dashboard'))
    item('Load more').click()
    await flush(10)
    expect(urls[1]).toBe('/_xk/palette?q=alpha&module=orders&cursor=c2lkPTEwNDI')
    expect(palette()!.textContent).toContain('Order A-1043')
    expect(palette()!.textContent?.match(/Order A-1042/g)).toHaveLength(1)
    expect(palette()!.textContent).not.toContain('Load more')
    item('Export alpha').click()
    await flush(10)
    await new Promise((resolve) => setTimeout(resolve, 450))
    expect(onClientEvent).toHaveBeenCalledWith('export.open')
  })

  it('ends a module on an expired cursor, answered like a forged one, and keeps its results (D161)', async () => {
    const urls = stubPalette((url) => (url.includes('cursor=') ? json(200, { modules: [] }) : json(200, modulesAnswer)))
    await render(searchable)
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    item('Load more').click()
    await flush(10)
    expect(urls).toHaveLength(2)
    expect(palette()!.textContent).toContain('Order A-1041')
    expect(palette()!.textContent).not.toContain('Load more')
  })

  it('keeps Load more after a full page of 50 results', async () => {
    const full = { modules: [{ id: 'orders', title: 'Orders', cursor: 'next', items: Array.from({ length: 50 }, (_, index) => ({ id: `o${index}`, title: `Order ${index}`, action: { url: `/admin/orders/${index}` } })) }] }
    stubPalette(() => json(200, full))
    await render(searchable)
    await press({ key: 'k', ctrlKey: true })
    await search('order')
    await settle()
    expect(palette()!.textContent).toContain('Order 49')
    expect(palette()!.textContent).toContain('Load more')
  })

  it('pauses after a 429 without a message, and hides results after a 403', async () => {
    let status = 429
    const urls = stubPalette(() => (status === 200 ? json(200, modulesAnswer) : json(status, { message: 'Slow down.' }, { 'Retry-After': '60' })))
    await render(searchable)
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    expect(urls).toHaveLength(1)
    status = 200
    await search('alphab')
    await settle()
    expect(urls).toHaveLength(1)
    expect(document.body.textContent).not.toContain('Slow down.')
  })

  it('stops asking after a 403 until the next visit, and hands 401 to session expiry', async () => {
    let status = 403
    const urls = stubPalette(() => json(status, {}))
    const onSessionExpired = vi.fn()
    await render(searchable, createXitekit({ onSessionExpired }))
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    await search('alphab')
    await settle()
    expect(urls).toHaveLength(1)
    router.push({ url: '/admin/items?page=2', component: 'Test' })
    await flush(10)
    if (palette() === null) {
      await press({ key: 'k', ctrlKey: true })
    }
    status = 401
    await search('gamma')
    await settle()
    expect(urls).toHaveLength(2)
    expect(onSessionExpired).toHaveBeenCalledWith(401)
  })

  it('drops an answer for an older term', async () => {
    const releases: ((response: Response) => void)[] = []
    stubPalette(() => new Promise<Response>((resolve) => releases.push(resolve)))
    await render(searchable)
    await press({ key: 'k', ctrlKey: true })
    await search('alpha')
    await settle()
    await search('beta')
    await settle()
    releases[0]!(json(200, modulesAnswer))
    await flush(10)
    expect(palette()!.textContent).not.toContain('Order A-1041')
  })
})
