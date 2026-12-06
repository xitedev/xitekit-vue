// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Field, type Form, type SharedProps } from '../src/index.ts'
import { patchedFields, readResolveResponse, resolveRequest, resolveTarget, waitsForDependencies } from '../src/form/resolve.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const ENDPOINT = '/_xk/form/admin.orders.edit'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

const status: Field = { type: 'select', name: 'status', label: 'Status', options: [{ value: 'draft', label: 'Draft' }, { value: 'paid', label: 'Paid' }] } as Field
const note: Field = { type: 'text', name: 'discount_note', label: 'Discount note', dependsOn: ['status'] } as Field
const password: Field = { type: 'text', name: 'password', inputType: 'password', confirmation: true } as Field
const brand: Field = fixture<Field>('field/valid/async-select.json')
const model: Field = fixture<Field>('field/valid/dependent.json')

function form(fields: Field[], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.orders.edit', mode: 'page', endpoint: ENDPOINT, fields, values } as Form
}

interface Call {
  url: string
  init: RequestInit
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function stubFetch(handler: (url: string, init: RequestInit) => Response): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url: String(url), init })
      return handler(String(url), init)
    }),
  )
  return calls
}

async function render(schema: Form): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors: {} }, createXitekit())
  await flush()
  return mounted
}

function type(name: string, value: string): void {
  const input = mounted!.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flush(10)
}

describe('resolve helpers', () => {
  it.each(fixtureDir('form/defs/resolveResponse/valid'))('reads %s', (_path, body) => {
    expect(readResolveResponse(body)).toBeDefined()
  })

  it.each(fixtureDir('form/defs/resolveResponse/invalid'))('refuses %s', (_path, body) => {
    expect(readResolveResponse(body)).toBeUndefined()
  })

  it.each([[{ fields: [{ name: 'x' }], values: {} }], [{ fields: [], values: {}, extra: 1 }], [{ fields: 'x', values: {} }], [null]])('refuses %j', (body) => {
    expect(readResolveResponse(body)).toBeUndefined()
  })

  it('posts to exactly endpoint/resolve, and nowhere for a bad endpoint', () => {
    expect(resolveTarget(ENDPOINT)).toBe(`${ENDPOINT}/resolve`)
    expect(resolveTarget('//evil.example')).toBeUndefined()
  })

  it('sends the values the form would save, without passwords and confirmations', () => {
    const schema = form([status, note, password], {})
    expect(resolveRequest(schema, { status: 'paid', discount_note: 'x', password: 'secret', password_confirmation: 'secret' }, 'status')).toEqual({
      values: { status: 'paid', discount_note: 'x' },
      changed: 'status',
    })
  })

  it('refuses a patch that repeats an input name (D28)', () => {
    const schema = form([note, { type: 'text', name: 'discount_note_confirmation' } as Field], {})
    expect(patchedFields(schema, { discount_note: { ...note, confirmation: true } as Field })).toBeUndefined()
    expect(patchedFields(schema, { discount_note: { ...note, visible: false } as Field })?.[0]).toMatchObject({ visible: false })
  })

  it('waits for dependencies only with disableUntilDependenciesSet', () => {
    expect(waitsForDependencies(model, {})).toBe(true)
    expect(waitsForDependencies(model, { brand_id: [] })).toBe(true)
    expect(waitsForDependencies(model, { brand_id: 3 })).toBe(false)
    expect(waitsForDependencies(note, {})).toBe(false)
  })
})

