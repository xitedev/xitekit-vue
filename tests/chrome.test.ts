import { describe, expect, it, vi } from 'vitest'
import {
  breadcrumbItems,
  dialogComponent,
  dialogContentGuards,
  dialogWidthClass,
  drawerDirection,
  layoutFlags,
  navigationItems,
  pageChrome,
  pickLayout,
  switchLocale,
  toNuxtToast,
  type Form,
  type Layout,
  type Menu,
  type PageChrome,
  type SharedProps,
  type Toast,
} from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'

const full = fixture<SharedProps>('shared-props/valid/full.json')
const guest = fixture<SharedProps>('shared-props/valid/guest.json')

describe('pickLayout', () => {
  it('picks auth for auth presets, otherwise the shared layout kind', () => {
    expect(pickLayout(fixture('auth/valid/login.json'), full)).toBe('auth')
    expect(pickLayout(fixture('auth/valid/twofactor.json'), guest)).toBe('auth')
    expect(pickLayout(fixture('auth/valid/profile-password.json'), full)).toBe('app')
    expect(pickLayout(fixture('auth/valid/profile-password.json'), guest)).toBe('guest')
    expect(pickLayout(fixture('form/valid/create.json'), { ...guest, layout: fixture<Layout>('layout/valid/guest.json') })).toBe('guest')
    expect(pickLayout(undefined, full)).toBe('app')
    expect(pickLayout(undefined, undefined)).toBe('guest')
  })
})

describe('layoutFlags', () => {
  it('reads the layout fixture and hides the locale switcher with fewer than two locales', () => {
    expect(layoutFlags(fixture<Layout>('layout/valid/app.json'), 2)).toEqual({
      showLocaleSwitcher: true,
      showThemeToggle: true,
      collapsibleSidebar: false,
    })
    expect(layoutFlags(fixture<Layout>('layout/valid/guest.json'), 1)).toEqual({
      showLocaleSwitcher: false,
      showThemeToggle: true,
      collapsibleSidebar: false,
    })
  })
})

describe('pageChrome', () => {
  it('uses the form page block over shared page chrome', () => {
    const form = fixture<Form>('form/valid/without-model.json')
    expect(pageChrome(form, full)).toEqual(form.page)
  })

  it('falls back to shared page chrome, then to nothing', () => {
    expect(pageChrome(fixture('form/valid/create.json'), full)).toEqual(full.page)
    expect(pageChrome(undefined, { ...guest, page: fixture<PageChrome>('layout/defs/page/valid/crumbs.json') })).toEqual(
      fixture('layout/defs/page/valid/crumbs.json'),
    )
    expect(pageChrome(undefined, guest)).toEqual(fixture('layout/defs/page/valid/no-back.json'))
  })

  it('maps breadcrumbs to UBreadcrumb items', () => {
    expect(breadcrumbItems(fixture<PageChrome>('layout/defs/page/valid/crumbs.json').breadcrumbs)).toEqual([
      { label: 'Items', to: '/admin/items' },
      { label: 'Alpha Widget' },
    ])
  })
})

describe('navigationItems', () => {
  it('maps the menu fixture to UNavigationMenu items', () => {
    expect(navigationItems(fixture<Menu>('menu/valid/tree.json'))).toEqual([
      [
        { label: 'Dashboard', value: 'dashboard', icon: 'i-heroicons-home', active: true, to: '/admin' },
        {
          label: 'Catalog',
          value: 'catalog',
          icon: 'i-heroicons-tag',
          defaultOpen: true,
          children: [
            { label: 'Items', value: 'catalog.items', badge: { label: '3', color: 'primary' }, active: false, to: '/admin/items' },
            { label: 'Docs', value: 'catalog.docs', to: 'https://example.com/docs', external: true, target: '_blank' },
          ],
        },
      ],
    ])
    expect(navigationItems(fixture<Menu>('menu/valid/empty.json'))).toEqual([])
  })

  it('splits top-level dividers into groups', () => {
    const menu: Menu = [
      { type: 'item', id: 'a', title: 'A', href: '/a' },
      { type: 'divider', id: 'd1' },
      { type: 'divider', id: 'd2' },
      { type: 'item', id: 'b', title: 'B', href: '/b' },
    ]
    expect(navigationItems(menu).map((group) => group.map((item) => item.label))).toEqual([['A'], ['B']])
  })
})

describe('toasts', () => {
  it('maps spec toasts to Nuxt UI toasts', () => {
    expect(toNuxtToast(fixture<Toast>('notifications/defs/toast/valid/success.json'))).toEqual({
      id: 'xk-t-1',
      title: 'Saved.',
      color: 'success',
      duration: 4000,
    })
    expect(toNuxtToast(fixture<Toast>('notifications/defs/toast/valid/sticky.json'))).toEqual({
      id: 'xk-t-2',
      title: 'Failed.',
      description: 'Try again later.',
      color: 'error',
      duration: Number.POSITIVE_INFINITY,
    })
  })
})

describe('dialogs', () => {
  it('opens slideover forms in a drawer on their side and others in a modal', () => {
    const drawer = fixture<Form>('form/valid/drawer.json').modal
    const modal = fixture<Form>('form/valid/create.json').modal
    expect(dialogComponent(drawer)).toBe('drawer')
    expect(drawerDirection(drawer)).toBe('right')
    expect(dialogWidthClass(drawer)).toBe('w-full max-w-xl')
    expect(dialogComponent(modal)).toBe('modal')
    expect(dialogWidthClass(modal)).toBe('sm:max-w-2xl')
    expect(dialogComponent(undefined)).toBe('modal')
    expect(drawerDirection({ mode: 'slideover', side: 'left' })).toBe('left')
  })

  it('blocks escape and click-away only when the options say so', () => {
    expect(dialogContentGuards(undefined)).toEqual({})
    const guards = dialogContentGuards({ closeOnEscape: false, closeOnClickAway: false })
    const event = new Event('x', { cancelable: true })
    guards.onEscapeKeyDown?.(event)
    expect(event.defaultPrevented).toBe(true)
    expect(guards.onPointerDownOutside).toBeTypeOf('function')
  })
})

describe('switchLocale', () => {
  it('posts {locale} as JSON and reloads on success', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const reload = vi.fn()
    await switchLocale('/_xk/locale', 'uk', reload)
    expect(fetch).toHaveBeenCalledWith('/_xk/locale', expect.objectContaining({ method: 'POST', body: '{"locale":"uk"}' }))
    expect(reload).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('does not reload when the server refuses the locale', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 422 })))
    const reload = vi.fn()
    await expect(switchLocale('/_xk/locale', 'xx', reload)).rejects.toThrow('HTTP 422')
    expect(reload).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
