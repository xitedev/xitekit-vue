// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { keptAnywhere, recordConsole } from './helpers/leaks.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const xk = fixture<SharedProps>('shared-props/valid/full.json')
const setup = fixture<{ setup: { secret: string; otpauthUri: string } }>('auth/defs/twoFactorResponse/valid/setup.json')
const codes = fixture<{ recoveryCodes: string[] }>('auth/defs/twoFactorResponse/valid/recovery-codes.json')

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

function answer(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

async function render(name: string): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema: fixture<Form>(`auth/valid/${name}.json`), xk, errors: {} }, createXitekit(), '/profile/two-factor')
  return mounted
}

async function typeCode(root: ParentNode, code: string): Promise<void> {
  const cells = [...root.querySelectorAll<HTMLInputElement>('[data-xk="otp-input"] input[data-slot="base"]')]
  for (const [index, digit] of [...code].entries()) {
    cells[index]!.value = digit
    cells[index]!.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(1)
  }
}

function type(root: ParentNode, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input'))
}

// The full layout's notification bell polls too: only the settings calls count.
function profileCalls(fetch: { mock: { calls: unknown[][] } }): [string, RequestInit | undefined][] {
  return fetch.mock.calls.filter((call) => String(call[0]).startsWith('/_xk/profile/')) as [string, RequestInit | undefined][]
}

