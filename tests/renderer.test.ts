// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import {
  XitekitErrorPage,
  XitekitPage,
  createXitekit,
  defineRegistry,
  type Form,
  type InertiaPageEnvelope,
  type SharedProps,
} from '../src/index.ts'
import { PHONE_QUERY } from '../src/screen.ts'
import { appShared, dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { hostField } from './helpers/host-field.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const app = appShared<SharedProps>()

let mounted: Mounted | undefined

async function render(props: Record<string, unknown>, xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, props, xitekit)
  return mounted
}

function expectClean(page: Mounted): void {
  expect(page.errors).toEqual([])
  expect(page.warnings).toEqual([])
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  // Toasts live in shared state: one test's toasts must not leak into the next.
  useToast().clear()
})

const pageFixtures = [...fixtureDir<Form>('auth/valid'), ...fixtureDir<Form>('form/valid')]

describe('XitekitPage with spec fixtures', () => {
  it.each(pageFixtures)('renders %s without errors or warnings', async (_path, schema) => {
    for (const xk of [guest, app]) {
      const page = await render({ schema, xk, errors: {} })
      expectClean(page)
      expect(page.root.querySelector('[data-xk="unknown-kind"]')).toBeNull()
      expect(document.querySelector(`[data-xk-form="${schema.id}"]`)).not.toBeNull()
      for (const field of schema.fields) {
        if (field.visible === false || ('inputType' in field && field.inputType === 'hidden')) {
          continue
        }
        // D76: the challenge shows `recovery_code` only after its toggle (tests/auth.test.ts).
        if (schema.preset === 'auth.twofactor' && field.name === 'recovery_code') {
          continue
        }
        // D242, D254: the re-authentication field shows inside the dialogs (tests/mcp.test.ts, tests/sessions.test.ts).
        if (schema.preset === 'profile.mcp' || schema.preset === 'profile.sessions') {
          continue
        }
        // D123: a wizard shows only the first step's fields (tests/nested-forms.test.ts).
        if (schema.steps !== undefined && !schema.steps[0].fields.includes(field.name)) {
          continue
        }
        expect(document.querySelector(`[data-xk-field="${field.name}"]`), field.name).not.toBeNull()
      }
      page.unmount()
      mounted = undefined
    }
  })

  it('renders the envelope fixture props without a schema as a visible error, not a crash', async () => {
    const envelope = fixture<InertiaPageEnvelope>('envelope/valid.json')
    const page = await render(envelope.props as Record<string, unknown>)
    expectClean(page)
    const alert = page.root.querySelector('[data-xk="unknown-kind"]')
    expect(alert?.textContent).toContain('this page has no schema')
  })

  it('shows a dev-friendly error for an unknown kind', async () => {
    const page = await render({ schema: { kind: 'chart', id: 'x' }, xk: guest })
    expectClean(page)
    const alert = page.root.querySelector('[data-xk="unknown-kind"]')
    expect(alert?.getAttribute('data-xk-kind')).toBe('chart')
    expect(alert?.textContent).toContain('no component registered for kind "chart"')
    expect(alert?.textContent).toContain('"form"')
  })

  it('renders the spec table kind; a table payload that breaks the contract shows an error, no rows', async () => {
    const page = await render({ schema: fixture('../fixtures/form/invalid/table-kind.json'), xk: guest })
    expect(page.root.querySelector('[data-xk="unknown-kind"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-state')).toBe('error')
    expect(page.root.querySelector('[data-xk="table-invalid"]')).not.toBeNull()
    expect(page.root.querySelector('table')).toBeNull()
  })

  it('shows an error, and nothing that could submit, for a form payload without fields', async () => {
    const page = await render({ schema: fixture('table/invalid/form-kind.json'), xk: guest })
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="form-invalid"]')).not.toBeNull()
    expect(page.root.querySelector('form, [data-xk="submit"], button[type="submit"]')).toBeNull()
  })

  it('renders kinds from an explicit registry', async () => {
    const Report = defineComponent({
      props: { schema: { type: Object, required: true } },
      setup: (props) => () => h('p', { 'data-test': 'report' }, String(props.schema.title)),
    })
    const page = await render(
      { schema: { kind: 'report', title: 'Monthly' }, xk: guest },
      createXitekit({ registry: defineRegistry({ kinds: { report: Report } }) }),
    )
    expectClean(page)
    expect(page.root.querySelector('[data-test="report"]')?.textContent).toBe('Monthly')
  })
})

