// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Field, type Form, type SharedProps } from '../src/index.ts'
import { canGenerate, generateRequest, generateTarget, readGenerated } from '../src/form/generate.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { i18n: {}, locale: 'en', user: { id: 1, name: 'Admin' } } as unknown as SharedProps
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function base(): Form {
  return fixture('form/valid/generator-rules-client.json') as unknown as Form
}

function withFields(form: Form, extra: unknown[], values: Record<string, unknown> = {}): Form {
  return { ...form, fields: [...form.fields, ...extra], values: { ...(form.values as object), ...values } } as unknown as Form
}

interface Call {
  url: string
  body: unknown
  headers: Record<string, string>
}

function stubFetch(answer: (call: Call) => Response | Promise<Response>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const call: Call = { url: String(input), body: JSON.parse(String(init.body ?? 'null')), headers: init.headers as Record<string, string> }
      calls.push(call)
      return answer(call)
    }),
  )
  return calls
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

async function render(schema: Form): Promise<HTMLElement> {
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/items/create')
  await flush()
  return mounted.root
}

function button(name: string): HTMLButtonElement | null {
  return mounted!.root.querySelector<HTMLButtonElement>(`[data-xk-field="${name}"] [data-xk="generate"]`)
}

function input(name: string): HTMLInputElement {
  return mounted!.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
}

describe('field generators: wire (D81)', () => {
  it('offers the button only on visible editable text inputs of a form with an endpoint, never on auth presets', () => {
    const form = base()
    const slug = form.fields.find((field) => field.name === 'slug')!
    expect(canGenerate(form, slug)).toBe(true)
    expect(canGenerate(form, { ...slug, readonly: true } as Field)).toBe(false)
    expect(canGenerate(form, { ...slug, visible: false } as Field)).toBe(false)
    expect(canGenerate(form, { ...slug, masked: true } as Field)).toBe(false)
    expect(canGenerate(form, { ...slug, inputType: 'hidden' } as Field)).toBe(false)
    expect(canGenerate({ ...form, endpoint: undefined } as unknown as Form, slug)).toBe(false)
    expect(canGenerate({ ...form, preset: 'auth.register' } as Form, slug)).toBe(false)
    expect(canGenerate(form, form.fields.find((field) => field.name === 'title'))).toBe(false)
  })

  it('posts to endpoint/generate/{name} without secrets, masked, sensitive, hidden or locked values', () => {
    expect(generateTarget('/_xk/form/a', 'slug')).toBe('/_xk/form/a/generate/slug')
    expect(generateTarget('//evil', 'slug')).toBeUndefined()
    expect(generateTarget('/_xk/form/a', '../x')).toBeUndefined()
    const form = withFields(
      { ...base(), model: { key: 7 }, locked: 'locked-state-token-0123456789' } as unknown as Form,
      [
        { type: 'text', name: 'password', inputType: 'password', confirmation: true },
        { type: 'text', name: 'tax', masked: true },
        { type: 'text', name: 'note', sensitive: true },
        { type: 'text', name: 'ref', inputType: 'hidden' },
        { type: 'text', name: 'owner', disabled: true },
      ],
      { password: 'p', password_confirmation: 'p', tax: '•••', note: 'n', ref: 'r', owner: 'o' },
    )
    const body = generateRequest(form, { ...(form.values as Record<string, unknown>), title: 'Pump' })
    expect(body.key).toBe(7)
    expect(body.values.title).toBe('Pump')
    for (const name of ['password', 'password_confirmation', 'tax', 'note', 'ref', 'owner']) {
      expect(body.values, name).not.toHaveProperty(name)
    }
  })

  it('reads only {value}, at most maxLength code points', () => {
    const slug = base().fields.find((field) => field.name === 'slug')!
    expect(readGenerated({ value: 'pump' }, slug)).toBe('pump')
    expect(readGenerated({ value: 'x'.repeat(141) }, slug)).toBeUndefined()
    expect(readGenerated({ value: 'a', extra: 1 }, slug)).toBeUndefined()
    expect(readGenerated({ value: 5 }, slug)).toBeUndefined()
  })
})

describe('field generators in a form (D81)', () => {
  it('fills the input with the answer and never saves', async () => {
    const calls = stubFetch(() => json(200, { value: 'pump-40' }))
    await render(base())
    expect(button('title')).toBeNull()
    button('slug')!.click()
    await flush(5)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('/_xk/form/admin.items.create-form/generate/slug')
    expect(calls[0]!.headers['X-Xitekit']).toBe('1')
    expect(input('slug').value).toBe('pump-40')
  })

  it('shows 422 errors like a save and an error for other failures, leaving the value', async () => {
    let answer: Response = json(422, { message: 'Invalid', errors: { title: ['Title is needed for the slug.'] } })
    stubFetch(() => answer)
    await render(base())
    button('slug')!.click()
    await flush(5)
    expect(mounted!.root.querySelector('[data-xk-field="title"]')?.textContent).toContain('Title is needed for the slug.')
    answer = json(200, { value: 'x'.repeat(141) })
    button('slug')!.click()
    await flush(5)
    expect(input('slug').value).toBe('')
    expect(mounted!.bodyText()).toContain('Something went wrong')
  })

  it('disables the button until Retry-After after a 429', async () => {
    stubFetch(() => json(429, { message: 'Slow down.' }, { 'Retry-After': '30' }))
    await render(base())
    button('slug')!.click()
    await flush(5)
    expect(button('slug')!.disabled).toBe(true)
  })

  it('drops an answer that arrives after the user edited the field', async () => {
    let release: (response: Response) => void = () => undefined
    stubFetch(() => new Promise<Response>((resolve) => (release = resolve)))
    await render(base())
    button('slug')!.click()
    await flush(2)
    input('slug').value = 'mine'
    input('slug').dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    release(json(200, { value: 'pump-40' }))
    await flush(5)
    expect(input('slug').value).toBe('mine')
  })

  it('never reveals a password the user typed while the call was on its way', async () => {
    let release: (response: Response) => void = () => undefined
    stubFetch(() => new Promise<Response>((resolve) => (release = resolve)))
    await render(withFields(base(), [{ type: 'text', name: 'password', label: 'Password', inputType: 'password', generator: 'password' }], { password: '' }))
    button('password')!.click()
    await flush(2)
    input('password').value = 'typed-secret'
    input('password').dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    release(json(200, { value: 'S3cret-generated' }))
    await flush(5)
    expect(input('password').value).toBe('typed-secret')
    expect(input('password').type).toBe('password')
  })

  it('shows a generated password and fills its confirmation', async () => {
    stubFetch(() => json(200, { value: 'S3cret-generated' }))
    await render(withFields(base(), [{ type: 'text', name: 'password', label: 'Password', inputType: 'password', confirmation: true, generator: 'password' }], { password: '', password_confirmation: '' }))
    button('password')!.click()
    await flush(5)
    expect(input('password').value).toBe('S3cret-generated')
    expect(input('password').type).toBe('text')
    expect(input('password_confirmation').value).toBe('S3cret-generated')
  })
})
