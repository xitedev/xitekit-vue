// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type Layout, type SharedProps } from '../src/index.ts'
import { browserResendTarget, isCodeSent } from '../src/form/browser.ts'
import { sensitiveNames } from '../src/form/model.ts'
import { submitIcon } from '../src/icons/defaults.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const authXk: SharedProps = {
  ...fixture<SharedProps>('shared-props/valid/auth-page.json'),
  layout: fixture<Layout>('layout/valid/auth.json'),
}

let page: Mounted
let calls: { url: string; init: RequestInit }[]
let answer: () => Promise<Response> | Response

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

async function open(change: Partial<Form> = {}, name = 'auth/valid/browser-remember.json'): Promise<void> {
  page = await mount(XitekitPage, { schema: { ...fixture<Form>(name), ...change }, xk: authXk, errors: {} }, createXitekit(), '/login/browser')
}

const resend = () => page.root.querySelector<HTMLButtonElement>('[data-xk="browser-resend"] button')!
const status = () => page.root.querySelector('[data-xk="browser-resend"] [role="status"]')!.textContent!.trim()
const code = () => page.root.querySelector<HTMLInputElement>('input[name="code"]')!

async function pass(seconds: number): Promise<void> {
  vi.advanceTimersByTime(seconds * 1000)
  await flush()
}

async function press(): Promise<void> {
  resend().click()
  await flush()
  await flush()
}

async function type(value: string): Promise<void> {
  code().value = value
  code().dispatchEvent(new Event('input'))
  await flush()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  calls = []
  answer = () => json(200, { status: 'sent' })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return await answer()
  }))
})

afterEach(() => {
  page?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  useToast().clear()
})

