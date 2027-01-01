// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatRelative } from '../src/datetime.ts'
import { isOneTimeCodeInput } from '../src/form/model.ts'
import { resetPasswordConfirmation, setPasswordConfirmer } from '../src/passwordConfirm.ts'
import { isSessionsEnded, sessionsTarget, sessionsView } from '../src/form/sessions.ts'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
// Without the fixture's own notice, so a toast here is the page's.
const xk = { ...fixture<SharedProps>('shared-props/valid/full.json'), notify: undefined } as SharedProps
const sessions = fixture<Form>('auth/valid/profile-sessions.json')
const codeReauth = fixture<Form>('auth/valid/profile-sessions-code-reauth.json')
const signinReauth = fixture<Form>('auth/valid/profile-sessions-signin-reauth.json')
const more = fixture<Form>('auth/valid/profile-sessions-more.json')
const remembered = fixture<Form>('auth/valid/profile-sessions-remembered.json')
const PHONE = 'Zk3fHd6sQe1UuXo5Mg0NvB'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
  resetPasswordConfirmation()
})

function answer(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

function stub(respond: () => Response | Promise<Response>) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => (String(url).startsWith('/_xk/profile/') ? respond() : answer({})))
  vi.stubGlobal('fetch', fetch)
  const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
  return { visit, sent: () => fetch.mock.calls.filter(([url]) => String(url).startsWith('/_xk/profile/')) }
}

async function open(schema: Form = sessions, xitekit = createXitekit()): Promise<HTMLElement> {
  mounted = await mount(XitekitPage, { schema, xk, errors: {} }, xitekit, '/profile/sessions')
  await flush()
  return mounted.root
}

async function click(root: ParentNode, selector: string): Promise<void> {
  root.querySelector<HTMLElement>(selector)!.click()
  await flush(10)
}

const field = (name = 'current_password') => document.body.querySelector<HTMLInputElement>(`input[name="${name}"]`)

function type(value: string): void {
  const input = field()!
  input.value = value
  input.dispatchEvent(new Event('input'))
}

const alertText = () => document.body.querySelector('[data-xk="sessions-dialog-alert"]')?.textContent

function changed(change: (state: Record<string, unknown> & { items: Record<string, unknown>[] }) => void): Form {
  const form = structuredClone(sessions) as unknown as { sessions: Record<string, unknown> & { items: Record<string, unknown>[] } }
  change(form.sessions)
  return form as unknown as Form
}

