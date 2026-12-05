// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { XitekitPage, type Form, type SharedProps } from '../src/index.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D26 (rate-limited submits) and D27 (the key of the throttle message, errors
// without a field). The Inertia path is a 303 back with the message in
// `props.errors` of the next visit; a JSON client gets 429 `{message}` with
// `Retry-After`. These tests go through the real Inertia router (stubbed XHR).

type PageFixture = { component: string; url: string; props: { schema?: Form; xk: SharedProps; errors?: Record<string, string> } }

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const throttledPage = fixture<PageFixture>('page/valid/auth-login-throttled.json')
const throttleMessage = throttledPage.props.errors!.email!
const tooManyAttempts = fixture<{ message: string }>('common/defs/errorBody/valid/too-many-attempts.json')
const login = fixture<Form>('auth/valid/login.json')

let server: StubServer
let mounted: Mounted | undefined

beforeEach(() => {
  server = installInertiaServer()
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server.restore()
  useToast().clear()
})

function input(name: string): HTMLInputElement {
  const element = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
  if (!element) {
    throw new Error(`no input ${name}`)
  }
  return element
}

function type(name: string, value: string): void {
  const element = input(name)
  element.value = value
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

async function submit(): Promise<void> {
  // Dispatched directly: required inputs would block requestSubmit() in happy-dom.
  document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush(10)
}

function alertText(): string | undefined {
  return document.querySelector('[data-xk="form-alert"]')?.textContent ?? undefined
}

function paths(): string[] {
  return server.requests.map((request) => `${request.method} ${new URL(request.url, window.location.origin).pathname}`)
}

describe('every valid Xitekit page fixture with a schema', () => {
  const pages = fixtureDir<PageFixture>('page/valid').filter(([, page]) => page.props.schema !== undefined)

  it('covers the new fixtures of 0.3.0-alpha.1', () => {
    expect(pages.map(([path]) => path)).toContain('page/valid/auth-login-throttled.json')
  })

  it.each(pages)('renders %s with its errors visible and every password input empty', async (_path, page) => {
    mounted = await mount(XitekitPage, page.props, undefined, page.url)
    expect(mounted.errors).toEqual([])
    expect(mounted.warnings).toEqual([])
    expect(document.querySelector('[data-xk="unknown-kind"]')).toBeNull()
    for (const message of Object.values(page.props.errors ?? {})) {
      expect(mounted.bodyText()).toContain(message)
    }
    for (const element of document.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
      expect(element.value).toBe('')
    }
  })
})

describe('throttled Inertia submit (D26): 303 back, the message in props.errors', () => {
  it('renders page/valid/auth-login-throttled: the message under email, the email kept, the password empty', async () => {
    mounted = await mount(XitekitPage, throttledPage.props, undefined, throttledPage.url)
    expect(document.querySelector('[data-xk-field="email"]')?.textContent).toContain(throttleMessage)
    // The key names a rendered field, so the field shows it, not the alert.
    expect(document.querySelector('[data-xk="form-alert"]')).toBeNull()
    expect(input('email').value).toBe('user@example.test')
    expect(input('password').value).toBe('')
    expect(input('password').getAttribute('value') ?? '').toBe('')
  })

  it('shows the message after the 303, keeps the typed email and clears the typed password', async () => {
    server.route('POST', login.endpoint, () => ({ redirect: '/login' }))
    server.route('GET', '/login', () => ({ page: { component: 'Test', url: '/login', props: { ...throttledPage.props } } }))
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    type('email', 'typed@example.test')
    type('password', 'typed-secret')
    await submit()
    expect(paths()).toEqual(['POST /_xk/auth/login', 'GET /login'])
    // No Retry-After, no special handling: the next visit is a page with errors.
    expect(document.querySelector('[data-xk-field="email"]')?.textContent).toContain(throttleMessage)
    expect(input('email').value).toBe('typed@example.test')
    expect(input('password').value).toBe('')
    expect(document.body.innerHTML).not.toContain('typed-secret')
    expect((document.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows the message in the form alert on an auth.* preset without an email field (D27)', async () => {
    const twofactor = fixture<Form>('auth/valid/twofactor.json')
    expect(twofactor.fields.some((field) => field.name === 'email')).toBe(false)
    server.route('POST', twofactor.endpoint, () => ({ redirect: '/two-factor' }))
    server.route('GET', '/two-factor', () => ({
      page: { component: 'Test', url: '/two-factor', props: { schema: twofactor, xk: guest, errors: { email: throttleMessage } } },
    }))
    mounted = await mount(XitekitPage, { schema: twofactor, xk: guest }, undefined, '/two-factor')
    await submit()
    expect(alertText()).toContain(throttleMessage)
    expect(document.querySelector('[data-xk="form-alert"]')?.getAttribute('role')).toBe('alert')
  })

  it.each([
    ['a key that names no field', 'throttle.attempts'],
    ['a path below a field the built-in input does not show', 'username.0'],
    ['a hidden field', 'token'],
  ])('shows a throttle message under %s in the form alert (D27)', async (_name, key) => {
    const form = {
      $v: 1,
      kind: 'form',
      id: 'account.unlock',
      mode: 'page',
      endpoint: '/_xk/form/account.unlock',
      fields: [
        { type: 'text', name: 'token', inputType: 'hidden' },
        { type: 'text', name: 'username', label: 'Username' },
        { type: 'text', name: 'secret', label: 'Secret', inputType: 'password', autocomplete: 'current-password' },
      ],
      values: { token: 'synthetic-0000', username: '' },
    } as Form
    mounted = await mount(XitekitPage, { schema: form, xk: guest, errors: { [key]: 'Too many attempts. Try again later.' } }, undefined, '/unlock')
    expect(alertText()).toContain('Too many attempts. Try again later.')
  })

  it('renders a throttle message with markup as text', async () => {
    const message = '<img src=x onerror="window.__xk_pwned=1">Too many attempts.'
    mounted = await mount(XitekitPage, { ...throttledPage.props, errors: { email: message } }, undefined, '/login')
    expect(document.querySelector('[data-xk-field="email"]')?.textContent).toContain(message)
    expect(document.querySelector('img[src="x"]')).toBeNull()
    expect((window as unknown as { __xk_pwned?: number }).__xk_pwned).toBeUndefined()
  })
})

describe('429 to a submit (D26, a JSON answer the renderer tolerates)', () => {
  const answer429 = { status: 429, body: tooManyAttempts, headers: { 'Retry-After': '42' } }

  it('shows the errorBody message in the form alert, keeps the email and clears the password', async () => {
    server.route('POST', login.endpoint, () => answer429)
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    type('email', 'typed@example.test')
    type('password', 'typed-secret')
    await submit()
    expect(paths()).toEqual(['POST /_xk/auth/login'])
    expect(alertText()).toContain(tooManyAttempts.message)
    expect(document.querySelector('[data-xk="form-alert"]')?.getAttribute('data-xk-level')).toBe('error')
    expect(input('email').value).toBe('typed@example.test')
    expect(input('password').value).toBe('')
    expect(document.body.innerHTML).not.toContain('typed-secret')
    // The submit waits out Retry-After with a countdown.
    const button = document.querySelector('button[type="submit"]') as HTMLButtonElement
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.textContent).toContain('42')
  })

  it('never follows a Location on a 429 (case-protocol/invalid/too-many-requests-with-location)', async () => {
    const invalid = fixture<{ steps: { status: number; location: string }[] }>('case-protocol/invalid/too-many-requests-with-location.json')
    const step = invalid.steps[0]!
    server.route('POST', login.endpoint, () => ({ ...answer429, status: step.status, headers: { 'Retry-After': '42', Location: step.location } }))
    server.route('GET', step.location, () => ({ page: { component: 'Test', url: step.location, props: { schema: login, xk: guest } } }))
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/elsewhere')
    type('password', 'typed-secret')
    await submit()
    expect(paths()).toEqual(['POST /_xk/auth/login'])
    expect(alertText()).toContain(tooManyAttempts.message)
    expect(input('password').value).toBe('')
  })

  it.each([
    ['no body', ''],
    ['a body that is not errorBody', '<!doctype html><title>Too Many Requests</title>'],
  ])('shows the generic error for a 429 with %s and clears the password', async (_name, body) => {
    server.route('POST', login.endpoint, () => ({ status: 429, body, headers: { 'Retry-After': '1' } }))
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    type('password', 'typed-secret')
    await submit()
    expect(alertText()).toContain('Something went wrong')
    expect(alertText()).not.toContain('doctype')
    expect(input('password').value).toBe('')
  })

  it('renders a 429 message with markup as text', async () => {
    const message = '<b data-xk-injected>Too many</b> attempts.'
    server.route('POST', login.endpoint, () => ({ status: 429, body: { message }, headers: { 'Retry-After': '5' } }))
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    await submit()
    expect(alertText()).toContain(message)
    expect(document.querySelector('[data-xk-injected]')).toBeNull()
  })

  it('keeps the values of a modal form and clears its password inputs', async () => {
    const modal = {
      $v: 1,
      kind: 'form',
      id: 'account.api-key',
      mode: 'modal',
      title: 'API key',
      endpoint: '/_xk/form/account.api-key',
      fields: [
        { type: 'text', name: 'label', label: 'Label' },
        { type: 'text', name: 'password', label: 'Password', inputType: 'password', autocomplete: 'current-password' },
      ],
      values: { label: '', password: '' },
    } as Form
    server.route('POST', modal.endpoint, () => answer429)
    mounted = await mount(XitekitPage, { schema: modal, xk: guest }, undefined, '/account')
    type('label', 'Synthetic key')
    type('password', 'typed-secret')
    await submit()
    expect(alertText()).toContain(tooManyAttempts.message)
    expect(input('label').value).toBe('Synthetic key')
    expect(input('password').value).toBe('')
  })
})

describe('throttled login against the mock host (D26)', () => {
  it('shows the throttle message after the 303, keeps the email, clears the password; a JSON client gets the 429', async () => {
    const host = await import('../playground/vue-mock/inertia-mock-host.ts')
    host.resetLoginThrottle()
    // A cookie jar for the errors cookie the 303 sets for the next GET.
    let jar = ''
    server.route('POST', '/_xk/auth/login', (request) => {
      const answer = host.handleSave('POST', new URL(request.url, window.location.origin).pathname, request.body, 'en', request.headers['x-inertia'] === 'true' ? 'inertia' : 'json')!
      const cookies = answer.headers?.['Set-Cookie']
      jar = Array.isArray(cookies) ? cookies.map((cookie) => cookie.split(';')[0]).join('; ') : ''
      if (answer.status === 303) {
        return { redirect: String(answer.headers?.Location) }
      }
      return { status: answer.status, body: answer.body ?? '', headers: answer.headers as Record<string, string> }
    })
    server.route('GET', '/auth/login', (request) => {
      const url = new URL(request.url, window.location.origin)
      const path = `${url.pathname}${url.search}`
      const { flash } = host.readFlash(path, jar)
      jar = ''
      const page = host.buildPageObject(path, 'en', flash)!
      return { page: { component: page.component, url: page.url, props: page.props } }
    })
    const page = host.buildPageObject('/auth/login')!
    mounted = await mount(XitekitPage, page.props, undefined, '/auth/login')
    for (let attempt = 0; attempt < host.LOGIN_MAX_ATTEMPTS; attempt += 1) {
      type('email', 'mock@example.test')
      type('password', host.MOCK_WRONG_PASSWORD)
      await submit()
      expect(document.querySelector('[data-xk-field="email"]')?.textContent).toContain('These credentials do not match our records.')
      expect(input('password').value).toBe('')
    }
    type('password', 'typed-secret')
    await submit()
    const field = document.querySelector('[data-xk-field="email"]')?.textContent ?? ''
    expect(field).toMatch(/Too many login attempts\. Please try again in \d+ seconds\./)
    expect(input('email').value).toBe('mock@example.test')
    expect(input('password').value).toBe('')
    expect(document.body.innerHTML).not.toContain('typed-secret')
    // The JSON client path of the same endpoint: 429 with Retry-After and {message}.
    const json = host.handleSave('POST', '/_xk/auth/login', { values: { email: 'mock@example.test', password: 'x' } }, 'en', 'json')!
    expect(json.status).toBe(429)
    expect(Number(json.headers?.['Retry-After'])).toBeGreaterThanOrEqual(1)
    host.resetLoginThrottle()
  })
})