describe('layouts', () => {
  it('uses the auth layout for auth presets, even with app shared props', async () => {
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: app })
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('auth')
  })

  it('uses the app layout with menu, breadcrumbs, topbar and user from shared props', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app })
    expectClean(page)
    const root = page.root
    expect(root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('app')
    const menu = root.querySelector('[data-xk="menu"]')?.textContent ?? ''
    expect(menu).toContain('Dashboard')
    expect(menu).toContain('Catalog')
    expect(root.querySelector('[data-xk="breadcrumbs"]')?.textContent).toContain('Items')
    const crumbs = root.querySelector('[data-xk="breadcrumbs"]')
    expect(crumbs?.tagName).toBe('NAV')
    expect(crumbs?.getAttribute('aria-label')).toBe(dictionary('en')['ui.a11y.breadcrumbs'])
    expect(crumbs?.parentElement?.closest('nav')).toBeNull()
    expect(root.querySelector('[data-xk-topbar="inbox"]')).not.toBeNull()
    expect(root.querySelector('[data-xk-topbar="palette"]')).not.toBeNull()
    expect(root.querySelector('[data-xk="brand"]')?.textContent).toContain('Example Admin')
    expect(root.querySelector('[data-xk="locale-switcher"]')).not.toBeNull()
    expect(root.querySelector('[data-xk="theme-toggle"]')).not.toBeNull()
    expect(root.textContent).toContain('Admin User')
  })

  it('names the page once: as the last crumb, with a heading only for assistive technology', async () => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    const page = await render({ schema, xk: app })
    const title = page.root.querySelector('[data-xk="page-nav"] h1')
    expect(title?.classList.contains('sr-only')).toBe(true)
    const crumbs = page.root.querySelectorAll('[data-xk="breadcrumbs"] li')
    expect(crumbs[crumbs.length - 1]?.textContent?.trim()).toBe(title?.textContent?.trim())
    expect(crumbs[crumbs.length - 1]?.querySelector('[aria-current="page"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="page-title"]')).toBeNull()
    expect(page.root.querySelectorAll('h1')).toHaveLength(1)
  })

  it('lets the page title replace a server crumb of the same name, linked or not', async () => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    const title = String((schema as { title?: unknown }).title ?? '')
    const linked = { ...schema, page: { ...(schema as { page?: object }).page, breadcrumbs: [{ title: 'Home', href: '/' }, { title, href: '/profile' }] } }
    const page = await render({ schema: linked, xk: app })
    const crumbs = [...page.root.querySelectorAll('[data-xk="breadcrumbs"] li')].map((li) => li.textContent?.trim()).filter(Boolean)
    expect(crumbs.filter((text) => text === title)).toHaveLength(1)
  })

  it('puts the user menu in the header\'s right corner, after the functional icons', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app })
    const user = page.root.querySelector('[data-xk="user-menu"]')!
    expect(user.closest('aside, [data-slot="sidebar"]')).toBeNull()
    const controls = page.root.querySelector('[data-xk="controls"]')!
    expect(controls.compareDocumentPosition(user) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(controls.parentElement).toBe(user.parentElement)
  })

  it('lists the host account links in the user menu, above Sign out', async () => {
    const xitekit = createXitekit({
      userMenu: [
        { label: 'auth.profile.title', href: '/profile', icon: 'i-lucide-user' },
        { label: 'Billing', href: '/billing', icon: '<svg>' },
      ],
    })
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app }, xitekit)
    const trigger = page.root.querySelector<HTMLButtonElement>('[data-xk="user-menu"]')!
    trigger.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }))
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(20)
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[role="menu"] a[href]')]
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([['Profile', '/profile'], ['Billing', '/billing']])
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent?.trim())
    expect(items.at(-1)).toBe('Sign out')
    // The '<svg>' icon is dropped; a valid one is drawn.
    expect(document.querySelector('[data-xk-user-link="/billing"] [data-slot="itemLeadingIcon"]')).toBeNull()
    expect(document.querySelector('[data-xk-user-link="/profile"] [data-slot="itemLeadingIcon"]')).not.toBeNull()
  })

  it('refuses user menu links that are not same-origin paths', () => {
    for (const href of ['https://evil.example/profile', '//evil.example', 'javascript:alert(1)', '/a\\b']) {
      expect(() => createXitekit({ userMenu: [{ label: 'Profile', href }] }), href).toThrow(/userMenu\[0\]/)
    }
    expect(() => createXitekit({ userMenu: [{ label: ' ', href: '/profile' }] })).toThrow(/userMenu/)
    expect(() => createXitekit({ userMenu: [null as never] })).toThrow(/userMenu\[0\]/)
    expect(() => createXitekit({ userMenu: [{ label: 'Profile', href: 5 as never }] })).toThrow(/userMenu\[0\]/)
    expect(() => createXitekit({ userMenu: '/profile' as never })).toThrow(/userMenu must be a list/)
  })

  it('puts Back after the page commands, on the side opposite the trail', async () => {
    const table = fixture<Record<string, unknown>>('table/valid/full.json')
    const schema = { ...table, back: { href: '/admin' }, breadcrumbs: [{ title: 'Admin', href: '/admin' }, { title: 'Items' }] }
    const data = { rows: [], meta: { page: 1, perPage: 25, total: 0, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] } }
    const page = await render({ schema, xk: app, data, errors: {} })
    await flush(10)
    const end = page.root.querySelector('[data-xk="page-nav-end"]')!
    const actions = end.querySelector('[data-xk="page-actions"]')!
    const back = end.querySelector('[data-xk="back"]')!
    expect(actions.textContent).toContain('Create')
    expect(actions.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(page.root.querySelector('[data-xk="breadcrumbs"]')?.contains(back)).toBe(false)
  })

  it('on a phone folds more than two page commands into one menu and shows Back as the arrow alone', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PHONE_QUERY, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
    const table = fixture<Record<string, unknown> & { buttons: { global: object[] } }>('table/valid/full.json')
    const links = ['import', 'export'].map((key) => ({ href: `/admin/items/${key}`, key, kind: 'link', scope: 'global', target: '_self', title: key }))
    const buttons = { ...table.buttons, global: [...table.buttons.global, ...links] }
    const schema = { ...table, buttons, back: { href: '/admin' }, breadcrumbs: [{ title: 'Admin', href: '/admin' }, { title: 'Items' }] }
    const data = { rows: [], meta: { page: 1, perPage: 25, total: 0, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] } }
    const page = await render({ schema, xk: app, data, errors: {} })
    await flush(10)
    const actions = page.root.querySelector('[data-xk="page-actions"]')!
    expect(actions.querySelector('[data-xk="commands-menu"]')).not.toBeNull()
    expect(actions.querySelectorAll('[data-xk-command]')).toHaveLength(0)
    const back = page.root.querySelector('[data-xk="back"]')!
    expect(back.textContent?.trim()).toBe('')
    expect(back.getAttribute('aria-label')).toBe('Back')
    vi.unstubAllGlobals()
  })

  it('shows Back alone on the right of a page without commands, and no end block without either', async () => {
    const form = fixture<Form>('form/valid/without-model.json')
    let page = await render({ schema: { ...form, page: { ...(form as { page?: object }).page, back: { href: '/home' } } }, xk: guest })
    const end = page.root.querySelector('[data-xk="page-nav-end"]')!
    expect(end.querySelector('[data-xk="back"]')).not.toBeNull()
    expect(end.querySelector('[data-xk="page-actions"]')).toBeNull()
    page.unmount()
    page = await render({ schema: form, xk: guest })
    expect(page.root.querySelector('[data-xk="page-nav-end"]')).toBeNull()
  })

  it('keeps a single-column page form at a reading width, with a normal submit button', async () => {
    const schema = fixture<Form>('auth/valid/profile-edit.json')
    let page = await render({ schema, xk: app })
    const card = () => page.root.querySelector('[data-xk-mode="page"]')!
    expect(card().className).toContain('max-w-2xl')
    expect(page.root.querySelector('[data-xk="submit"]')?.className).not.toContain('w-full')
    page.unmount()
    const wide = { ...schema, fields: schema.fields.map((field) => ({ ...field, size: 6 })) }
    page = await render({ schema: wide, xk: app })
    expect(card().className).not.toContain('max-w-2xl')
    page.unmount()
    const long = { ...schema, fields: Array.from({ length: 9 }, (_, index) => ({ type: 'text', name: `f${index}`, label: `F${index}` })) }
    page = await render({ schema: long, xk: app })
    expect(card().className).not.toContain('max-w-2xl')
    page.unmount()
    // Auth forms keep their full-width button.
    page = await render({ schema: fixture('auth/valid/login.json'), xk: guest })
    expect(page.root.querySelector('[data-xk="submit"]')?.className).toContain('w-full')
  })

  it('puts the search on the left of the header, apart from the functional icons', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app })
    const search = page.root.querySelector('[data-xk="palette-button"]')!
    expect(search.closest('[data-slot="left"]')).not.toBeNull()
    expect(page.root.querySelector('[data-slot="right"] [data-xk="palette-button"]')).toBeNull()
    // Named by its label at every width (screen-reader-only on phones), never by a separate aria-label (WCAG 2.5.3).
    expect(search.getAttribute('aria-label')).toBeNull()
    expect(search.querySelector('[data-slot="label"]')?.textContent?.trim()).toBe('Search and commands')
    expect(search.querySelector('[data-slot="label"]')?.className).toContain('max-lg:sr-only')
  })

  it('keeps the phone header compact: menu toggle and bell, the other controls in the drawer', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app })
    expectClean(page)
    const root = page.root
    expect(root.querySelector('[data-xk="menu-toggle"]')?.closest('.lg\\:hidden')).not.toBeNull()
    const header = root.querySelector('[data-xk="controls"]')!
    for (const selector of ['[data-xk-topbar="inbox"]', '[data-xk="locale-switcher"]']) {
      expect(header.querySelector(selector)?.closest('.hidden.lg\\:flex'), selector).not.toBeNull()
    }
    // The theme switch sits at the foot of the sidebar on desktop, in the drawer on phones.
    expect(header.querySelector('[data-xk="theme-toggle"]')).toBeNull()
    const foot = root.querySelector('[data-xk="sidebar-footer"]')!
    expect(foot.classList.contains('lg:flex')).toBe(true)
    expect(foot.querySelector('[data-xk="theme-toggle"]')).not.toBeNull()
    expect(document.querySelector('[data-xk="controls-drawer"]')).toBeNull()
    root.querySelector<HTMLButtonElement>('[data-xk="menu-toggle"]')!.click()
    await flush(20)
    const drawer = document.querySelector('[role="dialog"] [data-xk="controls-drawer"]')!
    expect(drawer.classList.contains('lg:hidden')).toBe(true)
    expect(root.querySelector('[data-xk="menu-toggle"]')?.getAttribute('aria-description')).toBe('Has new items')
    expect(drawer.querySelector('[data-xk-topbar="inbox"]')).not.toBeNull()
    expect(drawer.querySelector('[data-xk="theme-toggle"]')).not.toBeNull()
    expect(drawer.querySelector('[data-xk="notifications-bell"]')).toBeNull()
    ;(drawer.querySelector('[data-xk-topbar="palette"]') as HTMLElement).click()
    await flush(20)
    expect(document.querySelector('[data-xk="controls-drawer"]')).toBeNull()
  })

  it('uses the guest layout without a layout in shared props, and the form page chrome', async () => {
    const page = await render({ schema: fixture('form/valid/without-model.json'), xk: guest })
    expectClean(page)
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('guest')
    expect(page.root.querySelector('[data-xk="breadcrumbs"]')?.textContent).toContain('Home')
    expect(page.root.querySelector('[data-xk="back"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="locale-switcher"]')).toBeNull()
  })

  it('routes topbar events to onClientEvent', async () => {
    const onClientEvent = vi.fn()
    const page = await render(
      { schema: fixture('form/valid/without-model.json'), xk: app },
      createXitekit({ onClientEvent }),
    )
    ;(page.root.querySelector('[data-xk-topbar="palette"]') as HTMLButtonElement).click()
    expect(onClientEvent).toHaveBeenCalledWith('palette.open')
  })

  it('shows shared notify toasts', async () => {
    const page = await render({ schema: fixture('auth/valid/twofactor.json'), xk: app })
    await flush()
    expect(page.bodyText()).toContain('Saved.')
  })

  it('does not replay a toast when the page is remounted with the same xk.notify (back/forward)', async () => {
    const xk: SharedProps = { ...guest, notify: [{ id: 'replay-1', type: 'success', message: 'Replayed once.' }] }
    const first = await render({ schema: fixture('auth/valid/twofactor.json'), xk })
    expect(first.bodyText()).toContain('Replayed once.')
    first.unmount()
    // Nuxt UI keeps toasts in global state; drop them so only new ones show.
    const clearer = await mount({
      setup: () => {
        useToast().clear()
        return () => null
      },
    })
    clearer.unmount()
    const second = await render({ schema: fixture('auth/valid/twofactor.json'), xk })
    expect(second.bodyText()).not.toContain('Replayed once.')
    second.unmount()
    mounted = undefined
    const fresh = await render({
      schema: fixture('auth/valid/twofactor.json'),
      xk: { ...xk, notify: [{ id: 'replay-2', type: 'info', message: 'A new one.' }] },
    })
    expect(fresh.bodyText()).toContain('A new one.')
  })

  it('renders error pages in the error layout', async () => {
    // The mount helper names every page `Test`; the head listener titles the error page by its component name (D125).
    mounted = await mount(XitekitErrorPage, { status: 404, xk: guest }, createXitekit({ errorComponent: 'Test' }))
    expectClean(mounted)
    expect(mounted.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('error')
    expect(mounted.root.textContent).toContain('404')
    expect(mounted.root.textContent).toContain('Page not found')
    // One <main> landmark, the "Back to home" link to /, and a document title.
    expect(mounted.root.querySelectorAll('main').length).toBe(1)
    const home = mounted.root.querySelector('[data-xk="error-page"] a[href="/"]')
    expect(home?.textContent).toContain('Back to home')
    await flush()
    expect(document.title).toContain(dictionary('en')['ui.state.not_found'])
  })

  it('has one <h1> and one navigation landmark in the app layout', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: app })
    expectClean(page)
    expect(page.root.querySelectorAll('h1').length).toBe(1)
    // The layout heading names the page, so the form card does not repeat it.
    expect(page.root.querySelector('h1')?.textContent).toContain(dictionary('en')['auth.profile.password'])
    expect(page.root.querySelector('[data-xk-mode] h2')).toBeNull()
    const navs = [...page.root.querySelectorAll('nav')].filter((nav) => nav.querySelector('[data-xk="menu"]') || nav.matches('[data-xk="menu"]'))
    expect(navs.length).toBe(1)
    expect(navs[0]?.getAttribute('aria-label')).toBe(dictionary('en')['ui.a11y.main_navigation'])
  })

  it('pins a page form\'s actions with Cancel to the back link, else the nearest linked crumb', async () => {
    const crumbs = { breadcrumbs: [{ title: 'Catalog', href: '/catalog' }, { title: 'Items', href: '/items' }, { title: 'New item' }] }
    const schema = { ...fixture<Form>('form/valid/create.json'), mode: 'page' }
    let page = await render({ schema, xk: { ...app, page: crumbs } })
    const bar = page.root.querySelector('[data-xk="form-actions"]')!
    expect(bar.className).toContain('sticky')
    expect(bar.querySelector('[data-xk="form-cancel"]')?.getAttribute('href')).toBe('/items')
    page.unmount()
    page = await render({ schema, xk: { ...app, page: { ...crumbs, back: { href: '/back' } } } })
    expect(page.root.querySelector('[data-xk="form-cancel"]')?.getAttribute('href')).toBe('/back')
    page.unmount()
    // Auth presets keep a plain submit row.
    page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: { ...app, page: crumbs } })
    expect(page.root.querySelector('[data-xk="form-actions"]')?.className).not.toContain('sticky')
    expect(page.root.querySelector('[data-xk="form-cancel"]')).toBeNull()
  })

  it('makes the inputs readonly when the form cannot be saved', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    const page = await render({ schema: { ...schema, can: { save: false } }, xk: guest })
    expect(page.root.querySelector('[data-xk="submit"]')).toBeNull()
    expect(page.root.querySelector('input[name="email"]')?.hasAttribute('readonly')).toBe(true)
    expect((page.root.querySelector('[data-xk-field="remember"] button') as HTMLButtonElement | null)?.disabled).toBe(true)
  })

  it('does not save a form that cannot be saved, even on an implicit submit', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: { ...fixture<Form>('auth/valid/login.json'), can: { save: false } }, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit).not.toHaveBeenCalled()
  })
})

