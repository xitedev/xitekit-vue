// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function form(patch: Partial<Form> = {}): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'admin.clients.edit',
    mode: 'page',
    endpoint: '/_xk/form/admin.clients',
    model: { key: 12, updatedAt: '2026-12-01T10:00:00Z' },
    fields: [
      { type: 'text', name: 'name', label: 'Name' },
      { type: 'phone', name: 'phone', label: 'Phone', masked: true, mask: { kind: 'phone', keep: 2 }, revealable: true },
      { type: 'text', name: 'tax', label: 'Tax id', masked: true },
    ],
    values: { name: 'Client', phone: '•••• 67', tax: '•••' },
    ...patch,
  } as unknown as Form
}

async function render(schema: Form): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors: {} }, createXitekit())
  await flush()
  return mounted
}

function submit(): void {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

describe('form reveal (§6a.5)', () => {
  it('reveals a masked revealable field of a stored record on demand, display-only', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ value: { number: '+380501234567', country: 'UA' } }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(form())
    const toggles = page.root.querySelectorAll<HTMLButtonElement>('[data-xk="field-reveal-toggle"]')
    expect(toggles.length).toBe(1)
    expect(toggles[0]!.getAttribute('aria-label')).toBe('Show: Phone')
    toggles[0]!.click()
    await flush(5)
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/_xk/form/admin.clients/reveal')
    expect(JSON.parse(String(init.body))).toEqual({ key: 12, column: 'phone' })
    expect(page.root.querySelector('[data-xk="field-revealed"]')?.textContent).toBe('+380 50 123 4567')
    submit()
    await flush()
    // The masked field stays unsent, revealed or not.
    expect((visit.mock.calls[0]![1] as { data: { values: Record<string, unknown> } }).data.values).toEqual({ name: 'Client' })
    page.root.querySelector<HTMLButtonElement>('[data-xk="field-reveal-toggle"]')!.click()
    await flush()
    expect(page.root.querySelector('[data-xk="field-revealed"]')).toBeNull()
  })

  it('drops a revealed value when the record is saved or reloaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ value: null }), { status: 200 })))
    const schema = shallowRef(form())
    const Host = defineComponent(() => () => h(XitekitPage, { schema: schema.value, xk: guest, errors: {} }))
    mounted = await mount(Host, {}, createXitekit())
    await flush()
    const page = mounted
    page.root.querySelector<HTMLButtonElement>('[data-xk="field-reveal-toggle"]')!.click()
    await flush(5)
    expect(page.root.querySelector('[data-xk="field-revealed"]')?.textContent).toBe('—')
    expect(page.root.querySelector('[data-xk="field-reveal-toggle"]')?.getAttribute('aria-pressed')).toBe('true')
    schema.value = form({ model: { key: 12, updatedAt: '2026-12-02T10:00:00Z' } } as Partial<Form>)
    await flush()
    expect(page.root.querySelector('[data-xk="field-revealed"]')).toBeNull()
  })

  it('offers no reveal without a stored record or the revealable flag, and shows nothing after a refusal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'No.' }), { status: 403 })))
    const create = await render(form({ model: undefined } as Partial<Form>))
    expect(create.root.querySelector('[data-xk="field-reveal-toggle"]')).toBeNull()
    mounted!.unmount()
    const page = await render(form())
    page.root.querySelector<HTMLButtonElement>('[data-xk="field-reveal-toggle"]')!.click()
    await flush(5)
    expect(page.root.querySelector('[data-xk="field-revealed"]')).toBeNull()
  })
})

describe('throttled save (D50)', () => {
  it('counts down Retry-After on a modal save and keeps submit disabled until then', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetch = vi.fn(async () => new Response(JSON.stringify({ message: 'Too many.' }), { status: 429, headers: { 'Retry-After': '3' } }))
    vi.stubGlobal('fetch', fetch)
    const { default: ModalForm } = await import('../src/form/ModalForm.vue')
    mounted = await mount(ModalForm, { form: form({ mode: 'modal' } as Partial<Form>) }, createXitekit())
    await flush()
    const button = (): HTMLButtonElement => mounted!.root.querySelector<HTMLButtonElement>('[data-xk="submit"]')!
    button().click()
    await flush(5)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(mounted.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('Too many.')
    expect(button().getAttribute('aria-disabled')).toBe('true')
    expect(button().textContent).toContain('Try again in 3 s')
    await vi.advanceTimersByTimeAsync(1000)
    await flush()
    expect(button().textContent).toContain('Try again in 2 s')
    button().click()
    await flush()
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2100)
    await flush()
    button().click()
    await flush(5)
    expect(fetch).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(3100)
    await flush()
    expect(button().getAttribute('aria-disabled')).toBeNull()
  })

  it('reads Retry-After of a page save answered by a 429', async () => {
    vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      ;(options as { onHttpException?: (response: unknown) => unknown }).onHttpException?.({ status: 429, headers: { 'retry-after': '5' }, data: { message: 'Slow down.' } })
    })
    const page = await render(form())
    submit()
    await flush()
    const button = page.root.querySelector<HTMLButtonElement>('[data-xk="submit"]')!
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.textContent).toContain('Try again in 5 s')
  })
})