describe('confirmation of a new browser, auth.browser (D256)', () => {
  it('asks only the endpoint of the spec, and reads only the closed answer', () => {
    expect(browserResendTarget('/_xk/auth/browser')).toBe('/_xk/auth/browser/resend')
    for (const endpoint of ['/login', '//evil.example/_xk/auth/browser', 'https://evil.example', '/_xk/auth/browser/', undefined]) {
      expect(browserResendTarget(endpoint)).toBeUndefined()
    }
    expect(isCodeSent(fixture('auth/defs/browserResponse/valid/sent.json'))).toBe(true)
    for (const body of [null, 'sent', { status: 'held' }, { status: 'sent', mail: 'a@example.test' }]) {
      expect(isCodeSent(body)).toBe(false)
    }
  })

  it('shows the title, the fixed text, one code field for digits and letters, and the box as sent', async () => {
    await open()
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('h1, h2')?.textContent).toContain(en['auth.browser.title'])
    expect(page.root.textContent).toContain(en['auth.browser.body'])
    expect(page.root.querySelector('button[type="submit"]')?.textContent).toContain(en['auth.browser.submit'])
    expect(submitIcon(fixture<Form>('auth/valid/browser.json'))).toBe('i-lucide-shield-check')
    expect(code().getAttribute('autocomplete')).toBe('one-time-code')
    expect(code().getAttribute('inputmode')).not.toBe('numeric')
    expect(code().getAttribute('autocapitalize')).toBe('none')
    expect(page.root.querySelector('[data-xk-field="remember_device"] [role="checkbox"]')?.getAttribute('aria-checked')).toBe('true')
    expect(page.root.querySelector('[data-xk="code-resend"]')).toBeNull()
  })

  it.each(['browser-with-email', 'browser-other-endpoint', 'browser-password-code', 'browser-short-code', 'browser-trust-text', 'browser-without-code', 'browser-without-autocomplete'])(
    'shows nothing that submits for %s',
    async (name) => {
      await open({}, `auth/invalid/${name}.json`)
      expect(page.root.querySelector('[data-xk="form-invalid"]')?.getAttribute('data-xk-reason')).toBe('preset-shape')
      expect(page.root.querySelector('input, form, [data-xk="browser-resend"]')).toBeNull()
    },
  )

  it('is a page only, and its text is fixed', async () => {
    await open({ mode: 'modal' } as Partial<Form>)
    expect(page.root.querySelector('[data-xk="form-invalid"]')).not.toBeNull()
    page.unmount()
    await open({ title: 'Sent to a***@example.test', description: 'Sent to a***@example.test' })
    expect(page.root.querySelector('h1, h2')?.textContent).toContain(en['auth.browser.title'])
    expect(page.root.textContent).toContain(en['auth.browser.body'])
    expect(page.root.textContent).not.toContain('example.test')
  })

  it('asks for a code that is required', async () => {
    const fields = fixture<Form>('auth/valid/browser.json').fields.map((field) => ({ ...field, required: false }))
    await open({ fields } as Partial<Form>, 'auth/valid/browser.json')
    expect(page.root.querySelector('[data-xk="form-invalid"]')).not.toBeNull()
  })

  it('hides the boxes of a two-factor code from session replay too', async () => {
    await open({}, 'auth/valid/twofactor.json')
    expect(page.root.querySelector('[data-xk="otp-input"]')?.hasAttribute('data-private')).toBe(true)
  })

  it('never fills the code from values, and hides it from session replay', async () => {
    await open({}, 'auth/invalid/browser-code-value.json')
    expect(code().value).toBe('')
    expect(code().hasAttribute('data-private')).toBe(true)
  })

  it.each([true, false])('sends the box as the server set it (%s), and empties the code after every attempt', async (ticked) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await open({ values: { code: '', remember_device: ticked } })
    expect(sensitiveNames(fixture<Form>('auth/valid/browser.json'))).toEqual(['code'])
    await type('12345678')
    page.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const [url, options] = visit.mock.calls[0]!
    expect(url).toBe('/_xk/auth/browser')
    expect((options?.data as { values: unknown }).values).toEqual({ code: '12345678', remember_device: ticked })
    options?.onError?.({ code: en['auth.browser.invalid']! })
    options?.onFinish?.({} as never)
    await flush()
    expect(code().value).toBe('')
    expect(page.root.textContent).toContain(en['auth.browser.invalid'])
  })

  it('waits 60 seconds after the page opened and after each answer', async () => {
    await open()
    expect(resend().getAttribute('aria-disabled')).toBe('true')
    await press()
    expect(calls).toEqual([])
    await pass(59)
    await press()
    expect(calls).toEqual([])
    await pass(1)
    expect(resend().hasAttribute('aria-disabled')).toBe(false)
    expect(resend().textContent?.trim()).toBe(en['auth.browser.resend'])
    await type('1234')
    await press()
    expect(calls.map((call) => call.url)).toEqual(['/_xk/auth/browser/resend'])
    expect(calls[0]!.init.method).toBe('POST')
    expect(calls[0]!.init.body).toBeUndefined()
    expect(new Headers(calls[0]!.init.headers).get('X-Xitekit')).toBe('1')
    expect(new Headers(calls[0]!.init.headers).has('X-Inertia')).toBe(false)
    expect(code().value).toBe('')
    expect(status()).toBe(en['auth.browser.resent'])
    await press()
    expect(calls).toHaveLength(1)
    await pass(60)
    await press()
    expect(calls).toHaveLength(2)
  })

  it('claims nothing for a failure or an unknown answer, and keeps what was typed', async () => {
    await open()
    for (const reply of [() => json(500, { message: 'x' }), () => json(200, { status: 'held' })]) {
      answer = reply
      await pass(60)
      await type('1234')
      await press()
      expect(status()).toBe('')
      expect(code().value).toBe('1234')
      expect(resend().getAttribute('aria-disabled')).toBe('true')
    }
    answer = () => Promise.reject(new TypeError('offline'))
    await pass(60)
    await press()
    expect(status()).toBe('')
    expect(resend().hasAttribute('aria-disabled')).toBe(false)
    expect(calls).toHaveLength(3)
  })

  it('waits as long as a throttle says, and keeps the code when a resend fails', async () => {
    // A 419 reloads the page for a fresh token.
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await open()
    answer = () => new Response('{"message":"x"}', { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '600' } })
    await pass(60)
    await type('1234')
    await press()
    await pass(599)
    expect(resend().getAttribute('aria-disabled')).toBe('true')
    await pass(1)
    for (const reply of [() => json(419, { message: 'x' }), () => new Response(null, { status: 204 })]) {
      answer = reply
      await press()
      expect(status()).toBe('')
      expect(code().value).toBe('1234')
      await pass(60)
    }
  })

  it('stays focusable while it works, and sends the CSRF token', async () => {
    document.cookie = 'XSRF-TOKEN=token'
    let reply: (response: Response) => void = () => undefined
    answer = () => new Promise((resolve) => (reply = resolve))
    await open()
    await pass(60)
    await press()
    expect(new Headers(calls[0]!.init.headers).get('X-XSRF-TOKEN')).toBe('token')
    expect(resend().disabled).toBe(false)
    expect(resend().getAttribute('aria-disabled')).toBe('true')
    await press()
    expect(calls).toHaveLength(1)
    reply(json(200, { status: 'sent' }))
    await flush()
    document.cookie = 'XSRF-TOKEN=; max-age=0'
  })

  it('is held while the code is checked, and keeps the message of a submit that overtook it', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let reply: (response: Response) => void = () => undefined
    answer = () => new Promise((resolve) => (reply = resolve))
    await open()
    await pass(60)
    await press()
    await type('12345678')
    page.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const options = visit.mock.calls[0]![1]
    options?.onStart?.({} as never)
    await flush()
    options?.onError?.({ code: en['auth.browser.invalid']! })
    options?.onFinish?.({} as never)
    await flush()
    reply(json(200, { status: 'sent' }))
    await flush()
    await flush()
    expect(page.root.textContent).toContain(en['auth.browser.invalid'])
    expect(status()).toBe(en['auth.browser.resent'])
    await pass(60)
    page.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await type('12345678')
    page.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    visit.mock.calls.at(-1)![1]?.onStart?.({} as never)
    await flush()
    await press()
    expect(calls).toHaveLength(1)
  })

  it('reloads the page when the attempt is over', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    answer = () => json(409, { message: 'x' })
    await open()
    await type('1234')
    await pass(60)
    await press()
    expect(visit).toHaveBeenCalledOnce()
    expect(visit.mock.calls[0]![1]).toMatchObject({ replace: true, preserveState: false })
    expect(code().value).toBe('')
    await press()
    expect(calls).toHaveLength(1)
  })

  it('does not reload over a submit on its way', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let reply: (response: Response) => void = () => undefined
    answer = () => new Promise((resolve) => (reply = resolve))
    await open()
    await pass(60)
    await press()
    await type('12345678')
    page.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    visit.mock.calls[0]![1]?.onStart?.({} as never)
    await flush()
    reply(json(409, { message: 'x' }))
    await flush()
    await flush()
    expect(visit).toHaveBeenCalledOnce()
  })

  it.each([409, 200])('leaves the next page alone when a %i comes late', async (late) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let reply: (response: Response) => void = () => undefined
    answer = () => new Promise((resolve) => (reply = resolve))
    await open()
    await pass(60)
    await press()
    page.unmount()
    reply(json(late, late === 200 ? { status: 'sent' } : { message: 'x' }))
    await flush()
    expect(visit).not.toHaveBeenCalled()
  })
})