describe('i18n', () => {
  it('takes titles and labels from the dictionary of the shared locale', async () => {
    const uk = dictionary('uk')
    const page = await render({ schema: fixture('auth/valid/twofactor.json'), xk: { i18n: {}, locale: 'uk' } })
    expect(page.root.querySelector('h1')?.textContent).toBe(uk['auth.twofactor.title'])
    expect(page.root.querySelector('[data-xk="submit"]')?.textContent).toContain(uk['auth.twofactor.submit'])
  })

  it('prefers the server dictionary over the built-in one', async () => {
    const page = await render({
      schema: fixture('auth/valid/twofactor.json'),
      xk: { i18n: { 'auth.twofactor.title': 'Server title' }, locale: 'uk' },
    })
    expect(page.root.querySelector('h1')?.textContent).toBe('Server title')
  })

  it('labels auth fields without a label from auth.field.* and ui.password.*', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: guest })
    const en = dictionary('en')
    const labels = [...page.root.querySelectorAll('label')].map((label) => label.textContent?.trim())
    expect(labels).toEqual([en['ui.password.current'], en['ui.password.new'], en['ui.password.confirm']])
    const confirmation = page.root.querySelector('input[name="password_confirmation"]')
    expect(confirmation?.getAttribute('type')).toBe('password')
    expect(confirmation?.getAttribute('autocomplete')).toBe('new-password')
  })
})

describe('auth forms', () => {
  it('renders login inputs with their autocomplete tokens and the remember checkbox', async () => {
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: guest })
    const email = page.root.querySelector('input[name="email"]')
    const password = page.root.querySelector('input[name="password"]')
    expect(email?.getAttribute('type')).toBe('email')
    expect(email?.getAttribute('autocomplete')).toBe('username')
    expect(password?.getAttribute('type')).toBe('password')
    expect(password?.getAttribute('autocomplete')).toBe('current-password')
    expect(page.root.querySelector('[data-xk-field="remember"]')?.textContent).toContain('Remember me')
    expect(page.root.querySelector('[data-xk="submit"]')?.textContent).toContain('Sign in')
  })

  it('shows Inertia errors next to their fields', async () => {
    const page = await render({
      schema: fixture('auth/valid/login.json'),
      xk: guest,
      errors: { email: 'These credentials do not match our records.' },
    })
    expect(page.root.querySelector('[data-xk-field="email"]')?.textContent).toContain('These credentials do not match')
  })

  it('submits {values} and shows a 422 validation-error body on the fields', async () => {
    const body = fixture('validation-error/valid/form.json')
    const visit = vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      options?.onHttpException?.({ status: 422, data: JSON.stringify(body), headers: {} })
    })
    const schema = fixture<Form>('form/valid/with-model.json')
    const page = await render({ schema: { ...schema, mode: 'page' }, xk: guest })
    ;(page.root.querySelector('form') as HTMLFormElement).requestSubmit()
    await flush()
    expect(visit).toHaveBeenCalledTimes(1)
    const [url, options] = visit.mock.calls[0]!
    expect(url).toBe('/_xk/form/admin.items.edit-form/12')
    expect(options?.method).toBe('put')
    expect(options?.data).toMatchObject({ values: { name: 'Alpha Widget' }, updatedAt: '2026-11-02T08:11:00Z' })
    expect(page.root.querySelector('[data-xk-field="name"]')?.textContent).toContain('Name is required.')
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('The given data was invalid.')
  })

  it('posts auth values with the confirmation value and follows an auth redirect', async () => {
    const response = fixture('auth/defs/response/valid/redirect.json')
    const calls: [string, unknown][] = []
    vi.spyOn(router, 'visit').mockImplementation((url, options) => {
      calls.push([String(url), options?.data])
      if (url === '/_xk/profile/password') {
        options?.onHttpException?.({ status: 200, data: JSON.stringify(response), headers: {} })
      }
    })
    const page = await render({ schema: fixture('auth/valid/profile-password.json'), xk: guest })
    ;(page.root.querySelector('form') as HTMLFormElement).requestSubmit()
    await flush()
    expect(calls[0]).toEqual([
      '/_xk/profile/password',
      { values: { current_password: '', password: '', password_confirmation: '' } },
    ])
    expect(calls[1]?.[0]).toBe('/admin')
    expect(page.bodyText()).toContain('Welcome back.')
  })
})

describe('hostile server links', () => {
  it('renders the js-href menu fixture and unsafe chrome links without javascript: hrefs', async () => {
    const xk: SharedProps = {
      ...app,
      menu: [...fixture<NonNullable<SharedProps['menu']>>('menu/invalid/js-href.json'), ...(app.menu ?? [])],
      layout: {
        ...app.layout!,
        brand: { title: 'Example Admin', href: 'javascript:alert(1)', logo: 'javascript:alert(2)' },
        topbar: [{ id: 'evil', icon: 'i-lucide-bug', action: { url: 'javascript:alert(3)' } }],
      },
      page: { breadcrumbs: [{ title: 'Evil crumb', href: '//evil.example' }], back: { href: 'javascript:alert(4)' } },
      user: { ...app.user!, avatar: 'javascript:alert(5)' },
    }
    const page = await render({ schema: fixture('form/valid/create.json'), xk })
    expectClean(page)
    const urls = [...document.querySelectorAll('[href], [src]')].map((element) => element.getAttribute('href') ?? element.getAttribute('src') ?? '')
    expect(urls.filter((url) => /^\s*(javascript|data|vbscript):|^\/\/|^\/\\/i.test(url))).toEqual([])
    expect(page.root.querySelector('[data-xk="menu"]')?.textContent).toContain('A')
    expect(page.root.querySelector('[data-xk="menu"]')?.textContent).toContain('Dashboard')
    expect(page.root.querySelector('[data-xk="breadcrumbs"]')?.textContent).toContain('Evil crumb')
    expect(page.root.querySelector('[data-xk="back"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="brand"]')?.tagName).toBe('DIV')
    expect(page.root.querySelector('[data-xk="brand"] img')).toBeNull()
    expect((page.root.querySelector('[data-xk-topbar="evil"]') as HTMLButtonElement).disabled).toBe(true)
    expect(document.querySelectorAll('a a').length).toBe(0)
  })

  it('checks the guest layout brand link the same way', async () => {
    const xk: SharedProps = {
      ...guest,
      layout: { kind: 'guest', brand: { title: 'Example', href: 'javascript:alert(1)', logo: 'javascript:alert(2)' } },
    }
    const page = await render({ schema: fixture('form/valid/without-model.json'), xk })
    expectClean(page)
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('guest')
    const urls = [...document.querySelectorAll('[href], [src]')].map((element) => element.getAttribute('href') ?? element.getAttribute('src') ?? '')
    expect(urls.filter((url) => /^\s*(javascript|data|vbscript):|^\/\/|^\/\\/i.test(url))).toEqual([])
    expect(page.root.querySelector('[data-xk="brand"]')?.tagName).toBe('DIV')
    expect(page.root.querySelector('[data-xk="brand"]')?.closest('a')).toBeNull()
    expect(document.querySelectorAll('a a').length).toBe(0)
  })

  it.each<[string, SharedProps['layout'], string]>([
    ['guest', { kind: 'guest', brand: { title: 'Example', href: '/home' } }, '/home'],
    ['guest', { kind: 'guest', brand: { title: 'Example' } }, '/'],
    ['app', { ...app.layout!, brand: { title: 'Example', href: '/home' } }, '/home'],
  ])('renders one brand link without nesting in the %s layout', async (kind, layout, href) => {
    const page = await render({ schema: fixture('form/valid/without-model.json'), xk: { ...(kind === 'app' ? app : guest), layout } })
    expectClean(page)
    const brand = page.root.querySelector('[data-xk="brand"]')
    expect(brand?.tagName).toBe('A')
    expect(brand?.getAttribute('href')).toBe(href)
    expect(document.querySelectorAll('a a').length).toBe(0)
  })
})

