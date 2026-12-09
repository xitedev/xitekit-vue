// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small test hosts */
import { router } from '@inertiajs/vue3'
import { defineComponent, h, ref } from 'vue'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FormRenderer, XitekitPage, XitekitThemeToggle, createXitekit, defineRegistry, type Form, type Layout, type SharedProps } from '../src/index.ts'
import { authLinks } from '../src/form/authLinks.ts'
import { dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { keptAnywhere } from './helpers/leaks.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const authPage = fixture<SharedProps>('shared-props/valid/auth-page.json')
const authLayout = fixture<Layout>('layout/valid/auth.json')
const full = fixture<SharedProps>('shared-props/valid/full.json')
const authXk: SharedProps = { ...authPage, layout: authLayout }

let mounted: Mounted | undefined

async function render(props: Record<string, unknown>): Promise<Mounted> {
  mounted = await mount(XitekitPage, props, createXitekit(), '/login')
  return mounted
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  useToast().clear()
})

function linkOf(page: Mounted, name: string): HTMLAnchorElement | null {
  return page.root.querySelector(`[data-xk-auth-link="${name}"]`)
}

describe('auth layout (D18)', () => {
  it.each(fixtureDir<Form>('auth/valid').filter(([, form]) => form.preset?.startsWith('auth.')))(
    'renders %s in the auth layout, also when the server sends the app layout',
    async (_path, schema) => {
      for (const xk of [authXk, full, { ...authXk, layout: undefined }]) {
        const page = await render({ schema, xk, errors: {} })
        expect(page.errors).toEqual([])
        expect(page.warnings).toEqual([])
        expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('auth')
        // No app navigation in the auth layout.
        expect(page.root.querySelector('[data-xk="menu"]')).toBeNull()
        expect(page.root.querySelector('[data-xk="user-menu"]')).toBeNull()
        expect(page.root.querySelector('[data-xk-topbar]')).toBeNull()
        // Password inputs start empty (D20).
        for (const input of page.root.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
          expect(input.value).toBe('')
        }
        page.unmount()
        mounted = undefined
      }
    },
  )

  it('warns once in development builds when the server sends another layout kind, and stays auth', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const schema = fixture('page/invalid/auth-login-app-layout.json') as { props: { schema: Form; xk: SharedProps } }
    const page = await render({ ...schema.props, errors: {} })
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('auth')
    expect(page.root.querySelector('[data-xk="menu"]')).toBeNull()
    const messages = warn.mock.calls.map((call) => String(call[0])).filter((message) => message.startsWith('xitekit:'))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('invalid payload')
    expect(messages[0]).toContain('"auth.login"')
    expect(messages[0]).toContain('"app"')
  })

  it.each([
    ['the auth layout', authXk],
    ['no layout', { ...authXk, layout: undefined }],
  ])('does not warn for %s', async (_name, xk) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await render({ schema: fixture('auth/valid/login.json'), xk, errors: {} })
    expect(warn.mock.calls.filter((call) => String(call[0]).startsWith('xitekit:'))).toEqual([])
  })

  it('does not warn in production builds, and stays auth', async () => {
    vi.stubEnv('DEV', false)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const page = await render({ schema: fixture('auth/valid/login.json'), xk: full, errors: {} })
      expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('auth')
      expect(warn.mock.calls.filter((call) => String(call[0]).startsWith('xitekit:'))).toEqual([])
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('shows brand, locale switcher and theme toggle of the auth layout', async () => {
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: authXk })
    expect(page.root.querySelector('[data-xk="brand"]')?.textContent).toContain('Example Admin')
    expect(page.root.querySelector('[data-xk="locale-switcher"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="theme-toggle"]')).not.toBeNull()
  })

  it('ignores topbar items a server wrongly sends with the auth layout', async () => {
    const layout = { ...authLayout, topbar: full.layout!.topbar } as Layout
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: { ...authXk, layout } })
    expect(page.root.querySelector('[data-xk-topbar]')).toBeNull()
  })

  it('renders profile presets in the layout the server sends (app)', async () => {
    const page = await render({ schema: fixture('auth/valid/profile-edit.json'), xk: full })
    expect(page.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('app')
  })

  it('takes preset titles and submit labels from the dictionaries (D15)', async () => {
    const page = await render({ schema: fixture('auth/valid/register.json'), xk: authXk })
    expect(page.root.querySelector('h1')?.textContent?.trim()).toBe(en['auth.register.title'])
    expect(page.root.querySelector('[data-xk="submit"]')?.textContent).toContain(en['auth.register.submit'])
  })
})

