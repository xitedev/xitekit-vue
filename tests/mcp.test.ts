// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { consentRedirect, consentView, readConsentAnswer } from '../src/form/consent.ts'
import { levelChoices, mcpTarget, mcpView, readMcpAnswer, type McpCall } from '../src/form/mcp.ts'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const en = dictionary('en')
const xk = fixture<SharedProps>('shared-props/valid/full.json')
const consent = fixture<Form>('auth/valid/consent.json')
const consentCode = fixture<Form>('auth/valid/consent-code-reauth.json')
const consentLoopback = fixture<Form>('auth/valid/consent-read-loopback.json')
const profile = fixture<Form>('auth/valid/profile-mcp.json')
const SECRET = 'xkmcp_pat_Ab12x9Fq3LmN0pQrS7tUvWyZ2aBcDeFgHiJkLmNoPqRsTuV'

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

function calls(fetch: { mock: { calls: unknown[][] } }, prefix: string): [string, RequestInit | undefined][] {
  return fetch.mock.calls.filter((call) => String(call[0]).startsWith(prefix)) as [string, RequestInit | undefined][]
}

function body(call: [string, RequestInit | undefined] | undefined): unknown {
  return JSON.parse(String(call?.[1]?.body))
}

function type(root: ParentNode, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input'))
}

function click(root: ParentNode, selector: string): void {
  root.querySelector<HTMLElement>(selector)!.click()
}

function chooseRadio(root: ParentNode, value: string): void {
  const radio = root.querySelector<HTMLElement>(`[role="radio"][value="${value}"], button[value="${value}"]`)!
  radio.click()
}

describe('auth.consent state', () => {
  it('reads the valid fixtures', () => {
    const view = consentView(consent)!
    expect(view.client).toEqual({ name: 'Acme Assistant', clientHost: 'agent.example.com', verified: true })
    expect(view.requested).toBe('write')
    expect(view.levels.map((level) => level.allowed)).toEqual([true, true, false])
    expect(consentView(consentCode)?.reauth).toEqual(['write', 'full'])
    const loopback = consentView(consentLoopback)!
    expect(loopback.loopback).toBe(true)
    expect(loopback.client.verified).toBe(false)
  })

  it('refuses every hostile state fixture (fail closed: no decision offered)', () => {
    for (const name of [
      'consent-client-name-bidi',
      'consent-loopback-only-public-host',
      'consent-oauth-state',
      'consent-on-profile-preset',
      'consent-read-not-allowed',
      'consent-redirect-host-port',
      'consent-redirect-uri',
      'consent-requested-not-allowed',
      'consent-short-request',
      'consent-unicode-host',
      'consent-without-reauth',
      'consent-without-state',
      'consent-profile-endpoint',
    ]) {
      expect(consentView(fixture<Form>(`auth/invalid/${name}.json`)), name).toBeUndefined()
    }
  })

  it('never shows a loopback redirect as verified', () => {
    expect(consentView(fixture<Form>('auth/invalid/consent-verified-loopback.json'))?.client.verified).toBe(false)
  })
})

