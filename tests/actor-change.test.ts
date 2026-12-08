// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { forgetCodeTrail, lastNumberForm, rememberNumberForm } from '../src/form/codeTrail.ts'
import { actorKey, carryToasts, forgetActor, listenForActor } from '../src/layouts/actor.ts'
import { claimToast, forgetShownToasts } from '../src/layouts/toasts.ts'
import { appShared } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const RECENT_KEY = 'xitekit:palette-recent'
const TOASTS_KEY = 'xitekit:shown-toasts'
const app: SharedProps = { ...appShared<SharedProps>(), notify: [] }
const other: SharedProps = { ...app, user: { ...(app.user as object), id: 99, name: 'Other' } } as SharedProps
const guest: SharedProps = { ...app, user: null }

let mounted: Mounted | undefined
let server: StubServer | undefined

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  forgetCodeTrail()
  forgetShownToasts()
  window.history.replaceState(null, '', '/admin/items/1/edit')
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

const form = {
  $v: 1,
  kind: 'form',
  id: 'admin.items.edit',
  mode: 'page',
  endpoint: '/_xk/form/admin.items.edit',
  fields: [{ type: 'text', name: 'name', label: 'Name' }],
  values: { name: 'Alpha' },
} as unknown as Form

function nameInput(): HTMLInputElement {
  return mounted!.root.querySelector<HTMLInputElement>('input[name="name"]')!
}

async function render(xk: SharedProps = app): Promise<void> {
  server = installInertiaServer()
  mounted = await mount(XitekitPage, { schema: form, xk, errors: {} }, createXitekit(), '/admin/items/1/edit')
  await flush(5)
}

async function type(value: string): Promise<void> {
  nameInput().value = value
  nameInput().dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

/** What the renderer keeps for an actor: recent pages, the code trail, a shown toast id, a toast on screen. */
function remember(): void {
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(['/admin/items']))
  rememberNumberForm('/login/code')
  claimToast('toast-of-the-previous-actor')
  useToast().add({ title: 'Previous actor toast', duration: 0 })
}

function forgotten(): void {
  expect(window.localStorage.getItem(RECENT_KEY)).toBeNull()
  expect(window.sessionStorage.getItem(TOASTS_KEY)).toBeNull()
  expect(lastNumberForm()).toBeUndefined()
  expect(useToast().toasts.value.map((toast) => toast.title)).not.toContain('Previous actor toast')
}

function kept(): void {
  expect(window.localStorage.getItem(RECENT_KEY)).not.toBeNull()
  expect(window.sessionStorage.getItem(TOASTS_KEY)).toContain('toast-of-the-previous-actor')
  expect(lastNumberForm()).toBe('/login/code')
  expect(useToast().toasts.value.map((toast) => toast.title)).toContain('Previous actor toast')
}

/** A default Inertia visit, as a sign-in save, a command redirect or impersonation makes. */
async function visit(url: string, xk: SharedProps, options: { clearHistory?: boolean; preserveState?: boolean } = {}): Promise<void> {
  server!.route('GET', url, () => ({ page: { component: 'Test', url, props: { schema: form, xk }, clearHistory: options.clearHistory } }))
  router.visit(url, options.preserveState === true ? { preserveState: true } : {})
  await flush(15)
}

describe('actor change (docs/security.md §7, D135)', () => {
  it('forgets the previous actor on a default visit to a page of another user', async () => {
    await render()
    remember()
    await visit('/admin', other)
    forgotten()
  })

  it('forgets the previous actor when a guest signs in', async () => {
    await render(guest)
    remember()
    await visit('/admin', app)
    forgotten()
  })

  it('forgets the previous actor on a page the server marks with clearHistory, even for the same user', async () => {
    await render()
    remember()
    await visit('/admin', app, { clearHistory: true })
    forgotten()
  })

  it('keeps a toast that announces the visit (a sign-in message) and drops the rest', async () => {
    await render(guest)
    remember()
    await flush()
    server!.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema: form, xk: app }, clearHistory: true } }))
    router.visit('/admin', carryToasts([useToast().add({ title: 'Signed in', duration: 0 })]))
    await flush(15)
    const titles = useToast().toasts.value.map((toast) => toast.title)
    expect(titles).toContain('Signed in')
    expect(titles).not.toContain('Previous actor toast')
  })

  it('carries only through the answer of its own visit', async () => {
    await render()
    server!.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema: form, xk: app } } }))
    router.visit('/admin', carryToasts([useToast().add({ title: 'Saved', duration: 0 })]))
    await flush(15)
    await visit('/admin/items', other)
    expect(useToast().toasts.value.map((toast) => toast.title)).not.toContain('Saved')
  })

  it('carries nothing for a visit cancelled before it starts', async () => {
    await render()
    router.visit('/admin', { ...carryToasts([useToast().add({ title: 'Cancelled', duration: 0 })]), onBefore: () => false })
    await flush(10)
    await visit('/admin/items', other, { clearHistory: true })
    expect(useToast().toasts.value.map((toast) => toast.title)).not.toContain('Cancelled')
  })

  it('drops every toast on a direct forget (sign-out), carried or not', async () => {
    await render()
    useToast().add({ id: 'same-id', title: 'Carried', duration: 0 })
    carryToasts([{ id: 'same-id' }]).onBeforeUpdate?.()
    await flush()
    forgetActor()
    expect(useToast().toasts.value).toEqual([])
  })

  it('keeps everything on a visit by the same user without clearHistory', async () => {
    await render()
    remember()
    await visit('/admin', app)
    kept()
  })

  it('mounts the shell and the page afresh when the actor changes on a visit that keeps the component', async () => {
    await render()
    await type('typed by the first user')
    const shell = mounted!.root.firstElementChild
    await visit('/admin/items/1/edit', other, { preserveState: true })
    expect(nameInput().value).toBe('Alpha')
    expect(mounted!.root.firstElementChild).not.toBe(shell)
  })

  it('mounts afresh on a preserved visit to a clearHistory page by the same user', async () => {
    await render()
    await type('typed before')
    await visit('/admin/items/1/edit', app, { preserveState: true, clearHistory: true })
    expect(nameInput().value).toBe('Alpha')
  })

  it('keeps the typed values and the shell on a preserved visit by the same user', async () => {
    await render()
    await type('kept')
    const shell = mounted!.root.firstElementChild
    await visit('/admin/items/1/edit', app, { preserveState: true })
    expect(nameInput().value).toBe('kept')
    expect(mounted!.root.firstElementChild).toBe(shell)
  })
})

