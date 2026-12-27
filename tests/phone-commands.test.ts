// @vitest-environment happy-dom
import { TooltipProvider } from 'reka-ui'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import DetailCommands from '../src/detail/DetailCommands.vue'
import { PHONE_QUERY } from '../src/screen.ts'
import { commandIcon, commandIconRtlClass } from '../src/table/commandMenu.ts'
import type { RowCommand } from '../src/table/commands.ts'
import RowCommands from '../src/table/RowCommands.vue'
import { flush, mount, type Mounted } from './helpers/mount.ts'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
})

function screen(phone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query === PHONE_QUERY,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function action(key: string, icon: string): RowCommand {
  return { kind: 'action', target: `/_xk/tables/items/buttons/${key}`, rowKey: 1, command: { key, kind: 'action', title: key, icon, newTab: false } }
}

const three = [action('edit', 'i-lucide-pencil'), action('copy', 'i-lucide-copy'), action('archive', 'i-lucide-archive')]

async function render(component: object, props: Record<string, unknown>): Promise<HTMLElement> {
  mounted = await mount({ render: () => h(TooltipProvider, null, () => h(component, props)) })
  await flush()
  return mounted.root
}

describe('commands on a phone', () => {
  it('folds a row with more than two commands into the menu', async () => {
    screen(true)
    const root = await render(RowCommands, { items: three })
    expect(root.querySelectorAll('[data-xk="row-commands"] [data-xk-command]')).toHaveLength(0)
    expect(root.querySelector('[data-xk="row-commands-menu"]')).not.toBeNull()
  })

  it('keeps two row commands as icon buttons', async () => {
    screen(true)
    const root = await render(RowCommands, { items: three.slice(0, 2) })
    expect(root.querySelectorAll('[data-xk="row-commands"] [data-xk-command]')).toHaveLength(2)
    expect(root.querySelector('[data-xk="row-commands-menu"]')).toBeNull()
  })

  it('shows three row commands inline on a wide screen', async () => {
    screen(false)
    const root = await render(RowCommands, { items: three })
    expect(root.querySelectorAll('[data-xk="row-commands"] [data-xk-command]')).toHaveLength(3)
    expect(root.querySelector('[data-xk="row-commands-menu"]')).toBeNull()
  })

  it('folds more than two page commands into one menu', async () => {
    screen(true)
    const root = await render(DetailCommands, { commands: three, compact: true })
    expect(root.querySelectorAll('[data-xk="detail-commands"] [data-xk-command]')).toHaveLength(0)
    expect(root.querySelector('[data-xk="commands-menu"]')?.getAttribute('aria-label')).toBe('More actions')
  })

  it('keeps two page commands as buttons, and all of them on a wide screen', async () => {
    screen(true)
    let root = await render(DetailCommands, { commands: three.slice(0, 2), compact: true })
    expect(root.querySelectorAll('[data-xk="detail-commands"] [data-xk-command]')).toHaveLength(2)
    mounted?.unmount()
    screen(false)
    root = await render(DetailCommands, { commands: three, compact: true })
    expect(root.querySelectorAll('[data-xk="detail-commands"] [data-xk-command]')).toHaveLength(3)
    expect(root.querySelector('[data-xk="commands-menu"]')).toBeNull()
  })
})

describe('the folded page menu', () => {
  it('hands actions to activate and keeps plain links as links', async () => {
    screen(true)
    const activated: string[] = []
    const link: RowCommand = { kind: 'link', href: '/admin/items/export', command: { key: 'export', kind: 'link', title: 'Export', newTab: true } }
    const confirmed: RowCommand = { kind: 'link', href: '/admin/items/purge', command: { key: 'purge', kind: 'link', title: 'Purge', newTab: false, confirm: { title: 'Purge?', danger: true } as never } }
    const root = await render(DetailCommands, { commands: [three[0]!, link, confirmed], onActivate: (item: RowCommand) => activated.push(item.command.key) })
    const trigger = root.querySelector<HTMLButtonElement>('[data-xk="commands-menu"]')!
    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }))
    trigger.click()
    await flush()
    const exported = document.body.querySelector('[data-xk-command="export"]')!
    expect(exported.getAttribute('href')).toBe('/admin/items/export')
    expect(exported.getAttribute('target')).toBe('_blank')
    expect(exported.getAttribute('rel')).toBe('noopener noreferrer')
    expect(document.body.querySelector('[data-xk-command="purge"]')?.getAttribute('href')).toBeNull()
    document.body.querySelector<HTMLElement>('[data-xk-command="purge"]')!.click()
    await flush()
    expect(activated).toEqual(['purge'])
  })
})

describe('one or two commands on a phone', () => {
  it('are icon buttons named by their title, with a stand-in icon when the server sent none', async () => {
    screen(true)
    const bare: RowCommand[] = [
      { kind: 'action', target: '/_xk/items/1/buttons/check', command: { key: 'check', kind: 'action', title: 'Check', newTab: false } },
      { kind: 'link', href: '/admin/items/1/log', command: { key: 'log', kind: 'link', title: 'Log', newTab: false } },
    ]
    const root = await render(DetailCommands, { commands: bare })
    for (const key of ['check', 'log']) {
      const button = root.querySelector(`[data-xk-command="${key}"]`)!
      expect(button.textContent?.trim()).toBe('')
      expect(button.getAttribute('aria-label')).toBe(key === 'check' ? 'Check' : 'Log')
      expect(button.querySelector('.iconify, svg, [class*="i-lucide"]')).not.toBeNull()
    }
  })

  it('keep their labels on a wide screen', async () => {
    screen(false)
    const root = await render(DetailCommands, { commands: three.slice(0, 2) })
    expect(root.querySelector('[data-xk-command="edit"]')?.textContent).toContain('edit')
  })

  it('flips the link stand-in in RTL and leaves a server icon as sent', async () => {
    screen(true)
    const bare: RowCommand = { kind: 'link', href: '/admin/items/1/log', command: { key: 'log', kind: 'link', title: 'Log', newTab: false } }
    const named: RowCommand = { kind: 'link', href: '/admin/items/1/edit', command: { key: 'named', kind: 'link', title: 'Named', newTab: false, icon: 'i-lucide-pencil' } }
    const zap: RowCommand = { kind: 'action', target: '/_xk/items/1/buttons/check', command: { key: 'check', kind: 'action', title: 'Check', newTab: false } }
    expect(commandIcon(bare)).toBe('i-lucide-arrow-right')
    expect(commandIconRtlClass(bare)).toBe('rtl:[&_svg]:-scale-x-100')
    expect(commandIcon(named)).toBe('i-lucide-pencil')
    expect(commandIconRtlClass(named)).toBeUndefined()
    expect(commandIcon(zap)).toBe('i-lucide-zap')
    expect(commandIconRtlClass(zap)).toBeUndefined()

    const root = await render(DetailCommands, { commands: [bare, named] })
    expect(root.querySelector('[data-xk-command="log"]')?.className).toContain('rtl:[&_svg]:-scale-x-100')
    expect(root.querySelector('[data-xk-command="named"]')?.className).not.toContain('rtl:[&_svg]:-scale-x-100')

    mounted?.unmount()
    const rows = await render(RowCommands, { items: [bare, named] })
    expect(rows.querySelector('[data-xk-command="log"]')?.className).toContain('rtl:[&_svg]:-scale-x-100')
    expect(rows.querySelector('[data-xk-command="named"]')?.className).not.toContain('rtl:[&_svg]:-scale-x-100')
  })
})