describe('auth.consent redirect', () => {
  it('accepts the valid answers on the shown host', () => {
    expect(readConsentAnswer(fixture('auth/defs/consentResponse/valid/approved.json'), 'agent.example.com')).toMatch(/^https:\/\/agent\.example\.com\/oauth\/callback\?code=/)
    expect(readConsentAnswer(fixture('auth/defs/consentResponse/valid/loopback.json'), '127.0.0.1:53682')).toMatch(/^http:\/\/127\.0\.0\.1:53682\//)
    expect(readConsentAnswer(fixture('auth/defs/consentResponse/valid/loopback-no-path.json'), '127.0.0.1:5000')).toBeDefined()
  })

  it('refuses every invalid answer fixture', () => {
    for (const name of ['control-character', 'extra-key', 'fragment', 'http-remote', 'https-port', 'javascript', 'userinfo']) {
      expect(readConsentAnswer(fixture(`auth/defs/consentResponse/invalid/${name}.json`), 'agent.example.com'), name).toBeUndefined()
    }
  })

  it('refuses other schemes, other hosts and look-alikes', () => {
    const host = 'agent.example.com'
    for (const redirect of [
      'data:text/html,x',
      'vbscript:x',
      '//agent.example.com/cb',
      '/local/path',
      'https://evil.example/cb?code=x',
      'https://agent.example.com.evil.example/cb',
      'https://AGENT.example.com/cb',
      'https://agent.example.com\\@evil.example/',
      'https://agent.example.com/cb?x=\u0085',
      'http://localhost:1/cb',
      ' https://agent.example.com/cb',
    ]) {
      expect(consentRedirect(redirect, host), redirect).toBeUndefined()
    }
    expect(consentRedirect('http://localhost:8080/cb', '127.0.0.1:8080')).toBeUndefined()
    expect(consentRedirect('http://[::1]:8080/cb', '[::1]:8080')).toBe('http://[::1]:8080/cb')
    expect(consentRedirect('http://127.0.0.1:80/cb', '127.0.0.1:80')).toBe('http://127.0.0.1:80/cb')
    expect(consentRedirect('https://1.2.3.4/cb', '1.2.3.4')).toBeUndefined()
    expect(consentRedirect('https://a..b/cb', 'a..b')).toBeUndefined()
  })
})

describe('auth.consent page', () => {
  it('shows who asks, where the answer goes and the warnings, with no generic submit', async () => {
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    const root = mounted.root
    expect(root.textContent).toContain(en['auth.consent.title'].replace('{client}', 'Acme Assistant'))
    expect(root.querySelector('[data-xk="consent-redirect-host"]')?.textContent).toBe('agent.example.com')
    expect(root.querySelector('[data-xk="consent-badge"]')?.textContent).toContain(en['auth.consent.verified'])
    expect(root.querySelector('[data-xk="consent-started"]')?.textContent).toContain(en['auth.consent.started'])
    expect(root.querySelector('[data-xk="consent-loopback"]')).toBeNull()
    expect(root.textContent).toContain(en['auth.consent.as'].replace('{account}', 'Dana Example'))
    expect(root.querySelector('[data-xk="submit"]')).toBeNull()
    // `write` is preselected and needs the password.
    expect(root.querySelector('input[name="current_password"]')).not.toBeNull()
    expect(root.textContent).toContain(en['auth.consent.lifetime'].replace('{days}', '90'))
  })

  it('marks a loopback agent unverified and warns', async () => {
    mounted = await mount(XitekitPage, { schema: consentLoopback, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    expect(mounted.root.querySelector('[data-xk="consent-loopback"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk="consent-badge"]')?.textContent).toContain(en['auth.consent.unverified'])
  })

  it('shows an error and no buttons for a hostile state', async () => {
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/invalid/consent-oauth-state.json'), xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    expect(mounted.root.querySelector('[data-xk="consent-invalid"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk-action]')).toBeNull()
  })

  it('approve posts the request id, level and password, then leaves with location.replace', async () => {
    const fetch = vi.fn(async () => answer(fixture('auth/defs/consentResponse/valid/approved.json')))
    vi.stubGlobal('fetch', fetch)
    const replace = vi.spyOn(window.location, 'replace').mockImplementation(() => undefined)
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const pushState = vi.spyOn(window.history, 'pushState')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    type(mounted.root, 'input[name="current_password"]', 'typed-secret')
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    const sent = calls(fetch, '/_xk/auth/consent')
    expect(sent).toHaveLength(1)
    expect((sent[0]![1]?.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect(body(sent[0])).toEqual({ values: { current_password: 'typed-secret' }, request: 'Qm9vS2V5RXhhbXBsZVJlcXVlc3QxMjM', decision: 'approve', level: 'write' })
    expect(replace).toHaveBeenCalledTimes(1)
    expect(replace.mock.calls[0]![0]).toMatch(/^https:\/\/agent\.example\.com\/oauth\/callback\?code=/)
    expect(assign).not.toHaveBeenCalled()
    expect(visit).not.toHaveBeenCalled()
    for (const call of [...pushState.mock.calls, ...replaceState.mock.calls]) {
      expect(JSON.stringify(call)).not.toContain('SplxlOBeZQQYbYS6WxSbIA')
    }
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="current_password"]')?.value ?? '').toBe('')
  })

  it('deny sends no re-authentication values', async () => {
    const fetch = vi.fn(async () => answer({ redirect: 'https://agent.example.com/cb?error=access_denied&state=x' }))
    vi.stubGlobal('fetch', fetch)
    const replace = vi.spyOn(window.location, 'replace').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    type(mounted.root, 'input[name="current_password"]', 'typed-secret')
    click(mounted.root, '[data-xk-action="deny"]')
    await flush(10)
    expect(body(calls(fetch, '/_xk/auth/')[0])).toEqual({ values: {}, request: 'Qm9vS2V5RXhhbXBsZVJlcXVlc3QxMjM', decision: 'deny', level: 'write' })
    expect(replace).toHaveBeenCalledWith('https://agent.example.com/cb?error=access_denied&state=x')
  })

  it('hides the password and sends none at a level without re-authentication', async () => {
    const fetch = vi.fn(async () => answer({ redirect: 'https://agent.example.com/cb?code=x' }))
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(window.location, 'replace').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    type(mounted.root, 'input[name="current_password"]', 'typed-secret')
    chooseRadio(mounted.root, 'read')
    await flush(5)
    expect(mounted.root.querySelector('input[name="current_password"]')).toBeNull()
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    expect(body(calls(fetch, '/_xk/auth/')[0])).toMatchObject({ values: {}, level: 'read', decision: 'approve' })
  })

  it('never opens a hostile or mismatched redirect', async () => {
    for (const redirect of ['javascript:alert(1)', 'https://evil.example/cb?code=x', 'http://agent.example.com/cb', 'https://agent.example.com/cb#code=x']) {
      vi.stubGlobal('fetch', vi.fn(async () => answer({ redirect })))
      const replace = vi.spyOn(window.location, 'replace').mockImplementation(() => undefined)
      const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
      mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
      click(mounted.root, '[data-xk-action="approve"]')
      await flush(10)
      expect(replace, redirect).not.toHaveBeenCalled()
      expect(assign, redirect).not.toHaveBeenCalled()
      expect(mounted.root.textContent).toContain(en['ui.state.error'])
      mounted.unmount()
      mounted = undefined
      vi.restoreAllMocks()
    }
  })

  it('reloads with the expired toast on 409, and calls nothing outside /_xk/auth/', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Gone.' }, 409)))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    expect(visit).toHaveBeenCalledTimes(1)
    expect(useToast().toasts.value.map((toast) => toast.title)).toContain(en['auth.consent.expired'])
    mounted.unmount()
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () => answer({ redirect: 'https://agent.example.com/cb' }))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: { ...consent, endpoint: '/_xk/profile/consent' } as Form, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    expect(mounted.root.querySelector('[data-xk="consent-invalid"]')).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk-action]')).toBeNull()
    expect(fetch.mock.calls.filter((call) => String(call[0]).includes('consent'))).toHaveLength(0)
  })

  it('shows a wrong code under the field, clears it, and posts once on a double click', async () => {
    const fetch = vi.fn(async () => answer({ message: 'Invalid.', errors: { code: ['The code is wrong.'] } }, 422))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: consentCode, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    type(mounted.root, 'input[name="code"]', '123456')
    click(mounted.root, '[data-xk-action="approve"]')
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    expect(calls(fetch, '/_xk/auth/')).toHaveLength(1)
    expect(body(calls(fetch, '/_xk/auth/')[0])).toMatchObject({ values: { code: '123456' }, level: 'full' })
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="code"]')!.value).toBe('')
    expect(mounted.root.textContent).toContain('The code is wrong.')
  })

  it('fails closed in any mode but page, with no generic Allow submit', async () => {
    for (const schema of [{ ...consent, mode: 'modal' }, { ...profile, mode: 'modal' }] as Form[]) {
      mounted = await mount(XitekitPage, { schema, xk, errors: {} }, createXitekit(), '/x')
      expect(mounted.root.querySelector('[data-xk="form-invalid"]'), schema.preset).not.toBeNull()
      expect(document.body.querySelector('[data-xk="submit"]'), schema.preset).toBeNull()
      mounted.unmount()
      mounted = undefined
    }
  })

  it('shows the client name in the body whatever the title', async () => {
    mounted = await mount(XitekitPage, { schema: { ...consent, title: 'Authorize' } as Form, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    expect(mounted.root.querySelector('[data-xk="consent-client-name"]')?.textContent).toContain('Acme Assistant')
  })

  it('keeps the buttons busy after a refused redirect: the request is spent', async () => {
    const fetch = vi.fn(async () => answer({ redirect: 'https://evil.example/cb?code=x' }))
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(window.location, 'replace').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    click(mounted.root, '[data-xk-action="approve"]')
    click(mounted.root, '[data-xk-action="deny"]')
    await flush(10)
    expect(calls(fetch, '/_xk/auth/')).toHaveLength(1)
  })

  it('still lets the actor deny while Allow waits out a 429', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ message: 'Too many attempts.' }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } }))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: consent, xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    click(mounted.root, '[data-xk-action="approve"]')
    await flush(10)
    expect(calls(fetch, '/_xk/auth/')).toHaveLength(1)
    click(mounted.root, '[data-xk-action="deny"]')
    await flush(10)
    expect(calls(fetch, '/_xk/auth/')).toHaveLength(2)
    expect(body(calls(fetch, '/_xk/auth/')[1])).toMatchObject({ decision: 'deny', values: {} })
  })

  it('never prefills a password the server echoed', async () => {
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/invalid/consent-password-value.json'), xk, errors: {} }, createXitekit(), '/oauth/authorize/consent')
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="current_password"]')!.value).toBe('')
  })
})