describe('hostile field attrs', () => {
  const hostileAttrs = {
    onfocus: 'alert(1)',
    onFocus: 'alert(2)',
    style: 'display:none',
    type: 'text',
    name: 'other',
    id: 'other',
    value: 'injected',
    form: 'other-form',
    formaction: 'https://evil.example/collect',
    autocomplete: 'off',
    src: 'https://evil.example/x.png',
    innerHTML: '<img src=x>',
    inputmode: 'email',
    'data-test': 'kept',
  }

  function hostileLogin(): Form {
    const schema = fixture<Form>('auth/valid/login.json')
    return {
      ...schema,
      fields: schema.fields.map((field) => (field.name === 'email' ? { ...field, attrs: hostileAttrs } : field)) as Form['fields'],
    }
  }

  it('drops handlers, style and attributes that override the input bindings', async () => {
    const page = await render({ schema: hostileLogin(), xk: guest })
    expectClean(page)
    const email = page.root.querySelector('[data-xk-field="email"] input') as HTMLInputElement
    expect(email.getAttribute('onfocus')).toBeNull()
    expect(email.getAttribute('style')).toBeNull()
    expect(email.getAttribute('form')).toBeNull()
    expect(email.getAttribute('formaction')).toBeNull()
    expect(email.getAttribute('src')).toBeNull()
    expect(email.getAttribute('type')).toBe('email')
    expect(email.getAttribute('name')).toBe('email')
    expect(email.getAttribute('autocomplete')).toBe('username')
    expect(email.id).toBe('xk-auth.login-email')
    expect(email.value).toBe('')
    expect(email.childNodes.length).toBe(0)
    expect(email.getAttribute('inputmode')).toBe('email')
    expect(email.getAttribute('data-test')).toBe('kept')
  })

  it('filters textarea attrs the same way', async () => {
    const schema = fixture<Form>('form/valid/without-model.json')
    const withAttrs = {
      ...schema,
      fields: schema.fields.map((field) => (field.name === 'message' ? { ...field, attrs: hostileAttrs } : field)) as Form['fields'],
    }
    const page = await render({ schema: withAttrs, xk: guest })
    const message = page.root.querySelector('[data-xk-field="message"] textarea') as HTMLTextAreaElement
    expect(message.getAttribute('onfocus')).toBeNull()
    expect(message.getAttribute('formaction')).toBeNull()
    expect(message.getAttribute('name')).toBe('message')
    expect(message.value).toBe('')
    expect(message.getAttribute('data-test')).toBe('kept')
  })

  // Names that UInput/UTextarea declare as props: bound, they would become
  // props, not attributes (review v4 Should 1).
  const componentPropAttrs = {
    as: 'input',
    'model-modifiers': 'x',
    modelModifiers: 'x',
    'default-value': 'preset-value',
    'autofocus-delay': 5,
    color: 'error',
    size: 'xl',
    icon: 'i-lucide-x',
    loading: true,
    'data-test': 'kept',
  }

  it.each([['as'], ['model-modifiers'], ['default-value'], ['autofocus-delay']])(
    'drops the component prop name %j and keeps the named <input>',
    async (name) => {
      const schema = fixture<Form>('auth/valid/login.json')
      const withAttr = {
        ...schema,
        fields: schema.fields.map((field) => (field.name === 'email' ? { ...field, attrs: { [name]: name === 'autofocus-delay' ? 5 : 'button', 'data-test': 'kept' } } : field)) as Form['fields'],
      }
      const page = await render({ schema: withAttr, xk: guest })
      expectClean(page)
      const email = page.root.querySelector('[data-xk-field="email"] input[name="email"]') as HTMLInputElement | null
      expect(email).not.toBeNull()
      expect(email?.getAttribute(name)).toBeNull()
      expect(email?.getAttribute('data-test')).toBe('kept')
      expect(email?.value).toBe('')
      expect(page.root.querySelector('[data-xk-field="email"] button')).toBeNull()
    },
  )

  it('binds no attrs on a masked field, so its unmasked value cannot reach the DOM', async () => {
    const raw = '+995 555 12 34 56'
    const schema: Form = {
      $v: 1,
      kind: 'form',
      id: 'admin.contacts.edit',
      mode: 'page',
      endpoint: '/_xk/form/admin.contacts.edit',
      fields: [
        {
          type: 'text',
          name: 'phone',
          inputType: 'tel',
          masked: true,
          readonly: true,
          mask: { kind: 'phone', keep: 2 },
          attrs: { title: raw, 'data-raw': raw, 'aria-description': raw },
        },
        { type: 'textarea', name: 'note', masked: true, readonly: true, mask: { kind: 'phone', keep: 2 }, attrs: { title: raw } },
      ],
      values: { phone: '•••• •• 56', note: '•••• •• 56' },
    } as Form
    const page = await render({ schema, xk: guest })
    expectClean(page)
    expect((page.root.querySelector('input[name="phone"]') as HTMLInputElement).value).toBe('•••• •• 56')
    expect(document.body.innerHTML).not.toContain(raw)
  })

  it('sends a password with surrounding spaces unchanged, whatever the attrs say', async () => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    const withAttrs = {
      ...schema,
      fields: schema.fields.map((field) => ({ ...field, attrs: componentPropAttrs })) as Form['fields'],
    }
    const sent: unknown[] = []
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      sent.push(JSON.parse(JSON.stringify(options?.data)))
    })
    const page = await render({ schema: withAttrs, xk: guest })
    expectClean(page)
    for (const [name, value] of [
      ['current_password', '  old secret  '],
      ['password', ' new secret '],
      ['password_confirmation', ' new secret '],
    ] as const) {
      const input = page.root.querySelector(`input[name="${name}"]`) as HTMLInputElement | null
      expect(input, name).not.toBeNull()
      expect(input?.getAttribute('data-test') ?? 'kept').toBe('kept')
      input!.value = value
      input!.dispatchEvent(new Event('input'))
      input!.dispatchEvent(new Event('change'))
    }
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(sent).toEqual([
      { values: { current_password: '  old secret  ', password: ' new secret ', password_confirmation: ' new secret ' } },
    ])
    expect(page.root.querySelectorAll('form form, form [data-xk-field] button[type="submit"]').length).toBe(0)
  })
})

describe('save redirects', () => {
  async function submitWithRedirect(redirect: string): Promise<{ page: Mounted; visits: string[] }> {
    const visits: string[] = []
    vi.spyOn(router, 'visit').mockImplementation((url, options) => {
      visits.push(String(url))
      if (url === '/_xk/auth/login') {
        options?.onHttpException?.({ status: 200, data: JSON.stringify({ redirect, message: 'Welcome back.' }), headers: {} })
      }
    })
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: guest })
    // Dispatched directly: the empty required inputs would block requestSubmit().
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    return { page, visits }
  }

  it.each([
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    ' javascript:alert(1)',
    '\tjavascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://other.example/x',
    '/\t/evil.example',
  ])('does not follow %j and shows an error alert', async (redirect) => {
    const { page, visits } = await submitWithRedirect(redirect)
    expect(visits).toEqual(['/_xk/auth/login'])
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.error'])
  })

  // 0.3.0-alpha.0: an auth redirect is a localHref, so an absolute URL is
  // refused even when it points at this origin.
  it('does not follow a same-origin absolute redirect', async () => {
    const { page, visits } = await submitWithRedirect(`${window.location.origin}/admin?tab=1`)
    expect(visits).toEqual(['/_xk/auth/login'])
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.error'])
  })

  it('follows an app path', async () => {
    const { visits } = await submitWithRedirect('/admin?tab=1')
    expect(visits).toEqual(['/_xk/auth/login', '/admin?tab=1'])
  })
})

