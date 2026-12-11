import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  SHOWN_TOAST_LIMIT,
  activeTrail,
  brandHref,
  breadcrumbItems,
  claimToast,
  clientActionTarget,
  compactBreadcrumbItems,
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
  type PageSchema,
  type SharedProps,
  type Toast,
} from '../src/index.ts'
import type { NavigationMenuItem } from '@nuxt/ui'
import { MENU_ICON_FALLBACK } from '../src/layouts/chrome.ts'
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

  it('renders auth.* presets in the auth layout whatever layout arrives (D18)', () => {
    const authLayout = fixture<Layout>('layout/valid/auth.json')
    const appLayout = fixture<Layout>('layout/valid/app.json')
    for (const path of ['auth/valid/login.json', 'auth/valid/register.json', 'auth/valid/forgot.json', 'auth/valid/reset.json', 'auth/valid/verify.json', 'auth/valid/twofactor.json']) {
      const schema = fixture<PageSchema>(path)
      expect(pickLayout(schema, { ...guest, layout: authLayout })).toBe('auth')
      expect(pickLayout(schema, { ...guest, layout: appLayout })).toBe('auth')
      expect(pickLayout(schema, { ...guest, layout: undefined })).toBe('auth')
    }
  })

  it('uses the auth layout when the server sends it, also for other pages', () => {
    const authLayout = fixture<Layout>('layout/valid/auth.json')
    expect(pickLayout(fixture('form/valid/create.json'), { ...guest, layout: authLayout })).toBe('auth')
    expect(pickLayout(fixture('auth/valid/profile-edit.json'), full)).toBe('app')
    expect(pickLayout(fixture('dashboard/valid/overview.json'), full)).toBe('app')
    expect(pickLayout(undefined, { ...guest, layout: { kind: 'other' } as unknown as Layout })).toBe('guest')
  })

  it('renders a page without layout in guest, never inferring app from user, menu or kind (D65)', () => {
    const signedIn = fixture<SharedProps>('shared-props/valid/user-without-layout.json')
    for (const path of ['dashboard/valid/overview.json', 'form/valid/create.json', 'auth/valid/profile-password.json']) {
      expect(pickLayout(fixture(path), signedIn)).toBe('guest')
      expect(pickLayout(fixture(path), { ...full, layout: undefined })).toBe('guest')
    }
    expect(pickLayout(fixture('auth/valid/login.json'), signedIn)).toBe('auth')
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
          active: false,
          icon: 'i-heroicons-tag',
          defaultOpen: true,
          class: 'font-semibold text-default',
          children: [
            { label: 'Items', value: 'catalog.items', badge: { label: '3', color: 'primary', variant: 'soft' }, active: false, to: '/admin/items', class: 'font-normal' },
            { label: 'Docs', value: 'catalog.docs', active: false, to: 'https://example.com/docs', external: true, target: '_blank', rel: 'noopener noreferrer', class: 'font-normal' },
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

  // XIT-390: group titles read as headings, every level below draws its own guide line.
  describe('nested groups', () => {
    const menu: Menu = [
      {
        type: 'group',
        id: 'api',
        title: 'API',
        icon: 'i-lucide-key-round',
        children: [
          { type: 'item', id: 'clients', title: 'Clients', href: '/clients' },
          {
            type: 'group',
            id: 'vendors',
            title: 'Vendors',
            children: [
              { type: 'item', id: 'models', title: 'Models', href: '/models' },
              { type: 'group', id: 'decoders', title: 'Decoders', icon: 'i-lucide-puzzle', children: [{ type: 'item', id: 'vin', title: 'VIN', href: '/vin' }] },
            ],
          },
        ],
      },
    ]
    const find = (items: NavigationMenuItem[], id: string): NavigationMenuItem | undefined => {
      for (const item of items) {
        const hit = item.value === id ? item : find(item.children ?? [], id)
        if (hit) {
          return hit
        }
      }
      return undefined
    }

    it('styles groups as headings and links below the first level as quieter', () => {
      const [items] = navigationItems(menu)
      expect(find(items!, 'api')).toMatchObject({ class: 'font-semibold text-default' })
      expect(find(items!, 'api')!.ui).toBeUndefined()
      expect(find(items!, 'clients')).toMatchObject({ class: 'font-normal' })
      expect(find(items!, 'vin')).toMatchObject({ class: 'font-normal' })
    })

    it('puts a nested guide line under the icon, or under the title without one', () => {
      const [items] = navigationItems(menu)
      expect(find(items!, 'vendors')!.ui).toEqual({ linkTrailingIcon: 'size-4', childList: 'ms-3' })
      expect(find(items!, 'decoders')!.ui).toEqual({ linkTrailingIcon: 'size-4', childList: 'ms-[1.1875rem]' })
    })

    it('keeps the pill for the page link only and tints groups on the active trail', () => {
      const [items] = navigationItems(menu, '/vin')
      expect(find(items!, 'api')).toMatchObject({ active: true, class: 'font-semibold data-active:before:bg-transparent', ui: { linkLeadingIcon: 'text-primary' } })
      expect(find(items!, 'decoders')!.ui).toMatchObject({ linkLeadingIcon: 'text-primary', linkTrailingIcon: 'size-4' })
      expect(find(items!, 'vin')).toMatchObject({ active: true, class: 'font-normal' })
    })

    it('swaps icons no collection has for a generic one by entry type', () => {
      const tree: Menu = [
        { type: 'item', id: 'home', title: 'Home', href: '/', icon: 'i-mdi-gone' },
        { type: 'group', id: 'g', title: 'G', icon: 'i-mdi-gone', children: [{ type: 'item', id: 'x', title: 'X', href: '/x', icon: 'i-lucide-key-round' }] },
      ]
      const [items] = navigationItems(tree, undefined, {}, new Set(['i-mdi-gone']))
      expect(find(items!, 'home')!.icon).toBe(MENU_ICON_FALLBACK.item)
      expect(find(items!, 'g')!.icon).toBe(MENU_ICON_FALLBACK.group)
      expect(find(items!, 'x')!.icon).toBe('i-lucide-key-round')
    })
  })
})

describe('unsafe server links', () => {
  const unsafe = ['javascript:x', '//evil.example', '/\\evil.example', 'data:text/html,x', ' /admin']

  it('renders the js-href menu fixture item without a link', () => {
    expect(navigationItems(fixture<Menu>('menu/invalid/js-href.json'))).toEqual([[{ label: 'A', value: 'a', active: false }]])
  })

  it.each(unsafe)('drops %j from menu items, nested items, crumbs, back links and client actions', (href) => {
    const menu = [
      { type: 'item', id: 'a', title: 'A', href, external: true, target: '_blank' },
      { type: 'group', id: 'g', title: 'G', children: [{ type: 'item', id: 'b', title: 'B', href }] },
    ] as Menu
    expect(navigationItems(menu)).toEqual([
      [
        { label: 'A', value: 'a', active: false },
        { label: 'G', value: 'g', active: false, defaultOpen: true, class: 'font-semibold text-default', children: [{ label: 'B', value: 'b', active: false, class: 'font-normal' }] },
      ],
    ])
    const chrome = pageChrome(undefined, { ...guest, page: { breadcrumbs: [{ title: 'X', href }], back: { href } } })
    expect(chrome).toEqual({ breadcrumbs: [{ title: 'X' }], back: null })
    expect(breadcrumbItems([{ title: 'X', href }])).toEqual([{ label: 'X' }])
    expect(clientActionTarget({ url: href })).toEqual({})
  })

  // Client action `url` is a localHref since 0.3.0-alpha.0.
  it.each(['https://docs.example/x', 'http://docs.example', 'mailto:help@example.com', '?q=1', '#x', '/a/%2e%2e/admin', '/a//b'])(
    'gives the client action url %j no target',
    (url) => {
      expect(clientActionTarget({ url })).toEqual({})
    },
  )

  it('keeps safe links, external ones marked external', () => {
    expect(clientActionTarget({ url: '/admin/help?x=1' })).toEqual({ to: '/admin/help?x=1' })
    expect(navigationItems([{ type: 'item', id: 'm', title: 'M', href: 'mailto:help@example.com', external: true }] as Menu)).toEqual([
      [{ label: 'M', value: 'm', active: false, to: 'mailto:help@example.com', external: true, rel: 'noopener noreferrer' }],
    ])
  })

  it('narrows chrome links to localHref (D68)', () => {
    const external = fixture<Menu>('menu/valid/external-href-with-flag.json')
    expect(navigationItems(external).flat().some((item) => item.external === true)).toBe(true)
    // Without `external: true` an outside URL, mailto: or a placeholder # is not a link.
    for (const href of ['https://example.com/', 'mailto:help@example.com', '#', '?tab=1']) {
      expect(navigationItems([{ type: 'item', id: 'm', title: 'M', href }] as Menu), href).toEqual([[{ label: 'M', value: 'm', active: false }]])
    }
    // An external item is a plain get anchor.
    expect(navigationItems([{ type: 'item', id: 'm', title: 'M', href: 'https://example.com/', external: true, method: 'post' }] as unknown as Menu)).toEqual([[{ label: 'M', value: 'm', active: false }]])
    expect(breadcrumbItems([{ title: 'Ext', href: 'https://example.com/' }, { title: 'Home', href: '/admin' }])).toEqual([{ label: 'Ext' }, { label: 'Home', to: '/admin' }])
    expect(pageChrome({ ...fixture<PageSchema>('form/valid/create.json'), page: { back: { href: 'https://example.com/' } } } as PageSchema, undefined).back).toBeNull()
    expect(brandHref('https://example.com/')).toBeUndefined()
    expect(brandHref('/admin')).toBe('/admin')
  })
})

describe('toasts', () => {
  it('maps spec toasts to Nuxt UI toasts', () => {
    expect(toNuxtToast(fixture<Toast>('notifications/defs/toast/valid/success.json'))).toEqual({
      id: 'xk-t-1',
      title: 'Saved.',
      color: 'success',
      icon: 'i-lucide-circle-check',
      duration: 4000,
    })
    expect(toNuxtToast(fixture<Toast>('notifications/defs/toast/valid/sticky.json'))).toEqual({
      id: 'xk-t-2',
      title: 'Failed.',
      description: 'Try again later.',
      color: 'error',
      icon: 'i-lucide-circle-x',
      duration: Number.POSITIVE_INFINITY,
    })
  })

  it('uses the Nuxt UI default when timeout is absent', () => {
    expect(toNuxtToast({ id: 't-3', type: 'info', message: 'Noted.' }).duration).toBe(5000)
  })

  it('reads timeout in milliseconds, as the pinned spec states', () => {
    // notifications.schema.json#/$defs/toast, vendored as the `Toast` doc comment.
    const types = readFileSync(join(process.cwd(), 'vendor', 'xitekit-spec', 'types', 'index.d.ts'), 'utf8')
    expect(types).toMatch(/`timeout` is milliseconds, `null` keeps it until dismissed\.[^/]*\*\/\s*export interface Toast \{/)
    expect(toNuxtToast({ id: 't-4', type: 'info', message: 'Noted.', timeout: 1500 }).duration).toBe(1500)
  })
})

describe('claimToast', () => {
  it('claims an id once, bounded, and mirrors the ids to sessionStorage', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
    try {
      expect(claimToast('a')).toBe(true)
      expect(claimToast('a')).toBe(false)
      for (let i = 0; i < SHOWN_TOAST_LIMIT + 10; i += 1) {
        claimToast(`n-${i}`)
      }
      const stored = JSON.parse(storage.get('xitekit:shown-toasts') ?? '[]') as string[]
      expect(stored.length).toBe(SHOWN_TOAST_LIMIT)
      expect(stored).not.toContain('a')
      expect(claimToast('a')).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('works without sessionStorage', () => {
    expect(claimToast('no-storage')).toBe(true)
    expect(claimToast('no-storage')).toBe(false)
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

  // D24: a plain-JSON call under /_xk/ carries X-Xitekit: 1.
  it('sends X-Xitekit: 1, Accept and the XSRF token', async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('document', { cookie: 'other=1; XSRF-TOKEN=tok%3D1' })
    await switchLocale('/_xk/locale', 'uk', vi.fn())
    expect(fetch.mock.calls[0]![1].headers).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Xitekit': '1',
      'X-XSRF-TOKEN': 'tok=1',
    })
    vi.unstubAllGlobals()
  })

  it('does not reload when the server answers 400 (missing header)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 400 })))
    const reload = vi.fn()
    await expect(switchLocale('/_xk/locale', 'uk', reload)).rejects.toThrow('HTTP 400')
    expect(reload).not.toHaveBeenCalled()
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

describe('active menu entry from the URL', () => {
  const menu = [
    { type: 'item', id: 'home', title: 'Home', href: '/' },
    { type: 'item', id: 'items', title: 'Items', href: '/items' },
    {
      type: 'group',
      id: 'catalog',
      title: 'Catalog',
      collapsed: true,
      children: [
        { type: 'item', id: 'brands', title: 'Brands', href: '/catalog/brands' },
        { type: 'item', id: 'brands-new', title: 'New brand', href: '/catalog/brands/create?from=menu' },
      ],
    },
    { type: 'item', id: 'docs', title: 'Docs', href: 'https://docs.example/items', external: true },
  ] as Menu

  it('picks the longest matching local path and its groups', () => {
    expect([...activeTrail(menu, '/items')]).toEqual(['items'])
    expect([...activeTrail(menu, '/items/42/edit?tab=1')]).toEqual(['items'])
    expect([...activeTrail(menu, '/catalog/brands/create')]).toEqual(['catalog', 'brands-new'])
    expect([...activeTrail(menu, '/catalog/brands/7')]).toEqual(['catalog', 'brands'])
    expect([...activeTrail(menu, '/')]).toEqual(['home'])
  })

  it('matches whole path segments only, and never `/` as a prefix or an external item', () => {
    expect([...activeTrail(menu, '/items-archive')]).toEqual([])
    expect([...activeTrail(menu, '/reports')]).toEqual([])
    expect([...activeTrail([menu[3]!] as Menu, '/items')]).toEqual([])
  })

  it('leaves the choice to the server when it marks any entry', () => {
    const marked = [...menu.slice(0, 2), { ...(menu[2] as object), children: [{ type: 'item', id: 'b', title: 'B', href: '/catalog/brands', active: false }] }] as Menu
    expect([...activeTrail(marked, '/items')]).toEqual([])
    expect(navigationItems(marked, '/items').flat().find((item) => item.value === 'items')!.active).toBe(false)
  })

  it('opens and highlights the groups around an entry the server marked', () => {
    const marked = [{ ...(menu[2] as object), children: [{ type: 'item', id: 'b', title: 'B', href: '/catalog/brands', active: true }] }] as Menu
    const [catalog] = navigationItems(marked, '/elsewhere')[0]!
    expect(catalog).toMatchObject({ active: true, defaultOpen: true, children: [{ active: true }] })
  })

  it('marks the item and opens its collapsed group', () => {
    const [group] = navigationItems(menu, '/catalog/brands/7')
    const catalog = group!.find((item) => item.value === 'catalog')!
    expect(catalog.active).toBe(true)
    expect(catalog.defaultOpen).toBe(true)
    expect(catalog.children!.map((child) => child.active)).toEqual([true, false])
    expect(navigationItems(menu, '/items')[0]!.find((item) => item.value === 'catalog')!.defaultOpen).toBe(false)
  })
})

describe('compactBreadcrumbItems', () => {
  it('keeps short trails and links the ellipsis to the nearest hidden crumb with a link', () => {
    expect(compactBreadcrumbItems([{ label: 'A', to: '/a' }, { label: 'B' }])).toEqual([{ label: 'A', to: '/a' }, { label: 'B' }])
    expect(compactBreadcrumbItems([{ label: 'A', to: '/a' }, { label: 'B', to: '/a/b' }, { label: 'C', to: '/a/b/c' }, { label: 'D' }])).toEqual([
      { label: '…', title: 'A / B', to: '/a/b', 'aria-label': 'B' },
      { label: 'C', to: '/a/b/c' },
      { label: 'D' },
    ])
    expect(compactBreadcrumbItems([{ label: 'A', to: '/a' }, { label: 'B' }, { label: 'C' }, { label: 'D' }])[0]).toEqual({ label: '…', title: 'A / B', to: '/a', 'aria-label': 'A' })
    expect(compactBreadcrumbItems([{ label: 'A' }, { label: 'B' }, { label: 'C' }])).toEqual([{ label: '…', title: 'A', 'aria-hidden': 'true' }, { label: 'B' }, { label: 'C' }])
  })
})
