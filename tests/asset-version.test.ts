// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, getJson, xitekitHeaders, type Form, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D30: every Inertia GET visit sends X-Inertia-Version; on a mismatch the
// server answers 409 with X-Inertia-Location and the client loads that URL in
// full. The renderer's own visit callbacks must not get in the way, and its
// plain-JSON calls are not Inertia visits.

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const tablePage = fixture<{ props: { schema: Table; data: TableData; xk: SharedProps } }>('page/valid/table.json')

let server: StubServer | undefined
let mounted: Mounted | undefined
const locations: string[] = []

function onLocation(event: Event): void {
  // Record the full page load Inertia asks for, and stop it (happy-dom).
  locations.push(String((event as CustomEvent<{ url: URL }>).detail.url))
  event.preventDefault()
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  locations.length = 0
  document.removeEventListener('inertia:location', onLocation)
  vi.unstubAllGlobals()
})

describe('asset version (D30)', () => {
  it('sends X-Inertia-Version on a table visit and leaves a 409 with X-Inertia-Location to Inertia (full page load)', async () => {
    document.addEventListener('inertia:location', onLocation)
    server = installInertiaServer()
    server.route('GET', '/items', (request) => ({ status: 409, body: '', headers: { 'X-Inertia-Location': request.url.replace(window.location.origin, '') } }))
    mounted = await mount(XitekitPage, { ...tablePage.props, errors: {} }, undefined, '/items')
    mounted.root.querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await flush(15)
    expect(server.sent).toHaveLength(1)
    // `mount` gives the initial page `version: "test"`.
    expect(server.sent[0]?.headers['x-inertia-version']).toBe('test')
    expect(locations.map((url) => new URL(url).pathname + new URL(url).search)).toEqual(['/items?sort=name'])
    // Not a failed visit: no error alert, no retry.
    expect(mounted.root.querySelector('[data-xk="table-failure"]')).toBeNull()
    expect(mounted.errors).toEqual([])
  })

  it('does not treat a 409 with X-Inertia-Location to a save as a conflict', async () => {
    document.addEventListener('inertia:location', onLocation)
    server = installInertiaServer()
    const login = fixture<Form>('auth/valid/login.json')
    server.route('POST', login.endpoint, () => ({ status: 409, body: '', headers: { 'X-Inertia-Location': '/login' } }))
    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    mounted.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush(15)
    expect(locations.map((url) => new URL(url).pathname)).toEqual(['/login'])
    expect(document.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('sends no Inertia headers on plain-JSON calls, and a 409 there is a plain status', async () => {
    expect(Object.keys(xitekitHeaders()).filter((name) => name.toLowerCase().startsWith('x-inertia'))).toEqual([])
    const calls: RequestInit[] = []
    const fake = vi.fn(async (_input: string, init: RequestInit) => {
      calls.push(init)
      return new Response('', { status: 409, headers: { 'X-Inertia-Location': '/elsewhere' } })
    })
    const answer = await getJson('/_xk/dashboard/admin.sales/widgets/top-products', { fetch: fake as unknown as typeof fetch })
    expect(answer).toEqual({ status: 409, body: undefined, json: false })
    expect(Object.keys(calls[0]!.headers as Record<string, string>).some((name) => name.toLowerCase().startsWith('x-inertia'))).toBe(false)
    expect(calls[0]!.redirect).toBe('error')
  })
})