describe('redirectAfterSave', () => {
  async function saveWith(redirectAfterSave: string, answer: unknown): Promise<{ page: Mounted; visits: string[] }> {
    const visits: string[] = []
    vi.spyOn(router, 'visit').mockImplementation((url, options) => {
      visits.push(String(url))
      if (visits.length === 1) {
        options?.onHttpException?.({ status: 200, data: JSON.stringify(answer), headers: {} })
      }
    })
    const schema = fixture<Form>('form/valid/without-model.json')
    const page = await render({ schema: { ...schema, page: { ...schema.page, redirectAfterSave } }, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    return { page, visits }
  }

  it('follows page.redirectAfterSave when the save answer has no redirect', async () => {
    const { visits } = await saveWith('/admin/items', fixture('form/defs/saveResponse/valid/updated.json'))
    expect(visits).toEqual(['/_xk/form/public.contact', '/admin/items'])
  })

  it('binds the saved message to the redirect visit, so it survives a page of another actor (docs/security.md §7)', async () => {
    const options: unknown[] = []
    vi.spyOn(router, 'visit').mockImplementation((_url, visit) => {
      options.push(visit)
      if (options.length === 1) {
        visit?.onHttpException?.({ status: 200, data: JSON.stringify(fixture('form/defs/saveResponse/valid/updated.json')), headers: {} } as never)
      }
    })
    const schema = fixture<Form>('form/valid/without-model.json')
    const page = await render({ schema: { ...schema, page: { ...schema.page, redirectAfterSave: '/admin/items' } }, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(options).toHaveLength(2)
    expect((options[1] as { onBeforeUpdate?: unknown }).onBeforeUpdate).toBeTypeOf('function')
  })

  it('prefers the redirect of the save answer', async () => {
    const answer = fixture<{ redirect: string }>('form/defs/saveResponse/valid/redirect.json')
    const { visits } = await saveWith('/admin/items', answer)
    expect(visits).toEqual(['/_xk/form/public.contact', answer.redirect])
  })

  function expectSavedNotFollowed(page: Mounted, message: string): void {
    const alert = page.root.querySelector('[data-xk="form-alert"]')
    expect(alert?.getAttribute('data-xk-level')).toBe('warning')
    expect(alert?.textContent).toContain(dictionary('en')['ui.state.saved'])
    expect(alert?.textContent).not.toContain(dictionary('en')['ui.state.error'])
    expect(useToast().toasts.value.map((entry) => [entry.title, entry.color])).toEqual([[message, 'success']])
  }

  it.each(['javascript:alert(1)', '//evil.example/x', '/a/%2e%2e/admin', 'https://other.example/x'])(
    'shows a successful save as saved, with a warning and without navigating, when page.redirectAfterSave %j is refused',
    async (redirectAfterSave) => {
      const { page, visits } = await saveWith(redirectAfterSave, fixture('form/defs/saveResponse/valid/updated.json'))
      expect(visits).toEqual(['/_xk/form/public.contact'])
      expectSavedNotFollowed(page, 'Saved.')
    },
  )

  // A saveResponse whose redirect is a spec localHref the renderer still
  // refuses (a double-encoded separator, an encoded control character).
  it.each(['/a/%252e%252e/admin', '/a/%252Fb', '/a%0a'])(
    'shows a successful save as saved when the redirect %j of the save answer is refused',
    async (redirect) => {
      const answer = { ...fixture<Record<string, unknown>>('form/defs/saveResponse/valid/redirect.json'), redirect }
      const { page, visits } = await saveWith('/admin/items', answer)
      expect(visits).toEqual(['/_xk/form/public.contact'])
      expectSavedNotFollowed(page, dictionary('en')['ui.state.saved']!)
    },
  )

  it('shows an empty 204 with a refused page.redirectAfterSave as saved', async () => {
    const visits: string[] = []
    vi.spyOn(router, 'visit').mockImplementation((url, options) => {
      visits.push(String(url))
      options?.onHttpException?.({ status: 204, data: '', headers: {} })
    })
    const schema = fixture<Form>('form/valid/without-model.json')
    const page = await render({ schema: { ...schema, page: { ...schema.page, redirectAfterSave: '//evil.example' } }, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visits).toEqual(['/_xk/form/public.contact'])
    expectSavedNotFollowed(page, dictionary('en')['ui.state.saved']!)
  })

  // Since 0.3.0-alpha.0 the redirect of a saveResponse is a localHref: an
  // absolute or mailto redirect makes the body something other than a save
  // answer, like a javascript: one.
  it.each(['https://other.example/x', 'mailto:someone@example.com', '/%2f%2fevil.example'])(
    'shows an error for a save answer with the redirect %j (not a save answer)',
    async (redirect) => {
      const answer = { ...fixture<Record<string, unknown>>('form/defs/saveResponse/valid/redirect.json'), redirect }
      const { page, visits } = await saveWith('/admin/items', answer)
      expect(visits).toEqual(['/_xk/form/public.contact'])
      expect(page.root.querySelector('[data-xk="form-alert"]')?.getAttribute('data-xk-level')).toBe('error')
      expect(useToast().toasts.value).toEqual([])
    },
  )

  it('still shows an error for the js-redirect saveResponse fixture (not a save answer)', async () => {
    const { page, visits } = await saveWith('/admin/items', fixture('form/defs/saveResponse/invalid/js-redirect.json'))
    expect(visits).toEqual(['/_xk/form/public.contact'])
    const alert = page.root.querySelector('[data-xk="form-alert"]')
    expect(alert?.getAttribute('data-xk-level')).toBe('error')
    expect(useToast().toasts.value).toEqual([])
  })
})

describe('JSON fallback answers', () => {
  type Answer = { status: number; data: string }

  async function submitAnswering(schema: Form, answers: Answer[], xk: SharedProps = guest) {
    const calls: { url: string; data: unknown }[] = []
    vi.spyOn(router, 'visit').mockImplementation((url, options) => {
      calls.push({ url: String(url), data: options?.data })
      const answer = answers.shift()
      if (answer) {
        options?.onHttpException?.({ ...answer, headers: {} })
      }
    })
    const page = await render({ schema, xk })
    const send = async () => {
      page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await flush()
    }
    return { page, calls, send }
  }

  function typeInto(page: Mounted, name: string, value: string): void {
    const input = page.root.querySelector(`[data-xk-field="${name}"] input`) as HTMLInputElement
    input.value = value
    input.dispatchEvent(new Event('input'))
  }

  it('drops the errors of an earlier attempt once a save succeeds', async () => {
    const schema = { ...fixture<Form>('form/valid/with-model.json'), mode: 'page' } as Form
    const { page, send } = await submitAnswering(schema, [
      { status: 422, data: JSON.stringify({ errors: { name: ['Name is taken.'], token: ['Expired.'] } }) },
      { status: 200, data: JSON.stringify({ status: 'updated' }) },
    ])
    await send()
    expect(page.root.querySelector('[data-xk-field="name"]')?.textContent).toContain('Name is taken.')
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('Expired.')
    await send()
    expect(page.root.querySelector('[data-xk-field="name"]')?.textContent).not.toContain('Name is taken.')
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it.each([
    ['an HTML page', '<html><body>Sign in</body></html>'],
    ['an empty object', '{}'],
  ])('shows an error for a 200 with %s, clears the passwords and does not redirect', async (_name, data) => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    const toast = useToast()
    const { page, calls, send } = await submitAnswering(
      { ...schema, page: { ...schema.page, redirectAfterSave: '/admin' } },
      [{ status: 200, data }],
    )
    typeInto(page, 'current_password', 'old-secret')
    await send()
    expect(calls.map((call) => call.url)).toEqual([schema.endpoint])
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.error'])
    expect(toast.toasts.value.map((entry) => entry.title)).not.toContain(dictionary('en')['ui.state.saved'])
    expect((page.root.querySelector('[data-xk-field="current_password"] input') as HTMLInputElement).value).toBe('')
  })

  it('counts an empty 204 as saved', async () => {
    const schema = fixture<Form>('form/valid/without-model.json')
    const { page, calls, send } = await submitAnswering(
      { ...schema, page: { ...schema.page, redirectAfterSave: '/admin' } },
      [{ status: 204, data: '' }],
    )
    await send()
    expect(calls.map((call) => call.url)).toEqual([schema.endpoint, '/admin'])
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('sends the updatedAt of a saveResponse with the next PUT', async () => {
    const schema = { ...fixture<Form>('form/valid/with-model.json'), mode: 'page' } as Form
    const updated = fixture<{ model: { updatedAt: string } }>('form/defs/saveResponse/valid/updated.json')
    const { page, calls, send } = await submitAnswering(schema, [{ status: 200, data: JSON.stringify(updated) }])
    await send()
    await send()
    expect(calls).toHaveLength(2)
    expect(calls[0]?.data).toMatchObject({ updatedAt: schema.model?.updatedAt })
    expect(calls[1]?.data).toMatchObject({ updatedAt: updated.model.updatedAt })
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('sends model.version (D67), then the version of the saveResponse with the next PUT', async () => {
    const schema = { ...fixture<Form>('form/valid/model-version.json'), mode: 'page' } as Form
    const updated = fixture<{ model: { updatedAt: string; version: string } }>('form/defs/saveResponse/valid/updated-with-version.json')
    const { calls, send } = await submitAnswering(schema, [{ status: 200, data: JSON.stringify(updated) }])
    await send()
    await send()
    expect(calls).toHaveLength(2)
    expect(calls[0]?.data).toMatchObject({ updatedAt: schema.model?.updatedAt, version: schema.model?.version })
    expect(calls[1]?.data).toMatchObject({ updatedAt: updated.model.updatedAt, version: updated.model.version })
  })

  it('does not save again with a stale lock when the answer brings no new version (D67)', async () => {
    const schema = { ...fixture<Form>('form/valid/model-version.json'), mode: 'page' } as Form
    const updated = fixture('form/defs/saveResponse/valid/updated.json')
    const { page, calls, send } = await submitAnswering(schema, [{ status: 200, data: JSON.stringify(updated) }])
    await send()
    await send()
    expect(calls).toHaveLength(1)
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.conflict'])
  })

  it.each(['form/invalid/model-version-bad-char.json', 'form/invalid/model-version-empty.json'])('never saves %s without its lock (D67)', async (path) => {
    const schema = { ...fixture<Form>(path), mode: 'page' } as Form
    const { page, calls, send } = await submitAnswering(schema, [])
    await send()
    expect(calls).toHaveLength(0)
    expect(page.root.querySelector('[data-xk="form-alert"]')).not.toBeNull()
  })
})

describe('password inputs after a failed save', () => {
  async function loginAnswering(status: number, body: unknown, schema = fixture<Form>('auth/valid/login.json')) {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      options?.onHttpException?.({ status, data: JSON.stringify(body), headers: {} })
    })
    const page = await render({ schema, xk: guest })
    for (const [name, value] of [['email', 'user@example.com'], ['password', 'wrong']]) {
      const input = page.root.querySelector(`input[name="${name}"]`) as HTMLInputElement | null
      if (input) {
        input.value = value!
        input.dispatchEvent(new Event('input'))
      }
    }
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const value = (name: string) => (page.root.querySelector(`input[name="${name}"]`) as HTMLInputElement).value
    return { page, value }
  }

  it('clears the password and keeps the email after a 422', async () => {
    const { value } = await loginAnswering(422, { errors: { email: ['These credentials do not match our records.'] } })
    expect(value('email')).toBe('user@example.com')
    expect(value('password')).toBe('')
  })

  it('clears the password after another error answer to a login', async () => {
    const { page, value } = await loginAnswering(429, { message: 'Too many attempts.' })
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('Too many attempts.')
    expect(value('email')).toBe('user@example.com')
    expect(value('password')).toBe('')
  })
})

describe('password values from the server', () => {
  it('never puts a password the server sent into an input or the DOM', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    const page = await render({ schema: { ...schema, values: { ...schema.values, password: 'server-secret' } }, xk: guest })
    expect((page.root.querySelector('input[name="password"]') as HTMLInputElement).value).toBe('')
    expect(document.body.innerHTML).not.toContain('server-secret')
  })
})

describe('currentPassword fields', () => {
  // Spec-valid (field.schema.json): `currentPassword: true` without `inputType`.
  const schema: Form = {
    $v: 1,
    kind: 'form',
    id: 'profile.confirm',
    mode: 'page',
    endpoint: '/_xk/form/profile.confirm',
    fields: [
      { type: 'text', name: 'current_password', currentPassword: true, autocomplete: 'current-password' },
      { type: 'text', name: 'note' },
    ],
    values: { current_password: 'server-secret', note: '' },
  } as Form

  it('renders a password input, never prefilled from values', async () => {
    const page = await render({ schema, xk: guest })
    expectClean(page)
    const input = page.root.querySelector('input[name="current_password"]') as HTMLInputElement
    expect(input.getAttribute('type')).toBe('password')
    expect(input.value).toBe('')
    expect(document.body.innerHTML).not.toContain('server-secret')
    expect(page.root.querySelector('[data-xk-field="current_password"] button[aria-pressed]')).not.toBeNull()
  })

  it('clears it after a failed save and keeps the other values', async () => {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      options?.onHttpException?.({ status: 422, data: JSON.stringify({ errors: { current_password: ['Wrong.'] } }), headers: {} })
    })
    const page = await render({ schema, xk: guest })
    for (const [name, value] of [['current_password', 'typed-secret'], ['note', 'kept']] as const) {
      const input = page.root.querySelector(`input[name="${name}"]`) as HTMLInputElement
      input.value = value
      input.dispatchEvent(new Event('input'))
    }
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((page.root.querySelector('input[name="current_password"]') as HTMLInputElement).value).toBe('')
    expect((page.root.querySelector('input[name="note"]') as HTMLInputElement).value).toBe('kept')
  })
})

describe('save endpoint check', () => {
  it.each(['//evil.example/collect', '/\\evil.example', 'https://x.example/a', 'javascript:x', '/a\tb'])(
    'does not send the values to %j and shows an error alert',
    async (endpoint) => {
      const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
      const page = await render({ schema: { ...fixture<Form>('auth/valid/login.json'), endpoint }, xk: guest })
      const password = page.root.querySelector('input[name="password"]') as HTMLInputElement
      password.value = 'typed-secret'
      password.dispatchEvent(new Event('input'))
      page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await flush()
      expect(visit).not.toHaveBeenCalled()
      expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.error'])
      expect(password.value).toBe('')
    },
  )

  // The model key is appended to the endpoint: the URL actually sent is checked.
  const withModel = { ...fixture<Form>('form/valid/with-model.json'), mode: 'page' } as Form
  it.each([
    ['/', 'evil.example'],
    ['/', 12],
    ['/_xk/form/', 12],
    ['/_xk/form/a', '..'],
    ['/_xk/form/a', '.'],
    ['/_xk/form/a', '..%2f..%2fadmin'],
    ['/_xk/form/a', '%2e%2e'],
    ['/_xk/form/a', '%5Cevil'],
    ['/_xk/form/a', 'x/../../admin'],
    ['/_xk/form/a', 'x\\evil'],
    ['/_xk/form/a', 'a\nb'],
    ['/_xk/form/%2e%2e', 12],
    ['/_xk/form/%2F%2Fevil.example', 12],
    ['/_xk/form/%5c', 12],
    ['/_xk/form/%252e%252e', 12],
    ['/_xk/form/./x', 12],
  ])('does not send the values to endpoint %j with model key %j', async (endpoint, key) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = { ...withModel, endpoint, model: { ...withModel.model!, key } }
    const page = await render({ schema, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit).not.toHaveBeenCalled()
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain(dictionary('en')['ui.state.error'])
  })

  it('sends a model form to {endpoint}/{key}', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: { ...withModel, model: { ...withModel.model!, key: 'item 7' } }, xk: guest })
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit.mock.calls.map(([url]) => url)).toEqual([`${withModel.endpoint}/item%207`])
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })
})

describe('modal forms', () => {
  it('opens a modal form in a UModal with its fields and footer actions', async () => {
    const page = await render({ schema: fixture('form/valid/create.json'), xk: guest })
    expectClean(page)
    expect(document.querySelector('[data-xk-form="admin.items.create-form"]')).not.toBeNull()
    expect(page.bodyText()).toContain('Name')
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute('data-xk')).toBe('dialog')
    expect(dialog?.hasAttribute('data-vaul-drawer')).toBe(false)
    expect(document.querySelectorAll('[data-xk="unsupported-field"]').length).toBe(0)
  })

  it('opens a slideover form in a drawer', async () => {
    const page = await render({ schema: fixture('form/valid/drawer.json'), xk: guest })
    expectClean(page)
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute('data-xk')).toBe('drawer')
    // vaul (behind UDrawer) marks its content; UModal has no such attribute.
    expect(dialog?.hasAttribute('data-vaul-drawer')).toBe(true)
    expect(dialog?.getAttribute('data-vaul-drawer-direction')).toBe(fixture<Form>('form/valid/drawer.json').modal?.side ?? 'right')
    expect(dialog?.querySelector('[data-xk-form="admin.items.drawer-form"]')).not.toBeNull()
  })
})

