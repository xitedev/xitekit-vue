// @vitest-environment happy-dom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form } from '../src/index.ts'
import { readRecent, rememberRecent } from '../src/layouts/palette.ts'
import { signOut } from '../src/layouts/session.ts'
import { claimToast } from '../src/layouts/toasts.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

/**
 * The client-side guarantees of the README's "Security model", checked over
 * the whole source tree, so a new file cannot quietly break them.
 */
const SRC = join(__dirname, '..', 'src')

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      return sources(path)
    }
    return /\.(ts|vue)$/.test(entry) && !path.endsWith(join('icons', 'lucide.ts')) ? [path] : []
  })
}

const files = sources().map((path) => ({ path: relative(SRC, path).split('\\').join('/'), text: readFileSync(path, 'utf8') }))

describe('security model: what the renderer keeps in the browser', () => {
  it('uses browser storage only for the theme, the palette ids and shown toast ids', () => {
    const users = files.filter((file) => /\b(localStorage|sessionStorage|indexedDB)\b/.test(file.text)).map((file) => file.path)
    expect(users.sort()).toEqual(['layouts/colorMode.ts', 'layouts/palette.ts', 'layouts/toasts.ts'])
  })

  it('never writes cookies (the session cookie is the server’s; XSRF-TOKEN is only read)', () => {
    const writers = files.filter((file) => /document\.cookie\s*=(?!=)/.test(file.text)).map((file) => file.path)
    expect(writers).toEqual([])
  })

  it('logs nothing but warnings', () => {
    const logs = files.filter((file) => /console\.(log|info|debug|error|trace|table|dir)\b/.test(file.text)).map((file) => file.path)
    expect(logs).toEqual([])
  })

  it('talks to the server only through the checked helpers and Inertia', () => {
    const raw = files.filter((file) => /\bfetch\(/.test(file.text)).map((file) => file.path)
    expect(raw).toEqual(['layouts/locale.ts'])
    const channels = files.filter((file) => /XMLHttpRequest|sendBeacon|new WebSocket|new EventSource|postMessage\(/.test(file.text)).map((file) => file.path)
    expect(channels).toEqual([])
  })

  it('loads media only as plain elements and links, which follow a redirect to storage (D143)', () => {
    // A storage temporary URL allows no CORS reads, so a CORS-mode media
    // element or a script read of a media URL would break the redirect mode.
    const cors = files.filter((file) => /\bcrossorigin\s*=|:crossorigin\b|\.crossOrigin\s*=|crossOrigin\s*:/i.test(file.text)).map((file) => file.path)
    expect(cors).toEqual([])
    const scripted = files.filter((file) => /getContext\(|new Image\(|createImageBitmap|new Audio\(/.test(file.text)).map((file) => file.path)
    expect(scripted).toEqual([])
  })

  it('opens new windows only without an opener and a referrer', () => {
    for (const file of files) {
      for (const match of file.text.matchAll(/window\.open\(([^)]*)\)/g)) {
        expect(match[1], file.path).toContain("'noopener,noreferrer'")
      }
    }
  })

  it('never turns server text into markup or code', () => {
    const markup = files.filter((file) => /v-html|innerHTML|outerHTML|insertAdjacentHTML|document\.write|new Function|\beval\(/.test(file.text)).map((file) => file.path)
    expect(markup).toEqual([])
  })
})

describe('security model: a shared device', () => {
  let mounted: Mounted | undefined

  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
    window.localStorage.clear()
  })

  it('signing out forgets the recent pages and shown toasts, and clears the history', () => {
    rememberRecent('orders')
    claimToast('toast-1')
    const post = vi.spyOn(router, 'post').mockImplementation((_url, _data, options) => (options as { onSuccess?: () => void }).onSuccess?.())
    const clear = vi.spyOn(router, 'clearHistory').mockImplementation(() => undefined)
    signOut('/_xk/auth/logout')
    expect(post).toHaveBeenCalledWith('/_xk/auth/logout', {}, expect.anything())
    expect(clear).toHaveBeenCalled()
    expect(readRecent()).toEqual([])
    expect(window.sessionStorage.length).toBe(0)
    vi.restoreAllMocks()
  })

  it('a sign-in page forgets the palette’s recent pages of the previous person', async () => {
    rememberRecent('orders')
    expect(readRecent()).toEqual(['orders'])
    const login = fixture<Form>('auth/valid/login.json')
    mounted = await mount(XitekitPage, { schema: login, xk: { i18n: {}, locale: 'en', user: null } }, undefined, '/login')
    expect(readRecent()).toEqual([])
  })
})

describe('security model: an expired session', () => {
  let mounted: Mounted | undefined

  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
    vi.restoreAllMocks()
  })

  const editForm = { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields: [{ type: 'text', name: 'name' }], values: { name: 'A' } } as unknown as Form

  async function submitAnswered(schema: Form, status: number): Promise<ReturnType<typeof vi.fn>> {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      ;(options as { onHttpException?: (response: unknown) => unknown }).onHttpException?.({ status, data: '', headers: {} })
    })
    const onSessionExpired = vi.fn()
    mounted = await mount(XitekitPage, { schema, xk: { i18n: {}, locale: 'en', user: { id: 1, name: 'A' } } }, createXitekit({ onSessionExpired }))
    mounted.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    return onSessionExpired
  }

  it('a 401 on a page form save goes to onSessionExpired, once, with no retry', async () => {
    const onSessionExpired = await submitAnswered(editForm, 401)
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(onSessionExpired).toHaveBeenCalledWith(401)
    expect(router.visit).toHaveBeenCalledTimes(1)
  })

  it('a 401 on a sign-in form is wrong credentials, not an expired session', async () => {
    const onSessionExpired = await submitAnswered(fixture<Form>('auth/valid/login.json'), 401)
    expect(onSessionExpired).not.toHaveBeenCalled()
  })

  it('refuses host endpoints on another origin at start-up', () => {
    for (const bad of ['https://evil.example/_xk/locale', '//evil.example/x', '/_xk/locale?x=1', 'javascript:alert(1)']) {
      expect(() => createXitekit({ endpoints: { locale: bad } })).toThrow(/same-origin/)
      expect(() => createXitekit({ endpoints: { logout: bad } })).toThrow(/same-origin/)
      expect(() => createXitekit({ endpoints: { palette: bad } })).toThrow(/same-origin/)
    }
    expect(() => createXitekit({ endpoints: { locale: '/_xk/locale', logout: '/logout' } })).not.toThrow()
  })
})
