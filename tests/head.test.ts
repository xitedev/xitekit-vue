// @vitest-environment happy-dom
import type { Page } from '@inertiajs/core'
import { createHeadManager } from '@inertiajs/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { applyHeadPlan, headPlan, headTags } from '../src/head.ts'
import {
  XitekitErrorPage,
  createXitekit,
  documentTitle,
  listenToHead,
  readHead,
  type HeadRouter,
  type HeadSettings,
  type TitleSources,
} from '../src/index.ts'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'
import { flush, mount } from './helpers/mount.ts'

interface TitleVector {
  note: string
  op: 'title'
  input: TitleSources & { head?: HeadSettings }
  expected: string
}

const OPTIONS = { pageComponent: 'Xitekit', errorComponent: 'XitekitError' }

function managed(): string[] {
  return Array.from(document.head.querySelectorAll('meta[data-xk-head]')).map((meta) => {
    const attr = meta.hasAttribute('property') ? 'property' : 'name'
    const media = meta.getAttribute('media')
    return `${meta.getAttribute(attr)}=${meta.getAttribute('content')}${media ? ` @${media}` : ''}`
  })
}

function page(xk: unknown, schema?: unknown, component = 'Xitekit'): Pick<Page, 'component' | 'props'> {
  return { component, props: { errors: {}, xk, ...(schema === undefined ? {} : { schema }) } as Page['props'] }
}

function fakeRouter() {
  const listeners = new Map<string, Set<(event: CustomEvent<{ page?: Page }>) => void>>()
  const router: HeadRouter = {
    on(type, callback) {
      const set = listeners.get(type) ?? new Set()
      set.add(callback)
      listeners.set(type, set)
      return () => set.delete(callback)
    },
  }
  const fire = (type: 'navigate' | 'success' | 'error', value: Pick<Page, 'component' | 'props'>) => {
    for (const callback of listeners.get(type) ?? []) {
      callback(new CustomEvent('inertia:' + type, { detail: { page: value as Page } }))
    }
  }
  return { router, fire, count: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0) }
}

beforeEach(() => {
  // As a server's SSR head renders it: the root title carries `data-inertia` (XIT-268).
  document.head.innerHTML = '<title data-xk-default="Acme" data-inertia="">Acme</title><meta name="viewport" content="width=device-width">'
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('document title (D125 item 2)', () => {
  const vectors = fixture<{ vectors: TitleVector[] }>('head/title/case.json').vectors

  it.each(vectors.map((vector) => [vector.note, vector] as const))('%s', (_note, vector) => {
    expect(documentTitle(vector.input)).toBe(vector.expected)
  })

  it.each(vectors.filter((vector) => vector.input.head !== undefined).map((vector) => [vector.note, vector] as const))(
    '%s, through readHead',
    (_note, vector) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      expect(documentTitle({ ...vector.input, head: readHead(vector.input.head) })).toBe(vector.expected)
    },
  )
})

describe('readHead', () => {
  it.each(fixtureDir<{ head?: unknown }>('shared-props/valid').filter(([path]) => path.includes('/head-')))(
    '%s keeps every field',
    (_path, shared) => {
      expect(readHead(shared.head)).toEqual(shared.head)
    },
  )

  it('drops an invalid field, keeps the rest and cleans texts instead of refusing them', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const head = readHead({
      title: 'Order \u202E71',
      appName: 'Acme',
      titleTemplate: '{title} {title}',
      description: ' a\u0007b '.padEnd(320, 'x'),
      themeColor: { light: '#ffffff' },
      robots: 'nofollow',
      extra: 1,
    })
    // D115 item 2: an unknown robots value counts as noindex.
    expect(head).toEqual({ title: 'Order \u202E71', appName: 'Acme', description: 'a b '.padEnd(300, 'x'), robots: 'noindex' })
    expect(documentTitle({ head })).toBe('Order 71 · Acme')
    expect(readHead({ description: '   ' })).toEqual({})
  })

  it.each(refusedFixtureDir<{ head?: Record<string, unknown> }>('shared-props/invalid').filter(([path]) => path.includes('/head-')))(
    '%s: never throws, and keeps only schema-valid colours, templates and robots values',
    (_path, shared) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const head = readHead(shared.head) ?? {}
      for (const key of ['themeColor', 'titleTemplate'] as const) {
        if (head[key] !== undefined) expect(head[key]).toEqual(shared.head?.[key])
      }
      expect([undefined, 'noindex', 'index']).toContain(head.robots)
    },
  )

  it.each([
    ['short hex', '#fff'],
    ['eight-digit hex', '#ffffffff'],
    ['colour name', 'purple'],
  ])('refuses a theme colour: %s', (_name, themeColor) => {
    // (a pair with an extra key is read without it, D115)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(readHead({ themeColor })).toEqual({})
  })

  it('cuts a long title to 200 code points', () => {
    expect(documentTitle({ head: readHead({ title: '😀'.repeat(201) }) })).toBe('😀'.repeat(200))
  })

  it('accepts every template the schema allows and nothing else', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const ok of ['{title}', '{title} · {app}', '{app}: {title}', 'x {title} y']) {
      expect(readHead({ titleTemplate: ok })?.titleTemplate).toBe(ok)
    }
    for (const bad of ['{app}', '{title}{title}', '{title}{app}{app}', '{title} {page}', '{title}\n', '{title} {']) {
      expect(readHead({ titleTemplate: bad })?.titleTemplate).toBeUndefined()
    }
  })
})

