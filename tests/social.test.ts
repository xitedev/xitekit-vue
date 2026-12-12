// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { authProviders, readSocialAnswer, socialView } from '../src/form/social.ts'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const xk = fixture<SharedProps>('shared-props/valid/full.json')
const login = fixture<Form>('auth/valid/login.json')

const providers = fixture<Form>('auth/valid/login-providers.json').providers!

function loginWith(list: unknown): Form {
  return { ...login, providers: list } as unknown as Form
}

const social = fixture<Form>('auth/valid/profile-social.json')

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

function profileCalls(fetch: { mock: { calls: unknown[][] } }): [string, RequestInit | undefined][] {
  return fetch.mock.calls.filter((call) => String(call[0]).startsWith('/_xk/profile/')) as [string, RequestInit | undefined][]
}

function type(root: ParentNode, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input'))
}

describe('auth.login providers', () => {
  it('keeps well-formed providers with a local href, in order', () => {
    expect(authProviders(fixture<Form>('auth/valid/login-providers.json'))).toEqual([
      { id: 'google', label: 'Continue with Google', href: '/auth/google/redirect', icon: undefined },
      { id: 'telegram', label: 'Continue with Telegram', href: '/auth/telegram/redirect', icon: undefined },
      // `i-lucide-building` is not in the built-in set: the generic mark shows instead.
      { id: 'corp-sso', label: 'Continue with Corp', href: '/auth/corp-sso/redirect', icon: undefined },
    ])
  })

  it('drops absolute, protocol-relative and script hrefs, bad or duplicate ids and missing labels', () => {
    const list = [
      { id: 'google', label: 'Google', href: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x' },
      { id: 'evil', label: 'Evil', href: '//evil.example/start' },
      { id: 'js', label: 'Js', href: 'javascript:alert(1)' },
      { id: 'Bad', label: 'Bad', href: '/auth/bad' },
      { id: 'nolabel', href: '/auth/nolabel' },
      { id: 'ok', label: 'Ok', href: '/auth/ok/redirect' },
      { id: 'ok', label: 'Ok again', href: '/auth/ok2/redirect' },
    ]
    expect(authProviders(loginWith(list))).toEqual([{ id: 'ok', label: 'Ok', href: '/auth/ok/redirect', icon: undefined }])
  })

  it('drops the hostile hrefs of the invalid fixtures (query, /_xk/, absolute, protocol-relative)', () => {
    for (const name of ['providers-href-query', 'providers-href-xk', 'providers-absolute-href', 'providers-protocol-relative']) {
      const form = fixture<Form>(`auth/invalid/${name}.json`)
      const sent = (form.providers ?? []) as { id: string; href: string }[]
      const kept = authProviders(form)
      for (const item of sent) {
        if (/[?#]/.test(item.href) || item.href.startsWith('/_xk') || !item.href.startsWith('/') || item.href.startsWith('//')) {
          expect(kept.map((provider) => provider.id), name).not.toContain(item.id)
        }
      }
      expect(kept.length, name).toBeLessThan(sent.length)
    }
    expect(authProviders(fixture<Form>('auth/invalid/providers-on-register.json'))).toEqual([])
  })

  it('shows nothing on another preset, and at most 8', () => {
    expect(authProviders({ ...loginWith(providers), preset: 'auth.register' } as Form)).toEqual([])
    const many = Array.from({ length: 10 }, (_, index) => ({ id: `p${index}`, label: `P${index}`, href: `/auth/p${index}/redirect` }))
    expect(authProviders(loginWith(many))).toHaveLength(8)
  })

  it('renders plain links with built-in brand marks and no remote image', async () => {
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/valid/login-providers.json'), xk, errors: {} }, createXitekit(), '/login')
    const links = [...mounted.root.querySelectorAll<HTMLAnchorElement>('[data-xk="auth-providers"] a')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/auth/google/redirect', '/auth/telegram/redirect', '/auth/corp-sso/redirect'])
    expect(mounted.root.querySelector('[data-xk="auth-providers"]')?.textContent).toContain(en['auth.login.or'])
    expect(links.every((link) => link.getAttribute('rel') === 'nofollow')).toBe(true)
    expect(mounted.root.querySelector('[data-xk-mark="google"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk-mark="telegram"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk="auth-providers"] img, [data-xk="auth-providers"] image')).toBeNull()
    expect(links[0]!.textContent).toContain('Continue with Google')
  })

  it('renders no provider block without providers', async () => {
    mounted = await mount(XitekitPage, { schema: login, xk, errors: {} }, createXitekit(), '/login')
    expect(mounted.root.querySelector('[data-xk="auth-providers"]')).toBeNull()
  })
})

describe('profile.social state and answers', () => {
  it('reads providers and drops actions that contradict the status', () => {
    const odd = {
      ...social,
      social: { providers: [{ id: 'google', label: 'Google', status: 'linked', actions: ['link'] }, { id: 'telegram', label: 'Telegram', status: 'unlinked', account: 'x', actions: ['unlink', 'link'] }] },
    } as unknown as Form
    expect(socialView(odd)).toEqual([
      { id: 'google', label: 'Google', status: 'linked', account: undefined, linkedAt: undefined, action: undefined },
      { id: 'telegram', label: 'Telegram', status: 'unlinked', account: undefined, linkedAt: undefined, action: 'link' },
    ])
    expect(socialView({ ...social, social: { providers: 'x' } } as unknown as Form)).toBeUndefined()
  })

  it('accepts exactly one of a local redirect or status unlinked', () => {
    expect(readSocialAnswer(fixture('auth/defs/socialResponse/valid/redirect.json'))?.type).toBe('redirect')
    expect(readSocialAnswer(fixture('auth/defs/socialResponse/valid/unlinked.json'))).toEqual({ type: 'unlinked' })
    for (const name of ['both', 'empty', 'redirect-absolute', 'redirect-fragment', 'redirect-query', 'redirect-xk', 'status-linked', 'subject']) {
      expect(readSocialAnswer(fixture(`auth/defs/socialResponse/invalid/${name}.json`)), name).toBeUndefined()
    }
    expect(readSocialAnswer({ redirect: 'https://oauth.telegram.org/auth?x=1' })).toBeUndefined()
    expect(readSocialAnswer({ redirect: '/a', status: 'unlinked' })).toBeUndefined()
    expect(readSocialAnswer({ status: 'linked' })).toBeUndefined()
  })
})

describe('profile.social hostile state', () => {
  it('hides an account that is a subject id, a URL or a token, and keeps ZWNJ in labels', () => {
    for (const name of ['profile-social-account-subject', 'profile-social-account-token', 'profile-social-account-url']) {
      const view = socialView(fixture<Form>(`auth/invalid/${name}.json`))
      expect(view?.every((provider) => provider.account === undefined), name).toBe(true)
    }
    const zwnj = { ...social, social: { providers: [{ id: 'google', label: 'گوگل\u200cها', status: 'unlinked', actions: ['link'] }] } } as unknown as Form
    expect(socialView(zwnj)?.[0]?.label).toBe('گوگل\u200cها')
    const override = { ...social, social: { providers: [{ id: 'google', label: 'Goo\u202Egle', status: 'unlinked', actions: ['link'] }] } } as unknown as Form
    expect(socialView(override)).toBeUndefined()
  })

  it('shows the invalid alert for an empty or missing state', async () => {
    mounted = await mount(XitekitPage, { schema: { ...social, social: { providers: [] } } as unknown as Form, xk, errors: {} }, createXitekit(), '/profile/social')
    expect(mounted.root.querySelector('[data-xk="social-invalid"]')).not.toBeNull()
  })

  it('uses a server icon only from the built-in set', () => {
    const list = [
      { id: 'corp', label: 'Corp', href: '/auth/corp/redirect', icon: 'i-lucide-log-in' },
      { id: 'other', label: 'Other', href: '/auth/other/redirect', icon: 'i-mdi-not-bundled-anywhere' },
      { id: 'bad', label: 'Bad', href: '/auth/bad/redirect', icon: '"><script>' },
    ]
    expect(authProviders(loginWith(list)).map((item) => item.icon)).toEqual(['i-lucide-log-in', undefined, undefined])
  })

  it('renders an HTML label as text', async () => {
    mounted = await mount(XitekitPage, { schema: loginWith([{ id: 'x', label: '<img src=x onerror=alert(1)>', href: '/auth/x/redirect' }]), xk, errors: {} }, createXitekit(), '/login')
    expect(mounted.root.querySelector('[data-xk="auth-providers"] img')).toBeNull()
    expect(mounted.root.querySelector('[data-xk="auth-providers"]')?.textContent).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('profile.social settings', () => {
  it('shows each provider with its account and one button, and no generic submit', async () => {
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    const rows = [...mounted.root.querySelectorAll('[data-xk="social-providers"] li')]
    expect(rows.map((row) => row.getAttribute('data-xk-status'))).toEqual(['linked', 'unlinked'])
    expect(rows[0]!.querySelector('[data-xk="social-account"]')?.textContent).toContain('s•••@gmail.com')
    expect(rows[1]!.textContent).toContain(en['auth.profile.social.not_linked'])
    expect(rows.map((row) => row.querySelector('[data-xk-action]')?.getAttribute('data-xk-action'))).toEqual(['unlink', 'link'])
    expect(mounted.root.querySelector('[data-xk="submit"]')).toBeNull()
  })

  it('link posts the password and the provider as JSON, then leaves with a full load to the local start endpoint', async () => {
    const fetch = vi.fn(async () => answer({ redirect: '/auth/telegram/redirect' }))
    vi.stubGlobal('fetch', fetch)
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    type(mounted.root, 'input[name="current_password"]', 'typed-secret')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-provider="telegram"] [data-xk-action="link"]')!.click()
    await flush(10)
    const [url, init] = profileCalls(fetch)[0]!
    expect(url).toBe('/_xk/profile/social/link')
    expect((init?.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect(JSON.parse(String(init?.body))).toEqual({ values: { current_password: 'typed-secret' }, provider: 'telegram' })
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="current_password"]')!.value).toBe('')
    expect(assign).toHaveBeenCalledWith('/auth/telegram/redirect')
    expect(visit).not.toHaveBeenCalled()
  })

  it('never follows an absolute redirect from a link answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ redirect: 'https://evil.example/' })))
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(assign).not.toHaveBeenCalled()
  })

  it('unlink asks first, then posts and reloads the page', async () => {
    const fetch = vi.fn(async () => answer({ status: 'unlinked' }))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="unlink"]')!.click()
    await flush(10)
    expect(profileCalls(fetch)).toHaveLength(0)
    expect(document.body.textContent).toContain(en['auth.profile.social.unlink_confirm'].replace('{provider}', 'Google'))
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(10)
    expect(profileCalls(fetch)[0]?.[0]).toBe('/_xk/profile/social/unlink')
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('offers no button the state does not list (code re-authentication fixture)', async () => {
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/valid/profile-social-code-reauth.json'), xk, errors: {} }, createXitekit(), '/profile/social')
    expect([...mounted.root.querySelectorAll('[data-xk-action]')].map((button) => button.getAttribute('data-xk-action'))).toEqual(['link'])
  })

  it('sends nothing when the confirm is cancelled, and one POST on a double click', async () => {
    const fetch = vi.fn(async () => answer({ redirect: '/auth/telegram/redirect' }))
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="unlink"]')!.click()
    await flush(5)
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')!.click()
    await flush(5)
    expect(profileCalls(fetch)).toHaveLength(0)
    const link = mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!
    link.click()
    link.click()
    await flush(10)
    link.click()
    await flush(10)
    expect(profileCalls(fetch)).toHaveLength(1)
  })

  it('does not follow an answer meant for the other action, and reloads on 403', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', vi.fn(async () => answer({ status: 'unlinked' })))
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(assign).not.toHaveBeenCalled()
    expect(visit).toHaveBeenCalledTimes(1)
    mounted.unmount()
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Forbidden.' }, 403)))
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(visit).toHaveBeenCalledTimes(2)
  })

  it('sends the code re-authentication and clears it after a refusal', async () => {
    const fetch = vi.fn(async () => answer({ message: 'Invalid.', errors: { code: ['The code is wrong.'] } }, 422))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/valid/profile-social-code-reauth.json'), xk, errors: {} }, createXitekit(), '/profile/social')
    type(mounted.root, 'input[name="code"]', '123456')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(JSON.parse(String(profileCalls(fetch)[0]![1]?.body))).toEqual({ values: { code: '123456' }, provider: 'telegram' })
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="code"]')!.value).toBe('')
    expect(mounted.root.textContent).toContain('The code is wrong.')
  })

  it('calls nothing outside /_xk/profile/', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () => answer({ redirect: '/auth/telegram/redirect' }))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: { ...social, endpoint: '/_xk/auth/social' } as Form, xk, errors: {} }, createXitekit(), '/profile/social')
    type(mounted.root, 'input[name="current_password"]', 'typed-secret')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(fetch.mock.calls.filter((call) => String(call[0]).includes('/social'))).toHaveLength(0)
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="current_password"]')!.value).toBe('')
  })

  it('counts down a 429 and sends nothing while it waits', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ message: 'Too many attempts.' }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } }))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(mounted.root.querySelector('[data-xk-action="link"]')?.getAttribute('aria-disabled')).toBe('true')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(profileCalls(fetch)).toHaveLength(1)
  })

  it('shows a wrong password under the field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Invalid.', errors: { current_password: ['The password is wrong.'] } }, 422)))
    mounted = await mount(XitekitPage, { schema: social, xk, errors: {} }, createXitekit(), '/profile/social')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-action="link"]')!.click()
    await flush(10)
    expect(mounted.root.textContent).toContain('The password is wrong.')
  })
})