describe('auth links (D21)', () => {
  it('renders forgot and register of the login fixture as app links', async () => {
    const page = await render({ schema: fixture('auth/valid/login.json'), xk: authXk })
    const forgot = linkOf(page, 'forgot')
    const register = linkOf(page, 'register')
    expect(forgot?.getAttribute('href')).toBe('/forgot-password')
    expect(forgot?.textContent?.trim()).toBe(en['auth.login.forgot_link'])
    expect(register?.getAttribute('href')).toBe('/register')
    expect(register?.textContent?.trim()).toBe(en['auth.login.register_link'])
    expect(forgot?.getAttribute('target')).toBeNull()
  })

  it('renders an external https register link as a plain link with rel=noopener', async () => {
    const schema = fixture<Form>('auth/valid/login-external-register.json')
    const page = await render({ schema, xk: authXk })
    const register = linkOf(page, 'register')
    const href = (schema as { links: { register: string } }).links.register
    expect(href.startsWith('https://')).toBe(true)
    expect(register?.getAttribute('href')).toBe(href)
    expect(register?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('does not render a link the server leaves out', async () => {
    let page = await render({ schema: fixture('auth/valid/login-registration-disabled.json'), xk: authXk })
    expect(linkOf(page, 'forgot')).not.toBeNull()
    expect(linkOf(page, 'register')).toBeNull()
    page.unmount()
    page = await render({ schema: fixture('auth/valid/login-without-links.json'), xk: authXk })
    expect(page.root.querySelector('[data-xk="auth-links"]')).toBeNull()
  })

  it('never fetches a link: clicking only navigates', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = vi.spyOn(globalThis, 'fetch')
    const schema = fixture<Form>('auth/valid/login-external-register.json')
    const links = (schema as { links: { forgot: string; register: string } }).links
    const page = await render({ schema, xk: authXk })
    // Runs after the links' own click handlers: keeps the test document
    // from following the anchors.
    const clicked: (EventTarget | null)[] = []
    const stop = (event: Event) => {
      clicked.push(event.target)
      event.preventDefault()
    }
    document.addEventListener('click', stop)
    try {
      const forgot = linkOf(page, 'forgot')
      const register = linkOf(page, 'register')
      expect(forgot).not.toBeNull()
      expect(register).not.toBeNull()
      expect(visit).not.toHaveBeenCalled()

      // App link: an Inertia visit to its localHref, nothing else.
      forgot!.click()
      await flush()
      expect(visit).toHaveBeenCalledOnce()
      const visited = new URL(String(visit.mock.calls[0]![0]), window.location.origin)
      expect(visited.origin).toBe(window.location.origin)
      expect(`${visited.pathname}${visited.search}`).toBe(links.forgot)

      // External https link: a plain anchor, never an Inertia visit.
      register!.click()
      await flush()
      expect(clicked).toEqual([forgot, register])
      expect(visit).toHaveBeenCalledOnce()
      // Only icon data (Iconify, behind UIcon) may be fetched; never a link.
      const fetched = fetch.mock.calls.map((call) => String(call[0] instanceof Request ? call[0].url : call[0]))
      expect(fetched.filter((url) => !url.startsWith('https://api.iconify.design/'))).toEqual([])
      expect(fetched.join(' ')).not.toContain('forgot-password')
      expect(fetched.join(' ')).not.toContain('id.example.com')
    } finally {
      document.removeEventListener('click', stop)
    }
  })

  const hostileLinks = [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,x',
    '//evil.example/register',
    '/\\evil.example',
    'http://id.example/register',
    'https://user@id.example/register',
    'https://app.example@evil.example/register',
    'mailto:help@example.com',
    '?register',
    '/register\t',
    '/a/%2e%2e/admin',
    ' /register',
    '',
    42,
    null,
  ]

  it.each(hostileLinks)('does not render the hostile link %j', async (href) => {
    const schema = { ...fixture<Form>('auth/valid/login.json'), links: { forgot: href, register: href } } as Form
    expect(authLinks(schema)).toEqual([])
    const page = await render({ schema, xk: authXk })
    expect(page.root.querySelector('[data-xk="auth-links"]')).toBeNull()
    expect(page.root.innerHTML).not.toContain('evil.example')
    expect(page.root.innerHTML.toLowerCase()).not.toContain('javascript:')
  })

  it('renders links only on auth.* presets', () => {
    const links = { forgot: '/forgot-password', register: '/register' }
    expect(authLinks({ ...fixture<Form>('auth/valid/profile-edit.json'), links } as Form)).toEqual([])
    expect(authLinks({ ...fixture<Form>('form/valid/create.json'), links } as Form)).toEqual([])
    expect(authLinks({ ...fixture<Form>('auth/valid/login.json'), links: { other: '/x' } } as unknown as Form)).toEqual([])
    expect(authLinks({ ...fixture<Form>('auth/valid/login.json'), links: ['/x'] } as unknown as Form)).toEqual([])
  })
})

describe('failed auth submits (D20, D23)', () => {
  it('shows one error string per key from props.errors and keeps the password empty', async () => {
    const pageFixture = fixture<{ props: { schema: Form; xk: SharedProps; errors: Record<string, string> } }>('page/valid/auth-login-errors.json')
    const page = await render(pageFixture.props)
    for (const [key, message] of Object.entries(pageFixture.props.errors)) {
      expect(typeof message).toBe('string')
      expect(page.root.textContent, key).toContain(message)
    }
    expect((page.root.querySelector('input[name="password"]') as HTMLInputElement).value).toBe('')
  })

  it('clears a typed password after a failed visit, a 422 body and a network error', async () => {
    const outcomes: ((options: Parameters<typeof router.visit>[1]) => void)[] = [
      (options) => options?.onError?.({ email: 'These credentials do not match our records.' }),
      (options) => options?.onHttpException?.({ status: 422, data: JSON.stringify({ errors: { email: ['Bad.'] } }), headers: {} } as never),
      (options) => options?.onNetworkError?.(new Error('offline') as never),
      (options) => options?.onHttpException?.({ status: 500, data: '', headers: {} } as never),
      (options) => options?.onCancel?.(),
    ]
    for (const outcome of outcomes) {
      vi.spyOn(router, 'visit').mockImplementation((_url, options) => outcome(options))
      const page = await render({ schema: fixture('auth/valid/login.json'), xk: authXk })
      const password = page.root.querySelector('input[name="password"]') as HTMLInputElement
      password.value = 'typed-secret'
      password.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()
      page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await flush()
      expect((page.root.querySelector('input[name="password"]') as HTMLInputElement).value).toBe('')
      expect(page.root.innerHTML).not.toContain('typed-secret')
      expect(keptAnywhere('typed-secret')).toEqual([])
      page.unmount()
      mounted = undefined
      vi.restoreAllMocks()
    }
  })
})

describe('remember-me is optional in auth.login (D31)', () => {
  it('renders auth/valid/login-without-remember without the checkbox and submits without remember', async () => {
    const schema = fixture<Form>('auth/valid/login-without-remember.json')
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema, xk: authXk, errors: {} })
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk-field="remember"]')).toBeNull()
    expect(page.root.querySelector('input[type="checkbox"], [role="checkbox"]')).toBeNull()
    expect(page.root.querySelector('[data-xk-field="email"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk-field="password"]')).not.toBeNull()
    for (const [name, value] of [['email', 'user@example.test'], ['password', 'typed-secret']]) {
      const input = page.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
      input.value = value!
      input.dispatchEvent(new Event('input'))
    }
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit).toHaveBeenCalledTimes(1)
    const [url, options] = visit.mock.calls[0]!
    expect(url).toBe('/_xk/auth/login')
    expect(options?.data).toEqual({ values: { email: 'user@example.test', password: 'typed-secret' } })
    expect(Object.keys((options?.data as { values: object }).values)).not.toContain('remember')
  })

  it('still renders and submits remember as a boolean on auth/valid/login', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: fixture<Form>('auth/valid/login.json'), xk: authXk, errors: {} })
    expect(page.root.querySelector('[data-xk-field="remember"]')).not.toBeNull()
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(typeof (visit.mock.calls[0]?.[1]?.data as { values: { remember?: unknown } }).values.remember).toBe('boolean')
  })
})