function submitCode(page: Mounted): void {
  page.root.querySelector('[data-xk="twofactor-confirm"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

function click(selector: string): void {
  document.body.querySelector<HTMLButtonElement>(selector)!.click()
}

describe('profile.twofactor settings (D76)', () => {
  it('shows the state, no generic submit, and one button per listed action', async () => {
    const page = await render('profile-twofactor-enabled')
    expect(page.root.querySelector('[data-xk="twofactor-status"]')?.textContent).toContain(en['auth.profile.twofactor.enabled'])
    expect(page.root.querySelector('[data-xk="twofactor-left"]')?.textContent).toContain('7')
    expect(page.root.querySelector('[data-xk="twofactor-low"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="submit"]')).toBeNull()
    expect([...page.root.querySelectorAll('[data-xk-action]')].map((button) => button.getAttribute('data-xk-action'))).toEqual(['regenerate', 'disable'])
  })

  it('enables: posts the password as JSON, draws the QR locally, confirms the code and shows the codes once', async () => {
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => (url.endsWith('/enable') ? answer(setup) : answer(codes)))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const printed = recordConsole(vi.spyOn)
    const page = await render('profile-twofactor-disabled')
    type(page.root, 'input[name="current_password"]', 'typed-secret')
    click('[data-xk-action="enable"]')
    await flush(10)

    const [url, init] = profileCalls(fetch)[0]!
    expect(url).toBe('/_xk/profile/two-factor/enable')
    expect(init?.method).toBe('POST')
    expect((init?.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect((init?.headers as Record<string, string>)['X-Inertia']).toBeUndefined()
    expect(JSON.parse(String(init?.body))).toEqual({ values: { current_password: 'typed-secret' } })
    expect(page.root.querySelector<HTMLInputElement>('input[name="current_password"]')!.value).toBe('')

    const qr = page.root.querySelector('[data-xk="twofactor-qr"]')!
    expect(qr.tagName.toLowerCase()).toBe('svg')
    expect(qr.querySelector('path')?.getAttribute('d')).toMatch(/^M/)
    expect(page.root.querySelector('[data-xk="twofactor-setup"] img, [data-xk="twofactor-setup"] image')).toBeNull()
    expect(page.root.querySelector('[data-xk="twofactor-key"]')?.textContent).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')
    expect(page.root.textContent).toContain(en['auth.profile.twofactor.scan'])
    expect(profileCalls(fetch)).toHaveLength(1)

    // A full code confirms by itself.
    await typeCode(page.root.querySelector('[data-xk="twofactor-confirm"]')!, '123456')
    await flush(10)
    expect(profileCalls(fetch)[1]![0]).toBe('/_xk/profile/two-factor/confirm')
    expect(JSON.parse(String(profileCalls(fetch)[1]![1]?.body))).toEqual({ values: { code: '123456' } })
    expect(page.root.querySelector('[data-xk="twofactor-setup"]')).toBeNull()

    const list = document.body.querySelector('[data-xk="recovery-codes-list"]')!
    expect([...list.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual(codes.recoveryCodes)
    expect(document.body.textContent).toContain(en['auth.profile.twofactor.recovery_notice'])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    expect(document.body.querySelector('[data-xk="recovery-codes-list"]')).not.toBeNull()
    expect(visit).not.toHaveBeenCalled()
    for (const secret of [setup.setup.secret, codes.recoveryCodes[0]!]) {
      expect(keptAnywhere(secret)).toEqual([])
      expect(printed.text()).not.toContain(secret)
      expect(document.body.querySelector('[data-xk="toast"], [role="region"] li')?.textContent ?? '').not.toContain(secret)
    }

    click('[data-xk="recovery-codes-close"]')
    await flush(10)
    expect(document.body.textContent).not.toContain(codes.recoveryCodes[0])
    expect(visit).toHaveBeenCalledTimes(1)
    expect(visit.mock.calls[0]![1]).toMatchObject({ preserveState: false })
  })

  it('shows an error and no QR code when the URI secret differs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(fixture('auth/defs/twoFactorResponse/invalid/setup-secret-mismatch.json'))))
    const page = await render('profile-twofactor-disabled')
    click('[data-xk-action="enable"]')
    await flush(10)
    expect(page.root.querySelector('[data-xk="twofactor-qr"]')).toBeNull()
    expect(page.root.querySelector('[data-xk="twofactor-setup"]')).toBeNull()
    expect(page.root.textContent).toContain(en['ui.state.error'])
  })

  it('shows a wrong code under the code input, and goes back to the first step on 409', async () => {
    const fetch = vi.fn(async (url: string) => (url.endsWith('/enable') ? answer(setup) : answer({ message: 'Invalid.', errors: { code: ['The code is wrong.'] } }, 422)))
    vi.stubGlobal('fetch', fetch)
    const page = await render('profile-twofactor-disabled')
    click('[data-xk-action="enable"]')
    await flush(10)
    await typeCode(page.root.querySelector('[data-xk="twofactor-confirm"]')!, '000000')
    await flush(10)
    expect(page.root.querySelector('[data-xk="twofactor-setup"]')?.textContent).toContain('The code is wrong.')

    fetch.mockImplementation(async () => answer({ message: 'Expired.' }, 409))
    await typeCode(page.root.querySelector('[data-xk="twofactor-confirm"]')!, '111111')
    await flush(10)
    expect(page.root.querySelector('[data-xk="twofactor-setup"]')).toBeNull()
    expect(page.root.querySelector('[data-xk-action="enable"]')).not.toBeNull()
  })

  it('puts a re-authentication failure under the password field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Invalid.', errors: { current_password: ['The password is incorrect.'] } }, 422)))
    const page = await render('profile-twofactor-enabled')
    click('[data-xk-action="regenerate"]')
    await flush(10)
    expect(page.root.querySelector('[data-xk-field="current_password"]')?.textContent).toContain('The password is incorrect.')
  })

  it('asks before disabling, and reloads after', async () => {
    const fetch = vi.fn(async () => answer({ status: 'disabled' }))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render('profile-twofactor-enabled')
    click('[data-xk-action="disable"]')
    await flush(5)
    expect(profileCalls(fetch)).toEqual([])
    expect(document.body.textContent).toContain(en['auth.profile.twofactor.disable_confirm'])
    click('[data-xk="command-confirm-ok"]')
    await flush(10)
    expect(profileCalls(fetch)[0]![0]).toBe('/_xk/profile/two-factor/disable')
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('warns when few recovery codes are left', async () => {
    const schema = { ...fixture<Form>('auth/valid/profile-twofactor-enabled.json'), twoFactor: { status: 'enabled', actions: ['regenerate'], recoveryCodesLeft: 2 } } as unknown as Form
    mounted = await mount(XitekitPage, { schema, xk, errors: {} }, createXitekit(), '/profile/two-factor')
    expect(mounted.root.querySelector('[data-xk="twofactor-low"]')?.textContent).toContain(en['auth.profile.twofactor.recovery_low'])
  })

  it('sends nothing to an endpoint outside /_xk/profile/', async () => {
    const fetch = vi.fn(async () => answer(setup))
    vi.stubGlobal('fetch', fetch)
    const schema = { ...fixture<Form>('auth/valid/profile-twofactor-disabled.json'), endpoint: '/elsewhere' } as Form
    mounted = await mount(XitekitPage, { schema, xk, errors: {} }, createXitekit(), '/profile/two-factor')
    click('[data-xk-action="enable"]')
    await flush(10)
    expect(profileCalls(fetch)).toEqual([])
  })

  it('clears a one-time code typed for re-authentication, and the reload passes the leave guard', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ status: 'disabled' })))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render('profile-twofactor-code-reauth')
    type(page.root, 'input[name="code"]', '654321')
    click('[data-xk-action="disable"]')
    await flush(5)
    click('[data-xk="command-confirm-ok"]')
    await flush(10)
    expect(page.root.querySelector<HTMLInputElement>('input[name="code"]')!.value).toBe('')
    expect(visit).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).not.toContain(en['ui.state.unsaved_changes'])
  })

  it('counts down Retry-After on the confirm button after a 429', async () => {
    const fetch = vi.fn(async (url: string) => (url.endsWith('/enable') ? answer(setup) : new Response(JSON.stringify({ message: 'Too many attempts.' }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } })))
    vi.stubGlobal('fetch', fetch)
    const page = await render('profile-twofactor-disabled')
    click('[data-xk-action="enable"]')
    await flush(10)
    await typeCode(page.root.querySelector('[data-xk="twofactor-confirm"]')!, '123456')
    submitCode(page)
    await flush(10)
    const confirm = page.root.querySelector('[data-xk="twofactor-confirm-submit"]')!
    expect(confirm.getAttribute('aria-disabled')).toBe('true')
    expect(page.root.querySelector('[data-xk="twofactor-setup"]')?.textContent).toContain('Too many attempts.')
    submitCode(page)
    await flush(5)
    expect(profileCalls(fetch)).toHaveLength(2)
  })

  it('reloads with an error toast when a confirm answer cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('/enable') ? answer(setup) : answer({ recoveryCodes: [] }))))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render('profile-twofactor-disabled')
    click('[data-xk-action="enable"]')
    await flush(10)
    await typeCode(page.root.querySelector('[data-xk="twofactor-confirm"]')!, '123456')
    await flush(10)
    expect(visit).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('[data-xk="recovery-codes"]')).toBeNull()
  })

  it('drops the setup on Cancel', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(setup)))
    const page = await render('profile-twofactor-disabled')
    click('[data-xk-action="enable"]')
    await flush(10)
    click('[data-xk="twofactor-cancel"]')
    await flush(5)
    expect(page.root.querySelector('[data-xk="twofactor-qr"]')).toBeNull()
    expect(page.root.textContent).not.toContain('JBSW')
  })

  it('offers no Disable to an actor who must use two-factor', async () => {
    const page = await render('profile-twofactor-required')
    expect([...page.root.querySelectorAll('[data-xk-action]')].map((button) => button.getAttribute('data-xk-action'))).toEqual(['regenerate'])
    expect(page.root.querySelector('[data-xk="twofactor-low"]')).not.toBeNull()
  })

  it('shows the error state for a missing twoFactor state', async () => {
    const schema = { ...fixture<Form>('auth/valid/profile-twofactor-disabled.json'), twoFactor: undefined } as unknown as Form
    mounted = await mount(XitekitPage, { schema, xk, errors: {} }, createXitekit(), '/profile/two-factor')
    expect(mounted.root.querySelector('[data-xk="twofactor-invalid"], [data-xk="form-invalid"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk-action]')).toBeNull()
  })
})
