// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function form(): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'admin.clients.create',
    mode: 'page',
    endpoint: '/_xk/form/admin.clients',
    fields: [
      { type: 'text', name: 'name', label: 'Name' },
      { type: 'text', name: 'email', label: 'Email' },
      { type: 'text', inputType: 'password', name: 'secret', label: 'Secret' },
      { type: 'text', name: 'tax', label: 'Tax id', masked: true },
    ],
    values: { name: '', email: '', secret: '', tax: '•••' },
  } as unknown as Form
}

type Answer = { status: number; body: unknown; headers?: Record<string, string> }

function stubFetch(answers: Answer[]): { url: string; body: unknown }[] {
  const calls: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init.body)) })
      const answer = answers.shift() ?? { status: 404, body: {} }
      return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json', ...answer.headers } })
    }),
  )
  return calls
}

async function render(live: boolean, schema: Form = form(), onSessionExpired?: (status: 401 | 419) => void): Promise<void> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors: {} }, createXitekit({ liveValidation: live, onSessionExpired }))
  await flush()
}

async function type(name: string, value: string): Promise<void> {
  const input = mounted!.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush(2)
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 600))
  await flush(10)
}

describe('live validation (POST {endpoint}/validate)', () => {
  it('is off by default', async () => {
    const calls = stubFetch([])
    await render(false)
    await type('name', 'a')
    await settle()
    expect(calls).toEqual([])
  })

  it('checks a changed field and shows only its errors; a valid answer clears them', async () => {
    const calls = stubFetch([
      { status: 200, body: { errors: { name: ['Too short'], email: ['Not for this field'] } } },
      { status: 200, body: { errors: {} } },
    ])
    await render(true)
    await type('name', 'a')
    await settle()
    expect(calls).toEqual([{ url: '/_xk/form/admin.clients/validate', body: { values: { name: 'a', email: '' }, field: 'name' } }])
    expect(mounted!.root.textContent).toContain('Too short')
    expect(mounted!.root.textContent).not.toContain('Not for this field')
    await type('name', 'abc')
    await settle()
    expect(calls).toHaveLength(2)
    expect(mounted!.root.textContent).not.toContain('Too short')
  })

  it('reads a 422, debounces typing, and ignores answers it cannot use', async () => {
    const calls = stubFetch([
      { status: 422, body: { message: 'Invalid', errors: { email: ['Bad email'] } } },
      { status: 500, body: {} },
    ])
    await render(true)
    await type('email', 'x')
    await type('email', 'x@')
    await settle()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.body).toEqual({ values: { name: '', email: 'x@' }, field: 'email' })
    expect(mounted!.root.textContent).toContain('Bad email')
    await type('name', 'n')
    await settle()
    expect(calls).toHaveLength(2)
    expect(mounted!.root.textContent).toContain('Bad email')
  })

  it('sends the record key on an edit form (D70) and stops after a 404', async () => {
    const calls = stubFetch([{ status: 404, body: {} }])
    await render(true, { ...form(), model: { key: '9007199254740993', updatedAt: '2026-12-01T10:00:00Z' } } as unknown as Form)
    await type('name', 'a')
    await settle()
    expect(calls).toEqual([{ url: '/_xk/form/admin.clients/validate', body: { values: { name: 'a', email: '' }, field: 'name', key: '9007199254740993' } }])
    await type('name', 'ab')
    await settle()
    expect(calls).toHaveLength(1)
    expect(mounted!.root.querySelector('[role="alert"]')).toBeNull()
  })

  it('keeps a number key a number, stops after a 403, and skips an edit form with an unsafe key', async () => {
    const calls = stubFetch([{ status: 403, body: {} }])
    await render(true, { ...form(), model: { key: 12, updatedAt: '2026-12-01T10:00:00Z' } } as unknown as Form)
    await type('name', 'a')
    await settle()
    expect(calls[0]!.body).toEqual({ values: { name: 'a', email: '' }, field: 'name', key: 12 })
    await type('name', 'ab')
    await settle()
    expect(calls).toHaveLength(1)
    mounted!.unmount()
    await render(true, { ...form(), model: { key: '..', updatedAt: '2026-12-01T10:00:00Z' } } as unknown as Form)
    await type('name', 'a')
    await settle()
    expect(calls).toHaveLength(1)
  })

  it('never checks or sends a password', async () => {
    const calls = stubFetch([])
    await render(true)
    await type('secret', 'hunter2')
    await settle()
    expect(calls).toEqual([])
  })

  it('pauses after a 429 until Retry-After', async () => {
    const calls = stubFetch([{ status: 429, body: { message: 'Slow down' }, headers: { 'Retry-After': '30' } }])
    await render(true)
    await type('name', 'a')
    await settle()
    await type('name', 'ab')
    await settle()
    expect(calls).toHaveLength(1)
    expect(mounted!.root.textContent).not.toContain('Slow down')
  })

  it('skips fields with a confirmation and preset forms', async () => {
    const calls = stubFetch([])
    const confirmed = form()
    ;(confirmed.fields[1] as { confirmation?: boolean }).confirmation = true
    await render(true, confirmed)
    await type('email', 'a@b.c')
    await settle()
    mounted!.unmount()
    await render(true, { ...form(), preset: 'profile.edit' } as unknown as Form)
    await type('name', 'a')
    await settle()
    expect(calls).toEqual([])
  })

  it('drops a pending check when the form is saved', async () => {
    const calls = stubFetch([])
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {})
    await render(true)
    await type('name', 'a')
    mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle()
    expect(visit).toHaveBeenCalledTimes(1)
    expect(calls).toEqual([])
  })

  it('drops an answer for a value that changed meanwhile, and stops after a 401', async () => {
    const calls: string[] = []
    let release: (response: Response) => void = () => {}
    const answers: (() => Promise<Response>)[] = [
      () => new Promise<Response>((resolve) => (release = resolve)),
      async () => new Response('{}', { status: 401 }),
    ]
    vi.stubGlobal('fetch', vi.fn(async (input: string) => (calls.push(String(input)), answers.shift()!())))
    const onSessionExpired = vi.fn()
    await render(true, form(), onSessionExpired)
    await type('name', 'a')
    await settle()
    await type('name', 'ab')
    release(new Response(JSON.stringify({ errors: { name: ['Stale'] } }), { status: 200 }))
    await settle()
    expect(mounted!.root.textContent).not.toContain('Stale')
    await type('name', 'abc')
    await settle()
    expect(calls).toHaveLength(2)
    // D161: the ended session goes to the session-expiry handling, once.
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(onSessionExpired).toHaveBeenCalledWith(401)
  })
})