describe('dependent fields in a form', () => {
  it('resolves a change after a pause and applies the field and value patches', async () => {
    const calls = stubFetch((url) => (url.endsWith('/resolve') ? json(200, fixture('form/defs/resolveResponse/valid/patch.json')) : json(404, {})))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'text', name: 'status' } as Field, note], { status: 'paid', discount_note: 'Ten percent' }))
    type('status', 'draft')
    await flush()
    expect(calls).toEqual([])
    await wait(320)
    expect(calls.map((call) => call.url)).toEqual([`${ENDPOINT}/resolve`])
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ values: { status: 'draft', discount_note: 'Ten percent' }, changed: 'status' })
    expect((calls[0]!.init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect(mounted!.root.querySelector('[data-xk-field="discount_note"]')).toBeNull()
    mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    // The hidden field is no longer submitted.
    expect((visit.mock.calls.at(-1)![1] as { data: { values: unknown } }).data.values).toEqual({ status: 'draft' })
  })

  it('sends one call for several quick changes of one field, and none for a field without dependents', async () => {
    const calls = stubFetch(() => json(200, { fields: [], values: {} }))
    await render(form([{ type: 'text', name: 'status' } as Field, note, { type: 'text', name: 'other' } as Field], {}))
    type('status', 'd')
    type('status', 'dr')
    type('other', 'x')
    await wait(320)
    expect(calls).toHaveLength(1)
    expect(JSON.parse(String(calls[0]!.init.body)).values.status).toBe('dr')
  })

  it('keeps the fields and values after a failed call and says so', async () => {
    stubFetch(() => json(500, { message: 'Boom' }))
    await render(form([{ type: 'text', name: 'status' } as Field, note], { discount_note: 'kept' }))
    type('status', 'draft')
    await wait(320)
    expect(mounted!.root.querySelector<HTMLInputElement>('input[name="discount_note"]')?.value).toBe('kept')
    expect(useToast().toasts.value.length).toBeGreaterThan(0)
  })

  it('ignores patches for fields the form does not have', async () => {
    stubFetch(() => json(200, { fields: [{ type: 'text', name: 'injected' }], values: { injected: 'x', discount_note: null } }))
    await render(form([{ type: 'text', name: 'status' } as Field, note], { discount_note: 'old' }))
    type('status', 'draft')
    await wait(320)
    expect(mounted!.root.querySelector('input[name="injected"]')).toBeNull()
    expect(mounted!.root.querySelector<HTMLInputElement>('input[name="discount_note"]')?.value).toBe('')
  })

  it('disables a field until its dependencies have a value, and sends them with its options', async () => {
    const calls = stubFetch((url) => (url.includes('/options/') ? json(200, { items: [{ value: 9, label: 'A4' }], hasMore: false }) : json(200, { fields: [], values: { model_id: null } })))
    await render(form([brand, model], { brand_id: null, model_id: null }))
    const trigger = () => mounted!.root.querySelector<HTMLButtonElement>('[data-xk-field="model_id"] button')!
    expect(trigger().disabled || trigger().getAttribute('data-disabled') !== null).toBe(true)
    mounted!.unmount()
    await render(form([brand, model], { brand_id: 3, model_id: null }))
    expect(trigger().disabled).toBe(false)
    trigger().click()
    await flush(10)
    const options = calls.find((call) => call.url.includes('/options/model_id'))
    expect(options?.url).toBe(`${ENDPOINT}/options/model_id?limit=25&values[brand_id]=3`)
  })

  it('never puts a password it depends on into the options URL (a GET query lands in logs)', async () => {
    const calls = stubFetch((url) => (url.includes('/options/') ? json(200, { items: [], hasMore: false }) : json(200, { fields: [], values: {} })))
    const pin = { type: 'text', inputType: 'password', name: 'pin' } as Field
    const dependent = { ...model, dependsOn: ['brand_id', 'pin'] } as Field
    await render(form([brand, pin, dependent], { brand_id: 3, pin: '', model_id: null }))
    type('pin', 's3cret-pin')
    await wait(320)
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk-field="model_id"] button')!.click()
    await flush(10)
    const options = calls.filter((call) => call.url.includes('/options/model_id'))
    expect(options.length).toBeGreaterThan(0)
    for (const call of calls) {
      expect(call.url).not.toContain('s3cret-pin')
    }
    expect(options[0]!.url).toBe(`${ENDPOINT}/options/model_id?limit=25&values[brand_id]=3`)
  })
})