describe('profile.mcp state', () => {
  it('reads the valid fixtures', () => {
    const view = mcpView(profile)!
    expect(view.canCreate).toBe(true)
    expect(view.tokens[0]).toMatchObject({ id: 7, name: 'Reports script', prefix: 'xkmcp_pat_Ab12', level: 'read' })
    expect(view.connections[0]?.client.name).toBe('Acme Assistant')
    const none = mcpView(fixture<Form>('auth/valid/profile-mcp-cap-none.json'))!
    expect(none.canCreate).toBe(false)
    expect(levelChoices(none, 'read')).toEqual([])
  })

  it('refuses hostile state fixtures as a whole', () => {
    for (const name of [
      'profile-mcp-connection-redirect',
      'profile-mcp-duplicate-token-id',
      'profile-mcp-long-prefix',
      'profile-mcp-on-other-preset',
      'profile-mcp-prefix-without-fixed-part',
      'profile-mcp-reauth-unknown',
      'profile-mcp-token-secret',
      'profile-mcp-unknown-action',
      'profile-mcp-url-http',
      'profile-mcp-url-query',
      'profile-mcp-without-state',
      'profile-mcp-auth-endpoint',
    ]) {
      expect(mcpView(fixture<Form>(`auth/invalid/${name}.json`)), name).toBeUndefined()
    }
  })

  it('offers no create at the limit, at none or without the re-authentication field, and only lowering without it', () => {
    expect(mcpView(fixture<Form>('auth/invalid/profile-mcp-create-at-limit.json'))?.canCreate).toBe(false)
    expect(mcpView(fixture<Form>('auth/invalid/profile-mcp-create-at-none.json'))?.canCreate).toBe(false)
    const noField = mcpView(fixture<Form>('auth/invalid/profile-mcp-without-reauth.json'))!
    expect(noField.canCreate).toBe(false)
    expect(levelChoices(noField, 'read')).toEqual([])
    expect(levelChoices(noField, 'write')).toEqual(['read'])
    expect(levelChoices(mcpView(profile)!, 'read')).toEqual(['write'])
  })

  it('computes targets only under /_xk/profile/', () => {
    expect(mcpTarget('/_xk/profile/mcp', { kind: 'create', level: 'read' })).toBe('/_xk/profile/mcp/tokens')
    expect(mcpTarget('/_xk/profile/mcp', { kind: 'token-level', id: 7, from: 'read', to: 'write' })).toBe('/_xk/profile/mcp/tokens/7/level')
    expect(mcpTarget('/_xk/profile/mcp', { kind: 'revoke', list: 'connections', id: 'a b' })).toBe('/_xk/profile/mcp/connections/a%20b/revoke')
    expect(mcpTarget('/_xk/auth/mcp', { kind: 'create', level: 'read' })).toBeUndefined()
    expect(mcpTarget('https://evil.example/_xk/profile/mcp', { kind: 'create', level: 'read' })).toBeUndefined()
    expect(mcpTarget('/_xk/profile/mcp', { kind: 'revoke', list: 'tokens', id: '..' })).toBeUndefined()
  })
})