describe('profile.sessions state', () => {
  it('reads the valid fixtures', () => {
    const view = sessionsView(sessions)!
    expect(view.items.map((item) => [item.current, item.browser, item.device])).toEqual([
      [true, 'Chrome', 'desktop'],
      [false, 'Samsung Internet', 'phone'],
      [false, undefined, 'unknown'],
    ])
    expect(view.accessHref).toBe('/profile/mcp')
    expect(sessionsView(codeReauth)?.reauth).toBe('code')
    expect(sessionsView(signinReauth)?.reauth).toBe('signin')
    expect(sessionsView(more)?.items).toHaveLength(50)
    expect(sessionsView(more)?.more).toBeGreaterThan(0)
  })

  it.each([
    'user-agent-as-browser',
    'address-name',
    'signin-with-field',
    'session-id',
    'id-integer',
    'reauth-without-field',
    'auth-endpoint',
    'user-agent',
    'without-reauth',
    'unknown-action',
    'above-max',
    'no-current',
    'current-with-end',
    'duplicate-id',
    'without-end-others',
    'without-state',
    'two-current',
    'device-unknown-value',
    'current-not-first',
    'unknown-key',
    'access-href-absolute',
    'more-below-limit',
    'id-session-length',
    'other-without-end',
    'remembered-flag',
    'remembered-date',
  ])('refuses the invalid fixture %s', (name) => {
    expect(sessionsView(fixture<Form>(`auth/invalid/profile-sessions-${name}.json`))).toBeUndefined()
  })

  it.each([
    ['a place with a bidi override', (state) => (state.items[0]!.place = 'Kyiv\u202egnp')],
    ['a place that is no text', (state) => (state.items[0]!.place = { text: 'Kyiv' })],
    ['a null address', (state) => (state.items[0]!.address = null)],
    ['a time that is no date', (state) => (state.items[0]!.lastActiveAt = '2027-13-01T12:00:00Z')],
    ['a place over 80 characters', (state) => (state.items[0]!.place = 'x'.repeat(81))],
    ['a blank place', (state) => (state.items[0]!.place = '  ')],
    ['an address with a port', (state) => (state.items[0]!.address = '203.0.113.24:443')],
    ['a browser with a version', (state) => (state.items[0]!.client = { browser: 'Chrome 120', device: 'desktop' })],
    ['a count of none left out', (state) => (state.more = 0)],
    ['a count as text', (state) => (state.more = '3')],
    ['no items', (state) => (state.items = [])],
    ['a protocol-relative access link', (state) => (state.accessHref = '//evil.example/x')],
  ] as [string, Parameters<typeof changed>[0]][])('refuses %s', (_, change) => {
    expect(sessionsView(changed(change))).toBeUndefined()
  })

  it('counts an emoji in a place as one character', () => {
    expect(sessionsView(changed((state) => (state.items[0]!.place = `${'x'.repeat(78)}🇺🇦`)))).toBeDefined()
  })

  it('refuses a form with both re-authentication fields', () => {
    expect(sessionsView({ ...sessions, fields: [...sessions.fields, ...codeReauth.fields] } as Form)).toBeUndefined()
  })

  it('computes targets only under /_xk/profile/', () => {
    expect(sessionsTarget('/_xk/profile/sessions')).toBe('/_xk/profile/sessions/end-others')
    expect(sessionsTarget('/_xk/profile/sessions', PHONE)).toBe(`/_xk/profile/sessions/${PHONE}/end`)
    expect(sessionsTarget('/_xk/auth/sessions', PHONE)).toBeUndefined()
    for (const endpoint of ['/_xk/profile', '/_xk/profile/sessions/', '/_xk/profile/Sessions', '/_xk/profile/../auth/x', '/_xk/profilex/s', '//evil.example/_xk/profile/s', undefined]) {
      expect(sessionsTarget(endpoint, PHONE), String(endpoint)).toBeUndefined()
    }
    for (const id of ['.', '..', '%2e', '']) {
      expect(sessionsTarget('/_xk/profile/sessions', id), id).toBeUndefined()
    }
    expect(sessionsTarget('https://evil.example/_xk/profile/sessions', PHONE)).toBeUndefined()
  })

  it('reads only the closed answer', () => {
    expect(isSessionsEnded(fixture('auth/defs/sessionsResponse/valid/ended.json'))).toBe(true)
    expect(isSessionsEnded(fixture('auth/defs/sessionsResponse/invalid/count.json'))).toBe(false)
    expect(isSessionsEnded(fixture('auth/defs/sessionsResponse/invalid/other-status.json'))).toBe(false)
    expect(isSessionsEnded(null)).toBe(false)
  })
})

describe('relative times', () => {
  it('counts whole units and never looks ahead', () => {
    const now = Date.parse('2027-01-01T12:00:00Z')
    const ago = (value: string, locale = 'en') => formatRelative(new Date(value), now, locale)
    expect(ago('2027-01-01T11:59:30Z')).toBe('now')
    expect(ago('2027-01-01T12:03:00Z')).toBe('now')
    expect(ago('2027-01-01T11:00:01Z')).toBe('59 minutes ago')
    expect(ago('2026-12-30T13:00:00Z')).toBe('1 day ago')
    expect(ago('2025-12-30T12:00:00Z')).toBe('1 year ago')
    expect(ago('2027-01-01T10:00:00Z', 'not_a_tag')).toBe('2 hours ago')
    expect(ago('2027-01-01T10:00:00Z', 'uk')).toBe('2 години тому')
  })
})