describe('auth brand panel and theme toggle', () => {
  const login = fixture<Form>('auth/valid/login.json')

  async function renderWith(options: Parameters<typeof createXitekit>[0]): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema: login, xk: authXk, errors: {} }, createXitekit(options), '/login')
    return mounted
  }

  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark', 'light')
  })

  it('shows the tagline, description and a safe panel logo from createXitekit({ auth })', async () => {
    const page = await renderWith({ auth: { tagline: 'Every price, one place.', description: 'Sign in to go on.', panelLogo: '/logo.svg', image: 'javascript:alert(1)' } })
    const panel = page.root.querySelector('[data-xk="auth-panel"]')!
    expect(panel).not.toBeNull()
    expect(panel.querySelector('[data-xk="auth-tagline"]')?.textContent?.trim()).toBe('Every price, one place.')
    expect(panel.textContent).toContain('Sign in to go on.')
    const images = [...panel.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(images).toEqual(['/logo.svg'])
  })

  it('shows auth.logo with the brand above the form and the panel logo', async () => {
    const page = await renderWith({ auth: { logo: '/mark.svg', panelLogo: '/white.svg' } })
    const brand = page.root.querySelector('[data-xk-layout="auth"] [data-xk="brand"]')!
    expect(brand.querySelector('img')?.getAttribute('src')).toBe('/mark.svg')
    expect(brand.querySelector('img')?.className).not.toContain('lg:hidden')
    expect(page.root.querySelector('[data-xk="auth-panel"] img')?.getAttribute('src')).toBe('/white.svg')
  })

  it('shows auth.logo when the server sends no brand', async () => {
    mounted = await mount(XitekitPage, { schema: login, xk: { ...authXk, layout: { ...authLayout, brand: undefined } }, errors: {} }, createXitekit({ auth: { logo: '/mark.svg' } }), '/login')
    expect(mounted.root.querySelector('[data-xk="brand"] img')?.getAttribute('src')).toBe('/mark.svg')
  })

  it('renders an auth layout of your own from the registry, with the form in its slot', async () => {
    const Mine = { props: ['chrome', 'title'], components: { XitekitThemeToggle }, template: '<main data-test="mine"><XitekitThemeToggle /><slot /></main>' }
    mounted = await mount(XitekitPage, { schema: login, xk: authXk, errors: {} }, createXitekit({ registry: defineRegistry({ layouts: { auth: Mine } }) }), '/login')
    const mine = mounted.root.querySelector('[data-test="mine"]')!
    expect(mine.querySelector('[data-xk-preset="auth.login"]')).not.toBeNull()
    expect(mine.querySelector('[data-xk="theme-toggle"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk="auth-panel"]')).toBeNull()
  })

  it('renders a component of your own in the panel, and no panel with panel: false', async () => {
    const Aside = { props: ['brand'], template: '<p data-test="aside">custom</p>' }
    const page = await renderWith({ auth: { aside: Aside, tagline: 'hidden' } })
    expect(page.root.querySelector('[data-test="aside"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="auth-tagline"]')).toBeNull()
    page.unmount()
    const plain = await renderWith({ auth: { panel: false } })
    expect(plain.root.querySelector('[data-xk="auth-panel"]')).toBeNull()
  })

  it('puts auth forms on the open page, not in a card', async () => {
    const page = await renderWith({})
    const form = page.root.querySelector('[data-xk-preset="auth.login"]')!
    expect(form).not.toBeNull()
    expect(form.tagName).toBe('DIV')
    expect(page.root.querySelector('[data-xk="auth-content"] [data-slot="header"], [data-xk="auth-content"] [data-slot="body"]')).toBeNull()
    expect(form.querySelector('h1, h2')?.textContent?.trim()).toBeTruthy()
  })

  it('switches the color mode the way VueUse stores it', async () => {
    const page = await renderWith({})
    const toggle = page.root.querySelector<HTMLButtonElement>('[data-xk="theme-toggle"]')!
    expect(toggle.getAttribute('role')).toBe('switch')
    // Inline icons: no icon collection needed.
    expect([...toggle.querySelectorAll('svg[data-xk-icon]')].map((svg) => svg.getAttribute('data-xk-icon'))).toEqual(['sun', 'moon', 'sun'])
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    const events: unknown[] = []
    const listener = (event: Event) => events.push((event as CustomEvent).detail)
    window.addEventListener('vueuse-storage', listener)
    toggle.click()
    await flush()
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(toggle.getAttribute('data-state')).toBe('dark')
    expect([...toggle.querySelectorAll('svg[data-xk-icon]')].at(-1)?.getAttribute('data-xk-icon')).toBe('moon')
    expect(window.localStorage.getItem('vueuse-color-scheme')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    toggle.click()
    await flush()
    expect(window.localStorage.getItem('vueuse-color-scheme')).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(events).toHaveLength(2)
    window.removeEventListener('vueuse-storage', listener)
  })

  it('starts from a stored choice', async () => {
    window.localStorage.setItem('vueuse-color-scheme', 'dark')
    const page = await renderWith({})
    expect(page.root.querySelector('[data-xk="theme-toggle"]')?.getAttribute('aria-checked')).toBe('true')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('follows a change made by another color mode control', async () => {
    const page = await renderWith({})
    const toggle = page.root.querySelector('[data-xk="theme-toggle"]')!
    window.localStorage.setItem('vueuse-color-scheme', 'dark')
    window.dispatchEvent(new CustomEvent('vueuse-storage', { detail: { key: 'vueuse-color-scheme', oldValue: 'auto', newValue: 'dark' } }))
    await flush()
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    window.localStorage.setItem('vueuse-color-scheme', 'light')
    window.dispatchEvent(new CustomEvent('vueuse-storage', { detail: { key: 'other' } }))
    await flush()
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })
})

describe('two-factor challenge (D76)', () => {
  async function typeCode(root: ParentNode, code: string): Promise<void> {
    const cells = [...root.querySelectorAll<HTMLInputElement>('[data-xk="otp-input"] input[data-slot="base"]')]
    for (const [index, digit] of [...code].entries()) {
      cells[index]!.value = digit
      cells[index]!.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(1)
    }
  }

  function type(page: Mounted, name: string, value: string): void {
    const input = page.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('input'))
  }

  it('sends remember_device true only with a code, never with a recovery code, even when it was ticked (D76 item 5, D138)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: fixture<Form>('auth/valid/twofactor-recovery-remember.json'), xk: authXk, errors: {} })
    const box = () => page.root.querySelector<HTMLElement>('[data-xk-field="remember_device"] button, [data-xk-field="remember_device"] input')!
    box().click()
    await flush()
    expect(box().getAttribute('aria-checked') ?? String((box() as HTMLInputElement).checked)).toBe('true')
    await typeCode(page.root, '123456')
    await flush()
    expect(visit.mock.calls[0]?.[1]?.data).toEqual({ values: { code: '123456', recovery_code: '', remember_device: true } })
    visit.mockClear()
    page.root.querySelector<HTMLButtonElement>('[data-xk="twofactor-toggle"]')!.click()
    await flush()
    type(page, 'recovery_code', 'abcd-efgh')
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit.mock.calls[0]?.[1]?.data).toEqual({ values: { code: '', recovery_code: 'abcd-efgh', remember_device: false } })
    // Back to the code: the tick did not survive the recovery round-trip.
    visit.mockClear()
    page.root.querySelector<HTMLButtonElement>('[data-xk="twofactor-toggle"]')!.click()
    await flush()
    expect(box().getAttribute('aria-checked') ?? String((box() as HTMLInputElement).checked)).not.toBe('true')
    await typeCode(page.root, '654321')
    await flush()
    expect(visit.mock.calls[0]?.[1]?.data).toEqual({ values: { code: '654321', recovery_code: '', remember_device: false } })
  })

  it('never sends remember_device true while blocked, even when a reused form gets new values (D138)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const base = fixture<Form>('auth/valid/twofactor-recovery-remember.json')
    const noCode = (id: string): Form => ({ ...base, id, fields: base.fields.filter((field) => field.name !== 'code'), values: { ...base.values, remember_device: true } }) as Form
    const schema = ref(noCode('auth.twofactor.a'))
    const Host = defineComponent({ setup: () => () => h(FormRenderer, { schema: schema.value, errors: {} }) })
    mounted = await mount(Host, {}, createXitekit())
    schema.value = noCode('auth.twofactor.b')
    await flush()
    type(mounted, 'recovery_code', 'abcd-efgh')
    mounted.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((visit.mock.calls[0]?.[1]?.data as { values: Record<string, unknown> }).values.remember_device).toBe(false)
  })

  it('drops a tick when the same form loses its code field, and starts a new challenge with the code (D138)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const base = fixture<Form>('auth/valid/twofactor-recovery-remember.json')
    const schema = ref<Form>(base)
    const Host = defineComponent({ setup: () => () => h(FormRenderer, { schema: schema.value, errors: {} }) })
    mounted = await mount(Host, {}, createXitekit())
    const box = () => mounted!.root.querySelector<HTMLElement>('[data-xk-field="remember_device"] button, [data-xk-field="remember_device"] input')
    box()!.click()
    await flush()
    expect(box()!.getAttribute('aria-checked') ?? String((box() as HTMLInputElement).checked)).toBe('true')
    schema.value = { ...base, fields: base.fields.filter((field) => field.name !== 'code') } as Form
    await flush()
    expect(box()).toBeNull()
    type(mounted, 'recovery_code', 'abcd-efgh')
    mounted.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((visit.mock.calls[0]?.[1]?.data as { values: Record<string, unknown> }).values.remember_device).toBe(false)
    // Recovery mode, then a new challenge without the toggle: the code shows with its box.
    schema.value = base
    await flush()
    mounted.root.querySelector<HTMLButtonElement>('[data-xk="twofactor-toggle"]')!.click()
    await flush()
    expect(box()).toBeNull()
    schema.value = { ...base, id: 'auth.twofactor.next', fields: base.fields.filter((field) => field.name !== 'recovery_code') } as Form
    await flush()
    expect(mounted.root.querySelector('input[name="code"]')).not.toBeNull()
    expect(box()).not.toBeNull()
  })

  it.each([
    ['not rendered', { visible: false }],
    ['a hidden input', { inputType: 'hidden' }],
  ])('never offers or sends remember_device when the code field is %s (D138)', async (_, patch) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = fixture<Form>('auth/valid/twofactor-recovery-remember.json')
    const hiddenCode = {
      ...schema,
      fields: schema.fields.filter((field) => field.name !== 'recovery_code').map((field) => (field.name === 'code' ? { ...field, ...patch } : field)),
      values: { ...schema.values, remember_device: true },
    } as Form
    const page = await render({ schema: hiddenCode, xk: authXk, errors: {} })
    expect(page.root.querySelector('[data-xk-field="remember_device"]')).toBeNull()
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((visit.mock.calls[0]?.[1]?.data as { values: Record<string, unknown> }).values.remember_device).toBe(false)
  })

  it('never offers or sends remember_device on a challenge without a code field (D138)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = fixture<Form>('auth/valid/twofactor-recovery-remember.json')
    const noCode = { ...schema, fields: schema.fields.filter((field) => field.name !== 'code'), values: { ...schema.values, remember_device: true } } as Form
    const page = await render({ schema: noCode, xk: authXk, errors: {} })
    expect(page.root.querySelector('[data-xk-field="remember_device"]')).toBeNull()
    type(page, 'recovery_code', 'abcd-efgh')
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((visit.mock.calls[0]?.[1]?.data as { values: Record<string, unknown> }).values.remember_device).toBe(false)
  })

  it('shows one input at a time, sends the hidden one as "" and remember_device false in recovery mode', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: fixture<Form>('auth/valid/twofactor-recovery-remember.json'), xk: authXk, errors: {} })
    const field = (name: string) => page.root.querySelector(`[data-xk-field="${name}"]`)
    const toggle = () => page.root.querySelector<HTMLButtonElement>('[data-xk="twofactor-toggle"]')!
    expect(field('code')).not.toBeNull()
    expect(field('recovery_code')).toBeNull()
    expect(field('remember_device')).not.toBeNull()
    expect(toggle().textContent).toContain(en['auth.twofactor.use_recovery'])

    // Six large boxes; a full code submits by itself.
    expect(page.root.querySelectorAll('[data-xk="otp-input"] input[data-slot="base"]')).toHaveLength(6)
    await typeCode(page.root, '123456')
    await flush()
    expect(visit.mock.calls[0]?.[1]?.data).toEqual({ values: { code: '123456', recovery_code: '', remember_device: false } })
    visit.mockClear()
    toggle().click()
    await flush()
    expect(field('code')).toBeNull()
    expect(field('recovery_code')).not.toBeNull()
    expect(field('remember_device')).toBeNull()
    expect(toggle().textContent).toContain(en['auth.twofactor.use_code'])
    type(page, 'recovery_code', 'abcd-efgh')
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit.mock.calls[0]?.[1]?.data).toEqual({ values: { code: '', recovery_code: 'abcd-efgh', remember_device: false } })

    toggle().click()
    await flush()
    expect(field('code')).not.toBeNull()
    expect([...page.root.querySelectorAll<HTMLInputElement>('[data-xk="otp-input"] input[data-slot="base"]')].map((cell) => cell.value).join('')).toBe('')
    page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect((visit.mock.calls[1]?.[1]?.data as { values: { recovery_code: string } }).values.recovery_code).toBe('')
  })

  it('has no toggle when the server sends only the code field', async () => {
    const page = await render({ schema: fixture<Form>('auth/valid/twofactor.json'), xk: authXk, errors: {} })
    expect(page.root.querySelector('[data-xk="twofactor-toggle"]')).toBeNull()
  })
})