function submitForm(page: Mounted): void {
  page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

describe('translatable fields', () => {
  // Synthetic, spec-valid (field.schema.json `translatable`): the value is `{locale: text}`.
  const schema: Form = {
    $v: 1,
    kind: 'form',
    id: 'admin.articles.edit',
    mode: 'page',
    endpoint: '/_xk/form/admin.articles.edit',
    fields: [
      { type: 'text', name: 'title', label: 'Title', required: true, translatable: ['uk', 'en'] },
      { type: 'textarea', name: 'summary', label: 'Summary', translatable: ['uk', 'en'] },
      { type: 'text', name: 'slug', label: 'Slug', translatable: null },
    ],
    values: {
      title: { uk: 'Синтетичний заголовок', en: 'Synthetic title' },
      summary: { uk: 'Опис', en: 'Summary text' },
      slug: 'synthetic-slug',
    },
  } as Form

  it('renders one input per locale and sends {locale: text} back', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema, xk: guest })
    expectClean(page)
    const uk = page.root.querySelector<HTMLInputElement>('input[name="title.uk"]')!
    const en = page.root.querySelector<HTMLInputElement>('input[name="title.en"]')!
    expect(uk.value).toBe('Синтетичний заголовок')
    expect(en.value).toBe('Synthetic title')
    expect(page.root.querySelector('[data-xk-field="title.uk"]')?.textContent).toContain('Title (UK)')
    expect(page.root.querySelector<HTMLTextAreaElement>('textarea[name="summary.en"]')?.value).toBe('Summary text')
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    expect(page.root.querySelector('input[name="title"]')).toBeNull()
    en.value = 'Edited title'
    en.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    // `translatable: null` is a plain field.
    expect((page.root.querySelector('input[name="slug"]') as HTMLInputElement).value).toBe('synthetic-slug')
    submitForm(page)
    await flush()
    expect(visit).toHaveBeenCalledTimes(1)
    expect(visit.mock.calls[0]![1]?.data).toEqual({
      values: {
        title: { uk: 'Синтетичний заголовок', en: 'Edited title' },
        summary: { uk: 'Опис', en: 'Summary text' },
        slug: 'synthetic-slug',
      },
    })
  })

  it('edits a translatable rich_text and markdown per locale', async () => {
    const page = await render({
      schema: {
        ...schema,
        fields: [
          { type: 'rich_text', name: 'body', label: 'Body', translatable: ['uk', 'en'] },
          { type: 'markdown', name: 'notes', label: 'Notes', translatable: ['uk', 'en'] },
        ],
        values: { body: { uk: '<p>Текст</p>', en: '<p>Text</p>' }, notes: { uk: '# Нотатки', en: '' } },
      } as Form,
      xk: guest,
    })
    expectClean(page)
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    expect(page.root.querySelector('[data-xk-translatable="body"]')?.textContent).toContain('Body (UK)')
    expect(page.root.querySelector('[data-xk-field="body.en"]')?.textContent).toContain('Text')
    const notes = page.root.querySelector<HTMLTextAreaElement>('[data-xk-field="notes.en"] textarea')!
    notes.value = '# Notes'
    notes.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    submitForm(page)
    await flush()
    expect((visit.mock.calls[0]![1]?.data as { values: Record<string, unknown> }).values).toEqual({
      body: { uk: '<p>Текст</p>', en: '<p>Text</p>' },
      notes: { uk: '# Нотатки', en: '# Notes' },
    })
  })

  it('shows name.<locale> errors on that locale editor', async () => {
    const page = await render({
      schema: { ...schema, fields: [{ type: 'rich_text', name: 'body', label: 'Body', translatable: ['uk', 'en'] }], values: { body: { uk: '', en: '' } } } as Form,
      xk: guest,
      errors: { 'body.en': 'Too short.' },
    })
    expect(page.root.querySelector('[data-xk-field="body.en"]')?.textContent).toContain('Too short.')
    expect(page.root.querySelector('[data-xk-field="body.uk"]')?.textContent).not.toContain('Too short.')
  })

  it('keeps locales the field does not list and starts a missing locale empty', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: { ...schema, values: { title: { uk: 'Тільки uk', fr: 'Gardé' }, summary: null, slug: 'x' } } as Form, xk: guest })
    expect(page.root.querySelector<HTMLInputElement>('input[name="title.en"]')?.value).toBe('')
    const en = page.root.querySelector<HTMLInputElement>('input[name="title.en"]')!
    en.value = 'Added'
    en.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    submitForm(page)
    await flush()
    expect((visit.mock.calls[0]![1]?.data as { values: Record<string, unknown> }).values.title).toEqual({ uk: 'Тільки uk', fr: 'Gardé', en: 'Added' })
  })

  it.each([
    ['a value that is not an object', { type: 'text', name: 'title', translatable: ['uk'] }, 'plain string'],
    ['a number input', { type: 'text', name: 'title', inputType: 'number', translatable: ['uk'] }, { uk: 'x' }],
    ['a boolean', { type: 'boolean', name: 'title', translatable: ['uk'] }, { uk: true }],
    ['an async_select', { type: 'async_select', name: 'title', source: { options: 'titles' }, translatable: ['uk'] }, { uk: 3 }],
  ])('shows %s as unsupported and sends an object value back untouched, never a non-object (D71)', async (_name, field, value) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const form = { ...schema, fields: [field], values: { title: value } } as unknown as Form
    const page = await render({ schema: form, xk: guest })
    expect(page.root.querySelector('[data-xk-field="title"] [data-xk="unsupported-field"]')?.getAttribute('data-xk-reason')).toBe('translatable')
    submitForm(page)
    await flush()
    const sent = (visit.mock.calls[0]![1]?.data as { values: Record<string, unknown> }).values
    if (typeof value === 'object') {
      expect(sent.title).toEqual(value)
    } else {
      expect('title' in sent).toBe(false)
    }
  })

  it('edits translatable tags, select and key_value per locale (D71) and keeps the other locales', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const form = {
      ...schema,
      fields: [
        { type: 'tags', name: 'keywords', label: 'Keywords', translatable: ['uk', 'en'] },
        { type: 'select', name: 'tone', label: 'Tone', options: [{ value: 'warm', label: 'Warm' }, { value: 'dry', label: 'Dry' }], translatable: ['uk', 'en'] },
        { type: 'key_value', name: 'meta', label: 'Meta', translatable: ['uk', 'en'] },
      ],
      values: { keywords: { uk: ['a', ' a ', ''], fr: ['x'] }, tone: { uk: 'warm', en: null }, meta: null },
    } as unknown as Form
    const page = await render({ schema: form, xk: guest, errors: { 'keywords.uk.0': 'Too short.', 'keywords.en': 'Required.' } })
    for (const name of ['keywords', 'tone', 'meta']) {
      expect(page.root.querySelector(`[data-xk-translatable="${name}"]`)?.textContent).toContain('(UK)')
      expect(page.root.querySelector(`[data-xk-field="${name}"] [data-xk="unsupported-field"]`)).toBeNull()
    }
    expect(page.root.querySelector('[data-xk-translatable="keywords"]')?.textContent).toContain('Too short.')
    expect(page.root.querySelector('[data-xk-translatable="keywords"]')?.textContent).toContain('Required.')
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
    submitForm(page)
    await flush()
    const values = (visit.mock.calls[0]![1]?.data as { values: Record<string, unknown> }).values
    // A listed locale the value lacks stays absent; a null translatable value is not sent (D71).
    expect(values.keywords).toEqual({ uk: ['a', ' a ', ''], fr: ['x'] })
    expect(values.tone).toEqual({ uk: 'warm', en: null })
    expect('meta' in values).toBe(false)
  })

  it('edits one locale of a translatable text_list and keeps the others; a masked one shows its mask', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const form = {
      ...schema,
      fields: [
        { type: 'text_list', name: 'steps', label: 'Steps', translatable: ['uk', 'en'] },
        { type: 'text', name: 'code', label: 'Code', translatable: ['uk', 'en'], masked: true },
      ],
      values: { steps: { uk: ['Один'], en: ['One'], fr: ['Un'] }, code: '•••' },
    } as unknown as Form
    const page = await render({ schema: form, xk: guest, errors: { 'steps.en.0': 'Too short.' } })
    expect(page.root.querySelector('[data-xk-field="code"] [data-xk="unsupported-field"]')).toBeNull()
    expect(page.root.querySelector<HTMLInputElement>('[data-xk-field="code"] input')?.value).toBe('•••')
    expect(page.root.querySelector('[data-xk-translatable="steps"]')?.textContent).toContain('Too short.')
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
    const input = page.root.querySelector<HTMLInputElement>('[data-xk-translatable="steps"] input[name="steps.uk[0]"], [data-xk-translatable="steps"] input')!
    input.value = 'Два'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    submitForm(page)
    await flush()
    const values = (visit.mock.calls[0]![1]?.data as { values: Record<string, unknown> }).values
    expect(values.steps).toEqual({ uk: ['Два'], en: ['One'], fr: ['Un'] })
    expect('code' in values).toBe(false)
  })

  it('shows the name.<locale> errors on the field, not in the form alert', async () => {
    const page = await render({
      schema,
      xk: guest,
      errors: { 'title.uk': 'Ukrainian title is required.', 'title.en': 'English title is too long.', summary: 'Summary is invalid.' },
    })
    expect(page.root.querySelector('[data-xk-field="title.uk"]')?.textContent).toContain('Ukrainian title is required.')
    expect(page.root.querySelector('[data-xk-field="title.en"]')?.textContent).toContain('English title is too long.')
    expect(page.root.querySelector('[data-xk-field="summary"]')?.textContent).toContain('Summary is invalid.')
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('shows an error for a locale the field does not list in the form alert', async () => {
    const page = await render({ schema, xk: guest, errors: { 'title.fr': 'French title is not accepted.' } })
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('French title is not accepted.')
  })

  it('leaves a translatable field to a host component registered for its type', async () => {
    const seen: unknown[] = []
    const HostText = hostField((field) => seen.push(field.translatable))
    const xitekit = createXitekit({ registry: defineRegistry({ fields: { text: HostText } }) })
    const page = await render({ schema, xk: guest, errors: { 'title.uk': 'Shown by the host.' } }, xitekit)
    expect(page.root.querySelector('[data-host-field="title"]')).not.toBeNull()
    expect(seen).toContainEqual(['uk', 'en'])
    // The host gets the whole bag; `title.*` counts as shown by it.
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })
})