describe('profile.sessions page', () => {
  it('lists the sign-ins as plain text, the current one without a button', async () => {
    const root = await open()
    const rows = [...root.querySelectorAll('[data-xk="session"]')]
    expect(rows).toHaveLength(3)
    expect(root.textContent).toContain(en['auth.profile.sessions.body'])
    expect(rows[0]!.textContent).toContain('Chrome on macOS')
    expect(rows[0]!.textContent).toContain(en['auth.profile.sessions.current'])
    expect(rows[0]!.textContent).toMatch(/203\.0\.113\.24\s*·\s*Kyiv, Ukraine/)
    expect(rows[0]!.querySelector('button')).toBeNull()
    expect(rows[1]!.textContent).not.toContain(en['auth.profile.sessions.current'])
    expect(rows[1]!.querySelector('[data-xk-action="end"]')?.getAttribute('aria-label')).toMatch(/Samsung Internet on Android \(\u20662001:db8::7\u2069 · Last active: .*2027/)
    expect(rows[2]!.textContent).toContain(en['auth.profile.sessions.unknown_browser'])
    expect(rows[2]!.textContent).not.toContain(en['auth.profile.sessions.signed_in'])
    expect(rows.some((row) => row.querySelector('a') !== null)).toBe(false)
    const time = rows[0]!.querySelector('[data-xk="session-last-active"]')!
    expect(time.getAttribute('datetime')).toBe('2027-01-01T12:00:00Z')
    expect(time.getAttribute('tabindex')).toBe('0')
    expect(root.textContent).toContain(en['auth.profile.sessions.not_ended'])
    expect(root.querySelector('[data-xk="sessions-access"]')?.getAttribute('href')).toBe('/profile/mcp')
    expect(root.querySelector('[data-xk="submit"]')).toBeNull()
    expect(field()).toBeNull()
  })

  it('shows the exact time on focus', async () => {
    const root = await open()
    root.querySelector<HTMLElement>('[data-xk="session-signed-in"]')!.focus()
    await flush(10)
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toMatch(/2027/)
  })

  it('says until when a browser is remembered', async () => {
    const root = await open(remembered)
    const rows = [...root.querySelectorAll('[data-xk="session"]')]
    const states = (remembered as unknown as { sessions: { items: { rememberedUntil?: string }[] } }).sessions.items
    expect(states.some((item) => item.rememberedUntil !== undefined) && states.some((item) => item.rememberedUntil === undefined)).toBe(true)
    for (const [index, item] of states.entries()) {
      const line = rows[index]!.querySelector('[data-xk="session-remembered"]')?.textContent
      if (item.rememberedUntil === undefined) {
        expect(line).toBeUndefined()
      } else {
        expect(line).toContain('Remembered until')
        expect(line).toContain(item.rememberedUntil.slice(0, 4))
      }
    }
  })

  it('offers "everywhere else" when this browser is the only one listed', async () => {
    const root = await open(changed((state) => (state.items = state.items.slice(0, 1))))
    expect([...root.querySelectorAll('[data-xk-action]')].map((button) => button.getAttribute('data-xk-action'))).toEqual(['end-others'])
  })

  it('shows markup in a place as text', async () => {
    const root = await open(changed((state) => (state.items[0]!.place = '<img src=x onerror=alert(1)>')))
    expect(root.querySelector('[data-xk="session"] img')).toBeNull()
    expect(root.querySelector('[data-xk="session-location"]')?.textContent).toContain('<img')
  })

  it.each(['password-value', 'code-value'])('never shows or sends a prefilled secret (%s)', async (name) => {
    const form = fixture<Form>(`auth/invalid/profile-sessions-${name}.json`)
    const secret = Object.values(form.values ?? {}).find((value) => value !== '')
    expect(secret).toBeTruthy()
    const { sent } = stub(() => answer({ status: 'ended' }))
    const root = await open(form)
    await click(root, '[data-xk-action="end-others"]')
    expect([...document.body.querySelectorAll('input')].some((input) => input.value === secret)).toBe(false)
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(sent()).toHaveLength(0)
  })

  it('draws no list for the state on another preset', async () => {
    const root = await open(fixture<Form>('auth/invalid/profile-sessions-on-other-preset.json'))
    expect(root.querySelector('[data-xk="sessions"], [data-xk="session"]')).toBeNull()
  })

  it('shows one of browser and system alone', async () => {
    const root = await open(changed((state) => (state.items[1]!.client = { system: 'Android', device: 'phone' })))
    expect(root.querySelectorAll('[data-xk="session-client"]')[1]!.textContent).toBe('Android')
  })

  it('says how many are not shown, and has no access link without one', async () => {
    const root = await open(more)
    expect(root.querySelector('[data-xk="sessions-more"]')?.textContent).toContain(String(sessionsView(more)!.more))
    expect(root.querySelector('[data-xk="sessions-access"]')).toBeNull()
  })

  it('shows an error and no buttons for a state it cannot trust', async () => {
    const root = await open(fixture<Form>('auth/invalid/profile-sessions-two-current.json'))
    expect(root.querySelector('[data-xk="sessions-invalid"]')).not.toBeNull()
    expect(root.querySelector('[data-xk="session"], [data-xk-action]')).toBeNull()
  })

  it('ends one sign-in with the password, says so and reloads', async () => {
    const { sent, visit } = stub(() => answer({ status: 'ended' }))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    expect(sent()).toHaveLength(0)
    expect(document.body.textContent).toContain(en['auth.profile.sessions.end_confirm'].replace('{client}', 'Samsung Internet on Android'))
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toContain('2001:db8::7')
    expect(document.activeElement).toBe(field())
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(sent()).toHaveLength(1)
    const [url, init] = sent()[0]!
    expect(url).toBe(`/_xk/profile/sessions/${PHONE}/end`)
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('X-Xitekit')).toBe('1')
    expect(JSON.parse(String(init?.body))).toEqual({ values: { current_password: 'typed-secret' } })
    expect(useToast().toasts.value.map((toast) => toast.title)).toEqual([en['auth.profile.sessions.ended'].replace('{client}', 'Samsung Internet on Android')])
    expect(visit).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('[data-xk="sessions-dialog"]')).toBeNull()
  })

  it('ends every other one', async () => {
    const { sent, visit } = stub(() => answer({ status: 'ended' }))
    const root = await open()
    await click(root, '[data-xk-action="end-others"]')
    expect(document.body.textContent).toContain(en['auth.profile.sessions.end_others_confirm'])
    type('typed-secret')
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flush(10)
    expect(sent().map(([url]) => url)).toEqual(['/_xk/profile/sessions/end-others'])
    expect(useToast().toasts.value.map((toast) => toast.title)).toEqual([en['auth.profile.sessions.ended_others']])
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('posts nothing without the password', async () => {
    const { sent } = stub(() => answer({ status: 'ended' }))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(sent()).toHaveLength(0)
    expect(document.body.querySelector('[data-xk="sessions-dialog"]')?.textContent).toContain(en['ui.form.required'])
  })

  it('shows a wrong password under the field, clears it, and keeps nothing for the next dialog', async () => {
    const { visit } = stub(() => answer({ message: 'Invalid.', errors: { current_password: ['The password is wrong.'] } }, 422))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(document.body.textContent).toContain('The password is wrong.')
    expect(alertText()).toBeUndefined()
    expect(field()!.value).toBe('')
    expect(visit).not.toHaveBeenCalled()
    type('typed-again')
    await click(document.body, '[data-xk="sessions-dialog-cancel"]')
    await click(root, '[data-xk-action="end-others"]')
    expect(field()!.value).toBe('')
    expect(document.body.textContent).not.toContain('The password is wrong.')
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('offline'))],
    ['a server error', () => answer({ message: 'x' }, 500)],
  ])('clears the password after %s and ends nothing', async (_, respond) => {
    const { visit } = stub(respond)
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(field()!.value).toBe('')
    expect(visit).not.toHaveBeenCalled()
    expect(useToast().toasts.value.some((toast) => toast.color === 'success')).toBe(false)
  })

  it('sends the code of an actor with two-factor and clears it', async () => {
    const { sent } = stub(() => answer({ message: 'Invalid.', errors: { code: ['The code is wrong.'] } }, 422))
    const root = await open(codeReauth)
    await click(root, '[data-xk-action="end-others"]')
    expect(field()).toBeNull()
    const codeValue = () => [...document.body.querySelectorAll<HTMLInputElement>('[data-xk="sessions-reauth"] input')].map((input) => input.value).join('')
    const input = document.body.querySelector<HTMLInputElement>('[data-xk="sessions-reauth"] input')!
    input.value = '123456'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(codeValue()).toContain('123456')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(JSON.parse(String(sent()[0]![1]?.body))).toEqual({ values: { code: '123456' } })
    expect(document.body.textContent).toContain('The code is wrong.')
    expect(codeValue()).toBe('')
    expect(isOneTimeCodeInput(codeReauth, codeReauth.fields[0]!)).toBe(true)
  })

  it.each([401, 419] as const)('hands a %i over to session expiry', async (status) => {
    const onSessionExpired = vi.fn()
    const { visit } = stub(() => answer({ message: 'x' }, status))
    const root = await open(sessions, createXitekit({ onSessionExpired }))
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(onSessionExpired).toHaveBeenCalledWith(status)
    expect(visit).not.toHaveBeenCalled()
    expect(field()!.value).toBe('')
  })

  it('claims nothing and clears the password when a D253 confirmation is refused', async () => {
    const { sent, visit } = stub(() => answer({ message: 'Confirm.' }, 423, { 'X-Xitekit-Confirm': 'password' }))
    const root = await open()
    setPasswordConfirmer({ open: () => Promise.resolve({ type: 'refused' }), end: () => undefined })
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(sent()).toHaveLength(1)
    expect(visit).not.toHaveBeenCalled()
    expect(field()!.value).toBe('')
  })

  it('shows a 422 without a usable error, and one under an unknown key, in the dialog', async () => {
    const answers = [answer({ message: 'x' }, 422), answer({ message: 'x', errors: { other: ['Not now.'] } }, 422)]
    stub(() => answers.shift()!)
    const root = await open(signinReauth)
    await click(root, '[data-xk-action="end"]')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(alertText()).toBeTruthy()
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(alertText()).toContain('Not now.')
  })

  it('does not reload the page the user went to meanwhile', async () => {
    let release: (value: Response) => void = () => undefined
    const { visit } = stub(() => new Promise<Response>((resolve) => (release = resolve)))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    mounted!.unmount()
    mounted = undefined
    release(answer({ status: 'ended' }))
    await flush(10)
    expect(visit).not.toHaveBeenCalled()
  })

  it('asks only for the field it shows', async () => {
    const { sent } = stub(() => answer({ status: 'ended' }))
    const hidden = { ...codeReauth.fields[0]!, visible: false }
    const root = await open({ ...signinReauth, fields: [hidden] } as Form)
    await click(root, '[data-xk-action="end"]')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(JSON.parse(String(sent()[0]![1]?.body))).toEqual({ values: {} })
  })

  it('has no field for a provider sign-in and shows the message to sign in again', async () => {
    const { sent } = stub(() => answer({ message: 'Invalid.', errors: { reauth: [en['auth.profile.sessions.signin_again']] } }, 422))
    const root = await open(signinReauth)
    await click(root, '[data-xk-action="end"]')
    expect(document.body.querySelector('[data-xk="sessions-dialog"] input')).toBeNull()
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(JSON.parse(String(sent()[0]![1]?.body))).toEqual({ values: {} })
    expect(alertText()).toContain(en['auth.profile.sessions.signin_again'])
  })

  it.each([403, 404])('reloads after a %i', async (status) => {
    const { visit } = stub(() => answer({ message: 'x' }, status))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(visit).toHaveBeenCalledTimes(1)
    expect(useToast().toasts.value.some((toast) => toast.color === 'success')).toBe(false)
  })

  it.each([
    ['an open object', () => answer({ status: 'ended', count: 2 })],
    ['a 204', () => new Response(null, { status: 204 })],
    ['a 200 that is no JSON', () => new Response('<html></html>', { status: 200 })],
  ])('claims nothing for %s, and reloads', async (_, respond) => {
    const { visit } = stub(respond)
    const root = await open()
    await click(root, '[data-xk-action="end-others"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(useToast().toasts.value.map((toast) => toast.title)).toEqual([en['ui.state.error']])
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('waits out a 429 on both actions', async () => {
    const { sent } = stub(() => answer({ message: 'Too many attempts.' }, 429, { 'Retry-After': '30' }))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    expect(alertText()).toContain('Too many attempts.')
    expect(field()!.value).toBe('')
    await click(document.body, '[data-xk="sessions-dialog-cancel"]')
    await click(root, '[data-xk-action="end-others"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    expect(sent()).toHaveLength(1)
    expect(field()!.value).toBe('')
    expect(alertText()).toMatch(/\b(?:29|30)\b/)
  })

  it('sends one call while one is on its way', async () => {
    let release: (value: Response) => void = () => undefined
    const { sent } = stub(() => new Promise<Response>((resolve) => (release = resolve)))
    const root = await open()
    await click(root, '[data-xk-action="end"]')
    type('typed-secret')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    await click(document.body, '[data-xk="sessions-dialog-submit"]')
    await click(document.body, '[data-xk="sessions-dialog-cancel"]')
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flush()
    expect(sent()).toHaveLength(1)
    expect(document.body.querySelector('[data-xk="sessions-dialog"]')).not.toBeNull()
    release(answer({ status: 'ended' }))
    await flush(10)
    expect(document.body.querySelector('[data-xk="sessions-dialog"]')).toBeNull()
  })
})
