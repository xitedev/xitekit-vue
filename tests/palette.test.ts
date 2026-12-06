// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, navigationItems, type Layout, type Menu, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { palettePages, readRecent, rememberRecent } from '../src/layouts/palette.ts'
import { fixture } from './helpers/fixtures.ts'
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