describe('errors no rendered field shows', () => {
  // Synthetic reset form with a hidden token input (TextField renders nothing for it).
  const resetForm: Form = {
    $v: 1,
    kind: 'form',
    id: 'account.reset',
    mode: 'page',
    endpoint: '/_xk/form/account.reset',
    fields: [
      { type: 'text', name: 'token', inputType: 'hidden' },
      { type: 'text', name: 'email', label: 'Email', inputType: 'email' },
      { type: 'text', name: 'password', label: 'Password', inputType: 'password', confirmation: true },
      { type: 'text', name: 'nickname', label: 'Nickname', visible: false },
    ],
    values: { token: 'synthetic-token-0000', email: 'user@example.com', password: '', password_confirmation: '', nickname: 'synthetic-nick' },
  } as Form

  function alertText(page: Mounted): string | undefined {
    return page.root.querySelector('[data-xk="form-alert"]')?.textContent ?? undefined
  }

  it('shows the message of an error on a hidden input in the form alert, never its value', async () => {
    const page = await render({ schema: resetForm, xk: guest, errors: { token: 'This reset link has expired.' } })
    expect(page.root.querySelector('[data-xk="form-alert"]')?.getAttribute('data-xk-level')).toBe('error')
    expect(alertText(page)).toContain(dictionary('en')['ui.state.error'])
    expect(alertText(page)).toContain('This reset link has expired.')
    expect(document.body.innerHTML).not.toContain('synthetic-token-0000')
  })

  it.each([
    ['an unknown key', { unknown_thing: 'Unknown problem.' }, 'Unknown problem.'],
    ['a values.* key', { 'values.email': 'The email is invalid.' }, 'The email is invalid.'],
    ['a field the server hid', { nickname: 'Nickname is taken.' }, 'Nickname is taken.'],
    ['a nested key of a plain field', { 'email.0': 'Nested problem.' }, 'Nested problem.'],
  ])('shows %s in the form alert', async (_name, errors, message) => {
    const page = await render({ schema: resetForm, xk: guest, errors })
    expect(alertText(page)).toContain(message)
    expect(document.body.innerHTML).not.toContain('synthetic-nick')
  })

  it('shows no form alert for errors the fields show', async () => {
    const page = await render({
      schema: resetForm,
      xk: guest,
      errors: { email: 'Email is wrong.', password: 'Too short.', password_confirmation: 'Does not match.' },
    })
    expect(page.root.querySelector('[data-xk="form-alert"]')).toBeNull()
    expect(page.root.querySelector('[data-xk-field="email"]')?.textContent).toContain('Email is wrong.')
    expect(page.root.querySelector('[data-xk-field="password_confirmation"]')?.textContent).toContain('Does not match.')
  })

  it('renders the messages as text, not markup', async () => {
    const page = await render({ schema: resetForm, xk: guest, errors: { token: '<img src=x onerror="window.__xkPwned=1">Expired' } })
    expect(alertText(page)).toContain('<img src=x')
    expect(page.root.querySelector('[data-xk="form-alert"] img')).toBeNull()
    expect((window as { __xkPwned?: number }).__xkPwned).toBeUndefined()
  })

  it('lists each message once, inside the error alert of a 422 answer with a message', async () => {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      options?.onHttpException?.({
        status: 422,
        data: JSON.stringify({ message: 'The given data was invalid.', errors: { token: ['Expired.'], 'values.token': ['Expired.'] } }),
        headers: {},
      })
    })
    const page = await render({ schema: resetForm, xk: guest })
    submitForm(page)
    await flush()
    const alerts = page.root.querySelectorAll('[data-xk="form-alert"]')
    expect(alerts.length).toBe(1)
    expect(alerts[0]?.textContent).toContain('The given data was invalid.')
    expect(alerts[0]?.querySelectorAll('[data-xk="form-alert-messages"] li').length).toBe(1)
  })

  it('keeps a warning alert and adds an error alert for unshown errors', async () => {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      options?.onHttpException?.({ status: 409, data: JSON.stringify({ conflict: true }), headers: {} })
    })
    const page = await render({ schema: resetForm, xk: guest, errors: { token: 'Expired.' } })
    submitForm(page)
    await flush()
    const levels = [...page.root.querySelectorAll('[data-xk="form-alert"]')].map((alert) => alert.getAttribute('data-xk-level'))
    expect(levels).toEqual(['warning', 'error'])
  })
})

