// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type Layout, type SharedProps } from '../src/index.ts'
import { submitIcon } from '../src/icons/defaults.ts'
import { formTitle, isCodePage, isOneTimeCodeInput, sensitiveNames, submitLabel } from '../src/form/model.ts'
import { createPageTranslator } from '../src/index.ts'
import { forgetCodeTrail, lastNumberForm } from '../src/form/codeTrail.ts'
import { rendererDictionaries } from '../src/i18n/renderer.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const full = fixture<SharedProps>('shared-props/valid/full.json')
const authXk: SharedProps = {
  ...fixture<SharedProps>('shared-props/valid/auth-page.json'),
  layout: fixture<Layout>('layout/valid/auth.json'),
}

let mounted: Mounted | undefined

async function render(props: Record<string, unknown>, url = '/login/code'): Promise<Mounted> {
  mounted = await mount(XitekitPage, props, createXitekit(), url)
  return mounted
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.useRealTimers()
  forgetCodeTrail()
  useToast().clear()
})

function submit(page: Mounted): void {
  page.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

function type(page: Mounted, name: string, value: string): void {
  const input = page.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  input.value = value
  input.dispatchEvent(new Event('input'))
}

describe('phone accounts: model (D109)', () => {
  const t = createPageTranslator('en')

  it('titles and labels the code page from the auth.otp keys', () => {
    const otp = fixture<Form>('auth/valid/otp.json')
    expect(formTitle(otp, t)).toBe(en['auth.otp.title'])
    expect(submitLabel(otp, t)).toBe(en['auth.otp.submit'])
    expect(submitIcon(otp)).toBe('i-lucide-shield-check')
  })

  it('gives a phone reset request a message icon, an email one the mail icon', () => {
    expect(submitIcon(fixture<Form>('auth/valid/forgot-phone.json'))).toBe('i-lucide-message-square-text')
    expect(submitIcon(fixture<Form>('auth/valid/forgot.json'))).toBe('i-lucide-mail')
  })

  it('knows code pages: auth.otp and a reset by code, not a reset by emailed token', () => {
    expect(isCodePage(fixture<Form>('auth/valid/otp.json'))).toBe(true)
    expect(isCodePage(fixture<Form>('auth/valid/otp-sign-up-password.json'))).toBe(true)
    expect(isCodePage(fixture<Form>('auth/valid/reset-phone-code.json'))).toBe(true)
    expect(isCodePage(fixture<Form>('auth/valid/reset.json'))).toBe(false)
    expect(isCodePage(fixture<Form>('auth/valid/login-phone.json'))).toBe(false)
  })

  it('treats one-time codes as sensitive on auth and profile forms only', () => {
    expect(sensitiveNames(fixture<Form>('auth/valid/otp.json'))).toEqual(['code'])
    expect(sensitiveNames(fixture<Form>('auth/valid/otp-sign-up-password.json'))).toEqual(['code', 'password', 'password_confirmation'])
    expect(sensitiveNames(fixture<Form>('auth/valid/reset-phone-code.json'))).toEqual(['code', 'password', 'password_confirmation'])
    // An invitation code is an ordinary value (no one-time-code autocomplete).
    expect(sensitiveNames(fixture<Form>('auth/valid/register-invitation-code.json'))).not.toContain('code')
    const code = { type: 'text', name: 'code', autocomplete: 'one-time-code' } as const
    expect(isOneTimeCodeInput({ preset: 'profile.edit' }, code)).toBe(true)
    expect(isOneTimeCodeInput({}, code)).toBe(false)
    expect(isOneTimeCodeInput({ preset: 'auth.otp' }, { type: 'text', name: 'code' })).toBe(true)
    expect(isOneTimeCodeInput({ preset: 'auth.otp' }, { type: 'text', name: 'other' })).toBe(false)
  })
})

describe('phone forms (D109)', () => {
  it.each(['login-phone', 'login-phone-code', 'register-phone', 'forgot-phone'])('labels the number with auth.field.phone on %s', async (name) => {
    const page = await render({ schema: fixture<Form>(`auth/valid/${name}.json`), xk: authXk, errors: {} }, '/login')
    expect(page.errors).toEqual([])
    const field = page.root.querySelector('[data-xk-field="phone"]')!
    expect(field.textContent).toContain(en['auth.field.phone'])
    expect(page.root.querySelector('input[type="tel"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk-field="email"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="code-resend"]')).toBeNull()
  })

  it('shows a throttle message under phone (page/valid/auth-login-phone-throttled.json)', async () => {
    const { props } = fixture<{ props: { schema: Form; xk: SharedProps; errors: Record<string, string> } }>('page/valid/auth-login-phone-throttled.json')
    const page = await render(props, '/login')
    expect(page.root.querySelector('[data-xk-field="phone"]')?.textContent).toContain(props.errors.phone!)
  })
})

describe('code page auth.otp (D109)', () => {
  it('renders one wide one-time-code input with the auth.otp title and submit', async () => {
    const page = await render({ schema: fixture<Form>('auth/valid/otp.json'), xk: authXk, errors: {} })
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('h1, h2')?.textContent).toContain(en['auth.otp.title'])
    expect(page.root.querySelector('button[type="submit"]')?.textContent).toContain(en['auth.otp.submit'])
    const input = page.root.querySelector<HTMLInputElement>('input[name="code"]')!
    expect(input.getAttribute('autocomplete')).toBe('one-time-code')
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('maxlength')).toBe('8')
    expect(page.root.querySelector('[data-xk="otp-input"]')).toBeNull()
    // No identifier and no "characters left" hint on the code.
    expect(page.root.querySelector('input[type="tel"]')).toBeNull()
    expect(page.root.textContent).not.toContain('left')
  })

  it('posts the code, then forgets it whatever the answer', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: fixture<Form>('auth/valid/otp-sign-up-password.json'), xk: authXk, errors: {} })
    type(page, 'code', '12345678')
    type(page, 'password', 'correct horse')
    type(page, 'password_confirmation', 'correct horse')
    await flush()
    submit(page)
    await flush()
    const call = visit.mock.calls[0]!
    expect(call[0]).toBe('/_xk/auth/code')
    expect(call[1]?.data).toEqual({ values: { code: '12345678', password: 'correct horse', password_confirmation: 'correct horse' } })
    // A failed submit comes back with an error: the code is cleared like a password.
    call[1]?.onError?.({ code: en['auth.otp.invalid']! })
    call[1]?.onFinish?.({} as never)
    await flush()
    expect(page.root.querySelector<HTMLInputElement>('input[name="code"]')!.value).toBe('')
    expect(page.root.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('')
  })

  it('never shows a code the server echoed', async () => {
    const schema = { ...fixture<Form>('auth/valid/otp.json'), values: { code: '424242' } }
    const page = await render({ schema, xk: authXk, errors: {} })
    expect(page.root.querySelector<HTMLInputElement>('input[name="code"]')!.value).toBe('')
    expect(page.root.innerHTML).not.toContain('424242')
  })

  it('shows auth.otp.invalid under code (page/valid/auth-otp-errors.json)', async () => {
    const { props } = fixture<{ props: { schema: Form; xk: SharedProps; errors: Record<string, string> } }>('page/valid/auth-otp-errors.json')
    const page = await render(props)
    expect(page.root.querySelector('[data-xk-field="code"]')?.textContent).toContain(en['auth.otp.invalid'])
  })

  it('offers "Send a new code" after 60 s of wall time, visiting the number form shown last', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let page = await render({ schema: fixture<Form>('auth/valid/login-phone-code.json'), xk: authXk, errors: {} }, '/login/code')
    expect(lastNumberForm()).toBe('/login/code')
    page.unmount()
    window.history.replaceState(null, '', '/login/code/enter')
    page = await render({ schema: fixture<Form>('auth/valid/otp.json'), xk: authXk, errors: {} }, '/login/code/enter')
    const resend = () => page.root.querySelector('[data-xk="code-resend"]')!
    expect(resend().textContent).toContain('Send a new code in 60 s')
    expect(resend().querySelector('button')).toBeNull()
    expect(resend().querySelector('[role="status"]')!.textContent!.trim()).toBe('')
    // The tab sleeps (no ticks) while the user reads the message: wall time still counts.
    vi.setSystemTime(Date.now() + 45_000)
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(resend().textContent).toContain('in 15 s')
    // Shown again (an error answer), the wait goes on instead of restarting.
    page.unmount()
    page = await render({ schema: fixture<Form>('auth/valid/otp.json'), xk: authXk, errors: {} }, '/login/code/enter')
    expect(resend().textContent).toContain('in 15 s')
    vi.advanceTimersByTime(15_000)
    await flush()
    const button = resend().querySelector<HTMLButtonElement>('button')!
    expect(button.textContent?.trim()).toBe('Send a new code')
    expect(resend().querySelector('[role="status"]')!.textContent).toContain('Send a new code')
    button.click()
    expect(visit).toHaveBeenCalledWith('/login/code')
  })

  it('prefers a local page back link, and shows nothing without a known number form', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let page = await render({ schema: fixture<Form>('auth/valid/reset-phone-code.json'), xk: authXk, errors: {} }, '/reset-password/code')
    expect(page.root.querySelector('[data-xk="code-resend"]')).toBeNull()
    for (const href of ['https://evil.example/forgot', '//evil.example', 'javascript:alert(1)']) {
      page.unmount()
      page = await render({ schema: { ...fixture<Form>('auth/valid/reset-phone-code.json'), page: { back: { href } } }, xk: authXk, errors: {} }, '/reset-password/code')
      expect(page.root.querySelector('[data-xk="code-resend"]')).toBeNull()
    }
    page.unmount()
    const schema = { ...fixture<Form>('auth/valid/reset-phone-code.json'), page: { back: { href: '/forgot-password/phone' } } }
    page = await render({ schema, xk: authXk, errors: {} }, '/reset-password/code')
    // The reset page is not focused on load (only auth.otp is).
    expect(page.root.querySelector<HTMLInputElement>('input[name="code"]')!.hasAttribute('autofocus')).toBe(false)
    vi.advanceTimersByTime(60_000)
    await flush()
    page.root.querySelector<HTMLButtonElement>('[data-xk="code-resend"] button')!.click()
    expect(visit).toHaveBeenCalledWith('/forgot-password/phone')
  })

  it('empties the six code boxes of a failed two-factor challenge and keeps the recovery toggle', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render({ schema: fixture<Form>('auth/valid/twofactor-recovery-remember.json'), xk: authXk, errors: {} })
    const cells = () => [...page.root.querySelectorAll<HTMLInputElement>('[data-xk="otp-input"] input[data-slot="base"]')]
    for (const [index, digit] of [...'123456'].entries()) {
      cells()[index]!.value = digit
      cells()[index]!.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(1)
    }
    await flush()
    const call = visit.mock.calls[0]!
    expect((call[1]?.data as { values: { code: string } }).values.code).toBe('123456')
    call[1]?.onError?.({ code: 'Invalid code.' })
    call[1]?.onFinish?.({} as never)
    await flush()
    expect(cells().map((cell) => cell.value).join('')).toBe('')
    page.root.querySelector<HTMLButtonElement>('[data-xk="twofactor-toggle"]')!.click()
    await flush()
    expect(page.root.querySelector('input[name="recovery_code"]')).not.toBeNull()
  })

  it('never pre-fills a one-time code on a profile form', async () => {
    const schema = fixture<Form>('auth/invalid/profile-edit-phone-code-value.json')
    const page = await render({ schema, xk: full, errors: {} }, '/profile')
    const code = page.root.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]')
    expect(code).not.toBeNull()
    expect(code!.value).toBe('')
  })

  it('has the resend keys in en, uk and ru', () => {
    for (const locale of ['en', 'uk', 'ru']) {
      expect(rendererDictionaries[locale]?.['ui.otp.resend']).toBeTruthy()
      expect(rendererDictionaries[locale]?.['ui.otp.resend_in']).toContain('{seconds}')
    }
  })

  it('uses the six-box input only for the two-factor challenge', async () => {
    const page = await render({ schema: fixture<Form>('auth/valid/twofactor.json'), xk: authXk, errors: {} })
    expect(page.root.querySelector('[data-xk="otp-input"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="code-resend"]')).toBeNull()
  })
})