describe('listenForActor', () => {
  type Handler = (event: { detail: Record<string, unknown> }) => void

  function fakeRouter(): { on: (name: string, handler: Handler) => () => void; fire: (name: string, detail: Record<string, unknown>) => void } {
    const handlers = new Map<string, Handler[]>()
    return {
      on: (name, handler) => {
        handlers.set(name, [...(handlers.get(name) ?? []), handler])
        return () => handlers.set(name, (handlers.get(name) ?? []).filter((one) => one !== handler))
      },
      fire: (name, detail) => (handlers.get(name) ?? []).forEach((handler) => handler({ detail })),
    }
  }

  const page = (xk: SharedProps, clearHistory = false): Record<string, unknown> => ({ component: 'Xitekit', url: '/admin', props: { xk }, clearHistory })

  it('forgets what storage kept when the first page of a full load carries clearHistory', () => {
    const fake = fakeRouter()
    const stop = listenForActor(fake as never)
    window.localStorage.setItem(RECENT_KEY, '["/admin/items"]')
    rememberNumberForm('/login/code')
    window.sessionStorage.setItem(TOASTS_KEY, JSON.stringify(['toast-of-the-previous-actor']))
    fake.fire('navigate', { type: 'initial', page: page(app, true) })
    expect(window.localStorage.getItem(RECENT_KEY)).toBeNull()
    expect(lastNumberForm()).toBeUndefined()
    expect(JSON.parse(window.sessionStorage.getItem(TOASTS_KEY) ?? '[]')).toEqual([])
    stop()
  })

  it('keeps the ids this load claimed when a full load with clearHistory forgets the stored ones', () => {
    window.sessionStorage.setItem(TOASTS_KEY, JSON.stringify(['toast-of-the-previous-actor']))
    const fake = fakeRouter()
    const stop = listenForActor(fake as never)
    expect(claimToast('welcome')).toBe(true)
    fake.fire('navigate', { type: 'initial', page: page(app, true) })
    expect(JSON.parse(window.sessionStorage.getItem(TOASTS_KEY) ?? '[]')).toEqual(['welcome'])
    expect(claimToast('welcome')).toBe(false)
    expect(claimToast('toast-of-the-previous-actor')).toBe(true)
    stop()
  })

  it('counts from a page restored by back or forward after a full load', () => {
    const fake = fakeRouter()
    const stop = listenForActor(fake as never)
    window.localStorage.setItem(RECENT_KEY, '["/admin/items"]')
    fake.fire('navigate', { type: 'history', page: page(app) })
    fake.fire('beforeUpdate', { page: page(other) })
    expect(window.localStorage.getItem(RECENT_KEY)).toBeNull()
    stop()
  })

  it('changes nothing on a first page without clearHistory, a partial answer without xk, or after it stopped', () => {
    const fake = fakeRouter()
    const stop = listenForActor(fake as never)
    window.localStorage.setItem(RECENT_KEY, '["/admin/items"]')
    fake.fire('navigate', { type: 'initial', page: page(app) })
    fake.fire('beforeUpdate', { page: { component: 'Xitekit', url: '/admin', props: { data: {} }, clearHistory: false } })
    fake.fire('beforeUpdate', { page: page(app) })
    expect(window.localStorage.getItem(RECENT_KEY)).not.toBeNull()
    stop()
    fake.fire('beforeUpdate', { page: page(other, true) })
    expect(window.localStorage.getItem(RECENT_KEY)).not.toBeNull()
  })

  it('keys actors by id, and a user without an id by every value', () => {
    expect(actorKey(guest)).toBe('guest')
    expect(actorKey(app)).toBe(actorKey({ ...app, user: { ...(app.user as object), name: 'Renamed' } }))
    expect(actorKey(app)).not.toBe(actorKey(other))
    const noId = (name: string): SharedProps => ({ ...app, user: { name } }) as unknown as SharedProps
    expect(actorKey(noId('A'))).not.toBe(actorKey(noId('B')))
  })
})