describe('masked choice fields', () => {
  const schema: Form = {
    $v: 1,
    kind: 'form',
    id: 'admin.people.flags',
    mode: 'page',
    endpoint: '/_xk/form/admin.people.flags',
    fields: [
      { type: 'boolean', name: 'vip', label: 'VIP', masked: true },
      { type: 'boolean', name: 'vip_box', label: 'VIP box', variant: 'checkbox', masked: true },
      { type: 'checkbox', name: 'tags', label: 'Tags', masked: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
      { type: 'checkbox', name: 'consent', label: 'Consent', masked: true },
      { type: 'radio', name: 'tier', label: 'Tier', masked: true, options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }] },
      { type: 'boolean', name: 'active', label: 'Active' },
    ],
    values: { vip: false, vip_box: false, tags: [], consent: false, tier: 1, active: false },
  } as Form

  it('renders masked boolean, checkbox and radio fields as their mask, read-only, never as a choice (D113)', async () => {
    const page = await render({ schema, xk: guest })
    expectClean(page)
    for (const name of ['vip', 'vip_box', 'tags', 'consent', 'tier']) {
      const field = page.root.querySelector(`[data-xk-field="${name}"]`)
      expect(field?.querySelectorAll('[role="switch"], [role="checkbox"], [role="radio"]').length, name).toBe(0)
      const input = field?.querySelector<HTMLInputElement>('input[data-xk-masked]')
      expect(input?.readOnly, name).toBe(true)
      // The values here are raw booleans, lists and numbers, not mask strings: none of them shows.
      expect(input?.value, name).toBe('')
    }
    expect(page.root.querySelector('[data-xk-field="active"] button')?.hasAttribute('disabled')).toBe(false)
  })

  it('passes readonly: true to a host component for a masked field', async () => {
    const seen: unknown[] = []
    const HostBoolean = hostField((field) => seen.push([field.name, field.readonly]))
    const xitekit = createXitekit({ registry: defineRegistry({ fields: { boolean: HostBoolean } }) })
    await render({ schema, xk: guest }, xitekit)
    expect(seen).toContainEqual(['vip', true])
    expect(seen).toContainEqual(['active', undefined])
  })

  it('fails closed: a field with a non-boolean masked is readonly and binds no attrs', async () => {
    const raw = '+995 555 12 34 56'
    const truthy: Form = {
      $v: 1,
      kind: 'form',
      id: 'admin.contacts.edit',
      mode: 'page',
      endpoint: '/_xk/form/admin.contacts.edit',
      fields: [
        { type: 'text', name: 'phone', masked: 1, attrs: { title: raw, 'data-raw': raw } },
        { type: 'textarea', name: 'note', masked: 'true', attrs: { title: raw } },
        { type: 'text', name: 'other', masked: null, attrs: { title: raw } },
      ],
      values: { phone: '•••• •• 56', note: '•••• •• 56', other: '•••• •• 56' },
    } as unknown as Form
    const page = await render({ schema: truthy, xk: guest })
    expectClean(page)
    for (const name of ['phone', 'other']) {
      expect((page.root.querySelector(`input[name="${name}"]`) as HTMLInputElement).readOnly, name).toBe(true)
    }
    expect((page.root.querySelector('textarea[name="note"]') as HTMLTextAreaElement).readOnly).toBe(true)
    expect(document.body.innerHTML).not.toContain(raw)
  })
})

describe('modal forms without can.save', () => {
  const create = fixture<Form>('form/valid/create.json')
  const edit = fixture<Form>('form/valid/with-model.json')

  it('has no open button on a create form', async () => {
    await render({ schema: { ...create, can: { ...create.can, save: false } }, xk: guest })
    expect(document.querySelector('[data-xk="open-dialog"]')).toBeNull()
    expect(document.querySelector('[data-xk="submit"]')).toBeNull()
  })

  it('labels the open button of an edit form "Show", not "Edit"', async () => {
    await render({ schema: { ...edit, mode: 'modal', can: { ...edit.can, save: false } }, xk: guest })
    const button = document.querySelector('[data-xk="open-dialog"]')
    expect(button?.textContent).toContain(dictionary('en')['ui.action.reveal'])
    expect(button?.textContent).not.toContain(dictionary('en')['ui.action.edit'])
  })

  it('keeps Create and Edit when the form can be saved', async () => {
    const page = await render({ schema: create, xk: guest })
    expect(document.querySelector('[data-xk="open-dialog"]')?.textContent).toContain(dictionary('en')['ui.action.create'])
    page.unmount()
    mounted = undefined
    await render({ schema: { ...edit, mode: 'modal' }, xk: guest })
    expect(document.querySelector('[data-xk="open-dialog"]')?.textContent).toContain(dictionary('en')['ui.action.edit'])
  })
})