describe('profile.mcp answers', () => {
  const create: McpCall = { kind: 'create', level: 'read' }
  const raise: McpCall = { kind: 'token-level', id: 7, from: 'read', to: 'write' }
  const lower: McpCall = { kind: 'token-level', id: 7, from: 'write', to: 'read' }

  it('reads each valid answer only for its call', () => {
    const created = fixture('auth/defs/mcpResponse/valid/created.json')
    expect(readMcpAnswer(created, create)?.type).toBe('secret')
    expect(readMcpAnswer(created, lower)).toBeUndefined()
    expect(readMcpAnswer(created, { kind: 'revoke', list: 'tokens', id: 7 })).toBeUndefined()
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/lowered.json'), lower)?.type).toBe('token')
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/lowered.json'), raise)).toBeUndefined()
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/connection.json'), { kind: 'connection-level', id: 3, to: 'write' })?.type).toBe('connection')
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/connection.json'), { kind: 'connection-level', id: 4, to: 'write' })).toBeUndefined()
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/connection.json'), { kind: 'connection-level', id: 3, to: 'read' })).toBeUndefined()
    expect(readMcpAnswer(created, { kind: 'create', level: 'full' })).toBeUndefined()
    expect(readMcpAnswer(fixture('auth/defs/mcpResponse/valid/revoked.json'), { kind: 'revoke', list: 'tokens', id: 7 })).toEqual({ type: 'revoked' })
  })

  it('accepts a raise secret only for the raised token', () => {
    const token = { ...(fixture<{ token: Record<string, unknown> }>('auth/defs/mcpResponse/valid/created.json').token), level: 'write' }
    expect(readMcpAnswer({ token, secret: SECRET }, raise)?.type).toBe('secret')
    expect(readMcpAnswer({ token: { ...token, id: 8 }, secret: SECRET }, raise)).toBeUndefined()
    expect(readMcpAnswer({ token: { ...token, prefix: 'xkmcp_pat_Zz99' }, secret: SECRET }, raise)).toBeUndefined()
  })

  it('refuses every invalid answer fixture', () => {
    for (const name of ['connection-secret', 'secret-alone', 'secret-other-prefix', 'secret-without-fixed-part', 'short-secret', 'status-other']) {
      for (const call of [create, raise, lower, { kind: 'connection-level', id: 3, to: 'write' } as McpCall, { kind: 'revoke', list: 'tokens', id: 7 } as McpCall]) {
        expect(readMcpAnswer(fixture(`auth/defs/mcpResponse/invalid/${name}.json`), call), name).toBeUndefined()
      }
    }
  })
})

