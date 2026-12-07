// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, shallowRef } from 'vue'
import { PAGE_ACTIONS_KEY } from '../src/context.ts'
import { LAYOUT_HEADING_KEY, XitekitDetailHeader, XitekitFieldsBlock, isEmptyView, type DetailSectionView, type RowCommand } from '../src/index.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const section: DetailSectionView = {
  id: 'main',
  title: 'Order',
  columns: 2,
  items: [
    { name: 'number', label: 'Number', span: 1, column: { name: 'number', type: 'text' }, cell: { v: 'ORD-0100' }, masked: false },
    { name: 'notes', label: 'Notes', span: 2, column: { name: 'notes', type: 'text' }, cell: { v: null }, masked: false },
    { name: 'phone', label: 'Phone', span: 1, column: { name: 'phone', type: 'text' }, cell: { v: '•••• 4567', masked: true }, masked: true },
  ],
}

const commands: RowCommand[] = [
  { kind: 'link', href: '/orders/1/edit', command: { key: 'edit', scope: 'global', kind: 'link', title: 'Edit', href: '/orders/1/edit' } } as unknown as RowCommand,
  { kind: 'action', target: '/_xk/orders/1/buttons/archive', command: { key: 'archive', scope: 'global', kind: 'action', title: 'Archive', confirm: { message: 'Archive?' } } } as unknown as RowCommand,
]

describe('detail blocks on their own (XIT-161)', () => {
  it('a fields block shows labels, values, a dash for an empty value and the mask without a reveal controller', async () => {
    mounted = await mount(XitekitFieldsBlock, { section })
    await flush()
    const root = mounted.root
    expect(root.querySelector('[data-xk-section="main"] h2')?.textContent?.trim()).toBe('Order')
    expect(root.querySelector('[data-xk-item="number"] dd')?.textContent?.trim()).toBe('ORD-0100')
    expect(root.querySelector('[data-xk-item="notes"] [data-xk="detail-empty"]')?.textContent).toBe('—')
    expect(root.querySelector('[data-xk-item="notes"]')?.className).toContain('sm:col-span-2')
    expect(root.querySelector('[data-xk-item="phone"] [data-xk-masked]')?.textContent).toBe('Hidden value: •••• 4567')
    expect(root.querySelector('[data-xk="cell-reveal-toggle"]')).toBeNull()
  })

  it('a fields block with a reveal controller shows the revealed text and toggles it', async () => {
    const toggle = vi.fn()
    mounted = await mount(XitekitFieldsBlock, { section, reveal: { shown: (item: { name: string }) => (item.name === 'phone' ? '+1 555 010 4567' : undefined), loading: () => false, toggle } })
    await flush()
    expect(mounted.root.querySelector('[data-xk="cell-revealed"]')?.textContent).toBe('+1 555 010 4567')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk="cell-reveal-toggle"]')!.click()
    expect(toggle).toHaveBeenCalledOnce()
  })

  it('a header outside a layout shows the title and keeps the commands; an action goes to activate, not to the server', async () => {
    const activate = vi.fn()
    const Host = defineComponent(() => () => h(XitekitDetailHeader, { title: 'ORD-0100', description: 'Placed today', commands, onActivate: activate }))
    mounted = await mount(Host)
    await flush()
    const root = mounted.root
    expect(root.querySelector('[data-xk="detail-title"]')?.tagName).toBe('H1')
    expect(root.querySelector('[data-xk="detail-header"] [data-xk="detail-commands"]')).not.toBeNull()
    expect(root.querySelector('a[data-xk-command="edit"]')?.getAttribute('href')).toBe('/orders/1/edit')
    root.querySelector<HTMLButtonElement>('button[data-xk-command="archive"]')!.click()
    expect(activate).toHaveBeenCalledWith(commands[1])
  })

  it('a standalone header under a layout keeps its title and commands (no `page`)', async () => {
    const area = { target: shallowRef<HTMLElement | null>(null), owner: undefined as symbol | undefined }
    const Host = defineComponent(() => {
      provide(LAYOUT_HEADING_KEY, true)
      provide(PAGE_ACTIONS_KEY, area)
      return () => [h('div', { ref: area.target, 'data-xk': 'page-actions' }), h(XitekitDetailHeader, { title: 'ORD-0100', commands })]
    })
    mounted = await mount(Host)
    await flush()
    expect(area.owner).toBeUndefined()
    expect(mounted.root.querySelector('[data-xk="page-actions"]')?.children.length).toBe(0)
    expect(mounted.root.querySelector('[data-xk="detail-title"]')?.textContent?.trim()).toBe('ORD-0100')
    expect(mounted.root.querySelector('[data-xk="detail-header"] [data-xk="detail-commands"]')).not.toBeNull()
  })

  it('isEmptyView: only a value with nothing to show is empty', () => {
    const base = { text: '', badge: false, color: 'neutral' as const, masked: false }
    expect(isEmptyView(base)).toBe(true)
    expect(isEmptyView({ ...base, text: '0' })).toBe(false)
    expect(isEmptyView({ ...base, masked: true })).toBe(false)
    expect(isEmptyView({ ...base, more: 3 })).toBe(false)
    expect(isEmptyView({ ...base, href: '/x' })).toBe(false)
  })
})