describe('head tags (D125 item 3)', () => {
  const sources = (head: HeadSettings): TitleSources => ({ head })

  it('always emits noindex on app and auth pages, never Open Graph', () => {
    const head: HeadSettings = { title: 'Users', appName: 'Acme', robots: 'index', description: 'All users.' }
    for (const kind of ['app', 'auth'] as const) {
      const tags = headTags(head, kind, sources(head), undefined)
      expect(tags.filter((tag) => tag.key === 'robots')).toEqual([{ attr: 'name', key: 'robots', content: 'noindex, nofollow' }])
      expect(tags.some((tag) => tag.attr === 'property')).toBe(false)
    }
    expect(headTags({}, 'app', sources({}), undefined).map((tag) => tag.key)).toEqual(['robots'])
  })

  it('turns on Open Graph only for index on an explicit guest layout', () => {
    const head: HeadSettings = { title: 'Prices', appName: 'Acme', robots: 'index', description: 'Public price list.' }
    expect(headTags(head, 'guest', sources(head), undefined)).toEqual([
      { attr: 'name', key: 'description', content: 'Public price list.' },
      { attr: 'property', key: 'og:title', content: 'Prices' },
      { attr: 'property', key: 'og:site_name', content: 'Acme' },
      { attr: 'property', key: 'og:description', content: 'Public price list.' },
      { attr: 'property', key: 'og:type', content: 'website' },
    ])
    expect(headTags(head, 'none', sources(head), undefined).filter((tag) => tag.key === 'robots')).toHaveLength(1)
    expect(headTags(head, 'none', sources(head), undefined).some((tag) => tag.attr === 'property')).toBe(false)
  })

  it('uses the application name as og:title without a page title, and leaves og:description out without a description', () => {
    const head: HeadSettings = { appName: 'Acme', robots: 'index' }
    expect(headTags(head, 'guest', sources(head), undefined).map((tag) => `${tag.key}=${tag.content}`)).toEqual([
      'og:title=Acme',
      'og:site_name=Acme',
      'og:type=website',
    ])
  })

  it('leaves robots unmanaged on a guest page without robots and emits noindex for robots noindex', () => {
    expect(headTags({ title: 'Prices' }, 'guest', sources({}), undefined)).toEqual([])
    expect(headTags({ robots: 'noindex' }, 'guest', sources({}), undefined).map((tag) => tag.content)).toEqual(['noindex, nofollow'])
  })

  it('emits a theme-colour pair with media, or one tag for a forced theme', () => {
    const head: HeadSettings = { themeColor: { light: '#ffffff', dark: '#111827' } }
    expect(headTags(head, 'guest', sources(head), undefined)).toEqual([
      { attr: 'name', key: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' },
      { attr: 'name', key: 'theme-color', content: '#111827', media: '(prefers-color-scheme: dark)' },
    ])
    expect(headTags(head, 'guest', sources(head), 'dark')).toEqual([{ attr: 'name', key: 'theme-color', content: '#111827' }])
    expect(headTags({ themeColor: '#7c3aed' }, 'guest', sources({}), 'dark')).toEqual([{ attr: 'name', key: 'theme-color', content: '#7c3aed' }])
  })
})

describe('page head plans', () => {
  it('reads the title chain from a Xitekit page', () => {
    const dashboard = fixture<{ props: { xk: unknown; schema: unknown } }>('page/valid/dashboard-head.json').props
    const plan = headPlan(page(dashboard.xk, dashboard.schema), OPTIONS, 'Acme')
    applyHeadPlan(document, plan, undefined)
    expect(document.title).toBe(documentTitle(plan.sources))
    expect(managed()).toContain('robots=noindex, nofollow')
  })

  it('keeps a server title off the tab of auth.browser (D256)', () => {
    const plan = headPlan(page({ head: {}, locale: 'en', layout: { kind: 'auth' } }, { $v: 1, kind: 'form', preset: 'auth.browser', title: 'Sent to a***@example.test', fields: [] }), OPTIONS, '')
    expect(documentTitle(plan.sources)).toBe('Confirm this browser')
  })

  it('treats an auth preset as auth whatever the layout says', () => {
    const login = fixture<{ props: { xk: Record<string, unknown>; schema: unknown } }>('page/invalid/head-robots-index-on-auth-login.json').props
    const plan = headPlan(page({ ...login.xk, layout: { kind: 'guest' } }, login.schema), OPTIONS, '')
    expect(plan.kind).toBe('auth')
    applyHeadPlan(document, plan, undefined)
    expect(managed()).toEqual(['robots=noindex, nofollow'])
  })

  it('falls back to the preset title and the dashboard dictionary title', () => {
    const login = headPlan(page({ head: {}, locale: 'uk', layout: { kind: 'auth' } }, { $v: 1, kind: 'form', preset: 'auth.login', fields: [] }), OPTIONS, '')
    expect(documentTitle(login.sources)).toBe('Вхід')
    const dashboard = headPlan(page({ head: { appName: 'Acme' }, layout: { kind: 'app' } }, { $v: 1, kind: 'dashboard', widgets: [] }), OPTIONS, '')
    expect(documentTitle(dashboard.sources)).toBe('Dashboard · Acme')
  })

  it('takes the last breadcrumb of a host page and ignores a schema prop of another component', () => {
    const xk = { head: { appName: 'Acme' }, layout: { kind: 'app', brand: { title: 'Brand' } }, page: { breadcrumbs: [{ title: 'Orders', href: '/orders' }, { title: 'Order 17' }] } }
    const plan = headPlan(page(xk, { $v: 1, kind: 'dashboard', title: 'Ignored', widgets: [] }, 'Host/Orders'), OPTIONS, '')
    expect(documentTitle(plan.sources)).toBe('Order 17 · Acme')
  })

  it('titles the error page by its status message, with and without head', () => {
    const withHead = { component: 'XitekitError', props: { errors: {}, status: 404, xk: { head: { appName: 'Acme' }, layout: { kind: 'app' } } } as Page['props'] }
    applyHeadPlan(document, headPlan(withHead, OPTIONS, 'Acme'), undefined)
    expect(document.title).toBe('Not found · Acme')
    expect(managed()).toEqual(['robots=noindex, nofollow'])
    const bare = { component: 'XitekitError', props: { errors: {}, status: 500 } as Page['props'] }
    applyHeadPlan(document, headPlan(bare, OPTIONS, 'Acme'), undefined)
    expect(document.title).toBe('Something went wrong')
    // An error page is never indexed, even when it sends no head (XIT-265).
    expect(managed()).toEqual(['robots=noindex, nofollow'])
  })

  it('treats index on a host-local guest page as noindex', () => {
    const head = { title: 'Prices', robots: 'index' }
    applyHeadPlan(document, headPlan(page({ head, layout: { kind: 'guest' } }, undefined, 'Host/Prices'), OPTIONS, ''), undefined)
    expect(managed()).toEqual(['robots=noindex, nofollow'])
    const error = headPlan({ component: 'XitekitError', props: { errors: {}, status: 404, xk: { head, layout: { kind: 'guest' } } } as Page['props'] }, OPTIONS, '')
    applyHeadPlan(document, error, undefined)
    expect(managed()).toEqual(['robots=noindex, nofollow'])
  })

  it('still applies robots and the title when breadcrumbs are malformed', () => {
    const xk = { head: { appName: 'Acme' }, layout: { kind: 'app' }, page: { breadcrumbs: 'Orders' } }
    applyHeadPlan(document, headPlan(page(xk, undefined, 'Host/Orders'), OPTIONS, ''), undefined)
    expect(document.title).toBe('Acme')
    expect(managed()).toEqual(['robots=noindex, nofollow'])
  })

  it('never shows a dictionary key as the title', () => {
    const plan = headPlan(page({ head: {}, layout: { kind: 'app' } }, { $v: 1, kind: 'form', preset: 'auth.unknown', fields: [] }), OPTIONS, 'Acme')
    expect(documentTitle(plan.sources)).toBe('Acme')
  })
})

describe('the visit listener (D125 item 4)', () => {
  const appPage = page({ head: { title: 'Users', appName: 'Acme', description: 'All users.', themeColor: { light: '#ffffff', dark: '#111827' } }, layout: { kind: 'app' } })

  it('adopts the server tags, updates and removes only marked tags', () => {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta name="description" content="Server text." data-xk-head="" data-inertia="server-head-1"><meta name="description" content="Host tag."><meta property="og:title" content="Stale" data-xk-head="">',
    )
    const original = document.head.querySelector('meta[data-xk-head][name="description"]')
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', appPage)
    expect(document.title).toBe('Users · Acme')
    expect(managed()).toEqual([
      'description=All users.',
      'theme-color=#ffffff @(prefers-color-scheme: light)',
      'theme-color=#111827 @(prefers-color-scheme: dark)',
      'robots=noindex, nofollow',
    ])
    expect(document.head.querySelector('meta[data-xk-head][name="description"]')).toBe(original)
    expect(original?.hasAttribute('data-inertia')).toBe(false)
    expect(document.head.querySelector('meta[name="description"]:not([data-xk-head])')?.getAttribute('content')).toBe('Host tag.')
    expect(document.head.querySelector('meta[name="viewport"]')).not.toBeNull()
    stop()
  })

  it("keeps its title and tags through Inertia's first head update (XIT-268)", async () => {
    document.head.insertAdjacentHTML('beforeend', '<meta name="description" content="Server text." data-xk-head="" data-inertia="server-head-1">')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    // Inertia's head manager, as it mounts with no `<Head>` on the page: it removes every `data-inertia` element it does not render.
    const manager = createHeadManager(false, (title) => title, () => undefined)
    fire('navigate', appPage)
    manager.createProvider().update([])
    vi.advanceTimersByTime(5)
    vi.useRealTimers()
    expect(document.head.querySelector('[data-inertia]')).toBeNull()
    expect(document.querySelector('title[data-xk-default]')).not.toBeNull()
    expect(document.title).toBe('Users · Acme')
    expect(managed()).toContain('description=All users.')
    stop()
  })

  it('removes every managed tag and restores the default title on a page without head', () => {
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', appPage)
    fire('navigate', page({ layout: { kind: 'app' } }))
    expect(managed()).toEqual([])
    expect(document.title).toBe('Acme')
    stop()
  })

  it('restores an empty title without a data-xk-default, but only after a head set one', () => {
    document.head.innerHTML = '<title>Host title</title>'
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', page({ layout: { kind: 'app' } }))
    expect(document.title).toBe('Host title')
    fire('navigate', appPage)
    fire('success', page(undefined, undefined, 'Host/Plain'))
    expect(document.title).toBe('')
    stop()
  })

  it('swaps the theme-colour pair for the forced theme at once and back to the pair on auto', () => {
    localStorage.setItem('vueuse-color-scheme', 'dark')
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', appPage)
    expect(managed().filter((tag) => tag.startsWith('theme-color'))).toEqual(['theme-color=#111827'])
    localStorage.setItem('vueuse-color-scheme', 'light')
    window.dispatchEvent(new CustomEvent('vueuse-storage', { detail: { key: 'vueuse-color-scheme' } }))
    expect(managed().filter((tag) => tag.startsWith('theme-color'))).toEqual(['theme-color=#ffffff'])
    localStorage.setItem('vueuse-color-scheme', 'auto')
    window.dispatchEvent(new StorageEvent('storage', { key: 'vueuse-color-scheme' }))
    expect(managed().filter((tag) => tag.startsWith('theme-color'))).toHaveLength(2)
    stop()
    localStorage.setItem('vueuse-color-scheme', 'dark')
    window.dispatchEvent(new CustomEvent('vueuse-storage', { detail: { key: 'vueuse-color-scheme' } }))
    expect(managed().filter((tag) => tag.startsWith('theme-color'))).toHaveLength(2)
  })

  it('replaces an adopted theme-colour pair by the forced theme at boot', () => {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" data-xk-head=""><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111827" data-xk-head="">',
    )
    localStorage.setItem('vueuse-color-scheme', 'light')
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', appPage)
    expect(managed().filter((tag) => tag.startsWith('theme-color'))).toEqual(['theme-color=#ffffff'])
    const spy = vi.spyOn(document.head, 'querySelectorAll')
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(spy).not.toHaveBeenCalled()
    stop()
  })

  it('applies a page that ends with errors, and keeps one listener per document', () => {
    const first = fakeRouter()
    listenToHead(first.router, OPTIONS)
    const second = fakeRouter()
    const stop = listenToHead(second.router, OPTIONS)
    expect(first.count()).toBe(0)
    second.fire('error', appPage)
    expect(document.title).toBe('Users · Acme')
    stop()
    expect(second.count()).toBe(0)
  })

  it('never parses head text as HTML', () => {
    const { router, fire } = fakeRouter()
    const stop = listenToHead(router, OPTIONS)
    fire('navigate', page({ head: { title: '<img src=x onerror=alert(1)>', description: '"><script>x</script>' }, layout: { kind: 'guest' } }))
    expect(document.title).toBe('<img src=x onerror=alert(1)>')
    expect(document.head.querySelector('img, script')).toBeNull()
    expect(managed()).toEqual(['description="><script>x</script>'])
    stop()
  })

  it('is installed by createXitekit and applies the head after the first render', async () => {
    const shown = await mount(
      { render: () => h('p', 'page') },
      { xk: { head: { title: 'Orders', appName: 'Acme' }, layout: { kind: 'app' } } },
      createXitekit(),
    )
    await flush()
    expect(document.title).toBe('Orders · Acme')
    expect(managed()).toEqual(['robots=noindex, nofollow'])
    shown.unmount()
  })

  it('keeps the default title element on the error page', async () => {
    const shown = await mount(XitekitErrorPage, { status: 404, xk: { layout: { kind: 'guest' } } }, createXitekit({ errorComponent: 'Test' }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(document.title).toBe('Not found')
    expect(document.head.querySelector('title[data-xk-default]')).not.toBeNull()
    shown.unmount()
  })
})