describe('profile.mcp page', () => {
  async function open(schema: Form = profile): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema, xk, errors: {} }, createXitekit(), '/profile/mcp')
    return mounted
  }

  it('shows the address, tokens and apps without any secret, and no generic submit', async () => {
    const page = await open()
    expect(page.root.querySelector('[data-xk="mcp-url"]')?.textContent).toBe('https://admin.example.com/mcp')
    expect(page.root.querySelectorAll('[data-xk="mcp-token"]')).toHaveLength(1)
    expect(page.root.querySelector('[data-xk="mcp-token-prefix"]')?.textContent).toContain('xkmcp_pat_Ab12')
    expect(page.root.querySelector('[data-xk="mcp-connection-badge"]')?.textContent).toContain(en['auth.profile.mcp.verified'])
    expect(page.root.querySelector('[data-xk="submit"]')).toBeNull()
    // The re-authentication field lives in the dialogs, not on the page.
    expect(page.root.querySelector('input[name="current_password"]')).toBeNull()
  })

  it('shows the invalid alert and no action for a state carrying a secret', async () => {
    const page = await open(fixture<Form>('auth/invalid/profile-mcp-token-secret.json'))
    expect(page.root.querySelector('[data-xk="mcp-invalid"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain('xkmcp_pat_AAAA')
    expect(page.root.querySelector('[data-xk-action]')).toBeNull()
  })

  it('offers only revoke at none', async () => {
    const page = await open(fixture<Form>('auth/valid/profile-mcp-cap-none.json'))
    expect([...page.root.querySelectorAll('[data-xk-action]')].map((button) => button.getAttribute('data-xk-action'))).toEqual(['revoke', 'revoke'])
  })

  it('creates a token with the password, shows the secret once in memory, then reloads', async () => {
    const fetch = vi.fn(async () => answer(fixture('auth/defs/mcpResponse/valid/created.json')))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const pushState = vi.spyOn(window.history, 'pushState')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    const page = await open()
    click(page.root, '[data-xk-action="create"]')
    await flush(10)
    type(document.body, '[data-xk="mcp-name"] input, input[name="name"]', 'Reports script')
    type(document.body, 'input[name="current_password"]', 'typed-secret')
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    const sent = calls(fetch, '/_xk/profile/mcp/')
    expect(sent[0]![0]).toBe('/_xk/profile/mcp/tokens')
    expect(body(sent[0])).toEqual({ values: { current_password: 'typed-secret' }, name: 'Reports script', level: 'read', days: 30 })
    expect(document.body.querySelector('[data-xk="secret-value"]')?.textContent).toBe(SECRET)
    expect(document.body.textContent).toContain(en['auth.profile.mcp.secret_once'])
    expect(useToast().toasts.value.some((toast) => JSON.stringify(toast).includes(SECRET))).toBe(false)
    for (const call of [...pushState.mock.calls, ...replaceState.mock.calls]) {
      expect(JSON.stringify(call)).not.toContain(SECRET)
    }
    expect(window.location.href).not.toContain(SECRET)
    expect(JSON.stringify(window.history.state ?? null)).not.toContain(SECRET)
    expect(visit).not.toHaveBeenCalled()
    click(document.body, '[data-xk="secret-close"]')
    await flush(10)
    expect(document.body.textContent).not.toContain(SECRET)
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('lowers a level without re-authentication and shows no secret', async () => {
    const fetch = vi.fn(async () => answer({ connection: { ...fixture<{ connection: object }>('auth/defs/mcpResponse/valid/connection.json').connection, level: 'read' } }))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await open()
    click(page.root, '[data-xk="mcp-connection"] [data-xk-action="level"]')
    await flush(10)
    expect(document.body.querySelector('input[name="current_password"]')).toBeNull()
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    const sent = calls(fetch, '/_xk/profile/mcp/')
    expect(sent[0]![0]).toBe('/_xk/profile/mcp/connections/3/level')
    expect(body(sent[0])).toEqual({ values: {}, level: 'read' })
    expect(document.body.querySelector('[data-xk="secret-value"]')).toBeNull()
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('raises a token with the password and shows the rotated secret', async () => {
    const token = { ...fixture<{ token: object }>('auth/defs/mcpResponse/valid/created.json').token, level: 'write' }
    const fetch = vi.fn(async () => answer({ token, secret: SECRET }))
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await open()
    click(page.root, '[data-xk="mcp-token"] [data-xk-action="level"]')
    await flush(10)
    type(document.body, 'input[name="current_password"]', 'typed-secret')
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    expect(body(calls(fetch, '/_xk/profile/mcp/')[0])).toEqual({ values: { current_password: 'typed-secret' }, level: 'write' })
    expect(document.body.querySelector('[data-xk="secret-value"]')?.textContent).toBe(SECRET)
    expect(document.body.textContent).toContain(en['auth.profile.mcp.secret_rotated'])
  })

  it('never shows a secret that comes with a lower level', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ connection: undefined, token: undefined, secret: SECRET })))
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await open()
    click(page.root, '[data-xk="mcp-connection"] [data-xk-action="level"]')
    await flush(10)
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    expect(document.body.textContent).not.toContain(SECRET)
  })

  it('revoke asks first, posts {} and reloads; 403 reloads too', async () => {
    const fetch = vi.fn(async () => answer({ status: 'revoked' }))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await open()
    click(page.root, '[data-xk="mcp-token"] [data-xk-action="revoke"]')
    await flush(10)
    expect(calls(fetch, '/_xk/profile/')).toHaveLength(0)
    expect(document.body.textContent).toContain(en['auth.profile.mcp.revoke_confirm'].replace('{name}', 'Reports script'))
    click(document.body, '[data-xk="command-confirm-ok"]')
    await flush(10)
    const sent = calls(fetch, '/_xk/profile/')
    expect(sent[0]![0]).toBe('/_xk/profile/mcp/tokens/7/revoke')
    expect(body(sent[0])).toEqual({})
    expect(visit).toHaveBeenCalledTimes(1)
    mounted!.unmount()
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Forbidden.' }, 403)))
    const again = await open()
    click(again.root, '[data-xk="mcp-connection"] [data-xk-action="revoke"]')
    await flush(10)
    click(document.body, '[data-xk="command-confirm-ok"]')
    await flush(10)
    expect(visit).toHaveBeenCalledTimes(2)
  })

  it('shows a refused name in the dialog and the password error under the field', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Invalid.', errors: { name: ['Name is taken.'], current_password: ['The password is wrong.'] } }, 422)))
    const page = await open()
    click(page.root, '[data-xk-action="create"]')
    await flush(10)
    type(document.body, 'input[name="name"]', 'Reports script')
    type(document.body, 'input[name="current_password"]', 'typed-secret')
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    expect(document.body.textContent).toContain('Name is taken.')
    expect(document.body.textContent).toContain('The password is wrong.')
    expect(document.body.querySelector<HTMLInputElement>('input[name="current_password"]')!.value).toBe('')
  })

  it('checks the create dialog before posting: blank name, days out of range, empty password', async () => {
    const fetch = vi.fn(async () => answer({}))
    vi.stubGlobal('fetch', fetch)
    const page = await open()
    click(page.root, '[data-xk-action="create"]')
    await flush(10)
    type(document.body, 'input[name="days"]', '400')
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    expect(calls(fetch, '/_xk/profile/')).toHaveLength(0)
    expect(document.body.textContent).toContain(en['ui.form.required'])
    expect(document.body.textContent).toContain('1–365')
  })

  it('keeps revoke available while create waits out a 429', async () => {
    const fetch = vi.fn(async (url: string) =>
      url.endsWith('/revoke') ? answer({ status: 'revoked' }) : new Response(JSON.stringify({ message: 'Too many attempts.' }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '30' } }),
    )
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await open()
    click(page.root, '[data-xk-action="create"]')
    await flush(10)
    type(document.body, 'input[name="name"]', 'Script')
    type(document.body, 'input[name="current_password"]', 'typed-secret')
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    click(document.body, '[data-xk="mcp-dialog"] button:not([data-xk])')
    await flush(10)
    click(page.root, '[data-xk="mcp-token"] [data-xk-action="revoke"]')
    await flush(10)
    click(document.body, '[data-xk="command-confirm-ok"]')
    await flush(10)
    expect(calls(fetch, '/_xk/profile/').map((call) => call[0])).toEqual(['/_xk/profile/mcp/tokens', '/_xk/profile/mcp/tokens/7/revoke'])
  })

  it('shows a message under a key no input carries', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ message: 'Invalid.', errors: { current_password: ['Confirm it is you.'] } }, 422)))
    const page = await open()
    click(page.root, '[data-xk="mcp-connection"] [data-xk-action="level"]')
    await flush(10)
    click(document.body, '[data-xk="mcp-dialog-submit"]')
    await flush(10)
    expect(document.body.querySelector('[data-xk="mcp-dialog-alert"]')?.textContent).toContain('Confirm it is you.')
  })

  it('calls nothing outside /_xk/profile/', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () => answer({ status: 'revoked' }))
    vi.stubGlobal('fetch', fetch)
    const page = await open({ ...profile, endpoint: '/_xk/auth/mcp' } as Form)
    expect(page.root.querySelector('[data-xk="mcp-invalid"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk-action]')).toBeNull()
    expect(fetch.mock.calls.filter((call) => String(call[0]).includes('/mcp'))).toHaveLength(0)
  })
})
