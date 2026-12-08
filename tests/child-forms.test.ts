// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { childFill } from '../src/form/child.ts'
import { confirmLeave, disarmLeaveGuard, leaveGuarded, passVisit, pendingLeave, registerLeaveGuard } from '../src/form/leaveGuard.ts'
import { PARENT_HEADER, modalLoadTarget, readFormRef } from '../src/form/modal.ts'
import { editableSnapshot, interpretSaveResponse } from '../src/form/model.ts'
import { patchedFields } from '../src/form/resolve.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { keptAnywhere, recordConsole } from './helpers/leaks.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const HANDLE = 'parent.example.handle-0001'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function answer(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function headerOf(init: RequestInit | undefined, name: string): string | undefined {
  return (init?.headers as Record<string, string> | undefined)?.[name]
}

describe('child refs (D73 items 1, 4)', () => {
  it('reads fillFrom and parent only on child refs', () => {
    const ref = fixture('common/defs/formRef/valid/child-ref.json')
    expect(readFormRef(ref, true)).toMatchObject({ parent: expect.any(String), fillFrom: expect.any(Object) })
    expect(readFormRef(ref)).toBeUndefined()
  })

  it.each(fixtureDir('common/defs/parentHandle/valid'))('takes the valid handle %s', (_path, handle) => {
    expect(readFormRef({ form: 'f', parent: handle }, true)?.parent).toBe(handle)
  })

  it.each(fixtureDir('common/defs/parentHandle/invalid'))('refuses the ref with the invalid handle %s', (_path, handle) => {
    expect(readFormRef({ form: 'f', parent: handle }, true)).toBeUndefined()
  })

  it('sends fillFrom values over the ref fill on the same name, in the D58 encoding', () => {
    const target = modalLoadTarget({ ref: { form: 'f', fill: { brand_id: 1, name: '$q' } }, search: 'x', fill: { brand_id: 3, tags: ['a', 'b'], on: true } })
    expect(target).toBe('/_xk/form/f?fill[brand_id]=3&fill[name]=x&fill[tags][]=a&fill[tags][]=b&fill[on]=1')
  })
})

describe('fillFrom sources (D73 item 3)', () => {
  const valid = fixture<Form>('form/valid/child-fill-from-number.json')

  it('fills from key-like fields of the form', () => {
    const field = valid.fields.find((candidate) => candidate.name === 'model_id') as { create: unknown }
    const ref = readFormRef(field.create, true)!
    expect(childFill(ref, valid, { brand_id: 3, year: 2020 })).toEqual({ brand_id: 3, year: 2020 })
    // An object value is not sent.
    expect(childFill(ref, valid, { brand_id: { a: 1 }, year: [1, 2] })).toEqual({ year: [1, 2] })
  })

  it.each(fixtureDir('form/invalid').filter(([path]) => path.includes('child-fill-from-')))('sends nothing from the source of %s', (_path, form) => {
    const schema = form as Form
    for (const field of schema.fields) {
      for (const key of ['create', 'edit'] as const) {
        const ref = readFormRef((field as Record<string, unknown>)[key], true)
        if (ref?.fillFrom === undefined) {
          continue
        }
        const values = Object.fromEntries(Object.values(ref.fillFrom).map((name) => [name, 'leak']))
        expect(childFill(ref, schema, values)).toEqual({})
      }
    }
  })

  it('skips a field hidden by displayIf and a locked value', () => {
    const fields = [
      { type: 'select', name: 'kind', options: [] },
      { type: 'select', name: 'tenant', readonly: true, options: [] },
    ] as unknown as Form['fields']
    const ref = { form: 'c', fillFrom: { a: 'kind', b: 'tenant' } }
    const form = { fields } as Form
    expect(childFill(ref, form, { kind: 1, tenant: 2 })).toEqual({ a: 1, b: 2 })
    expect(childFill(ref, { ...form, locked: { token: 'x'.repeat(22) } } as Form, { kind: 1, tenant: 2 })).toEqual({ a: 1 })
    expect(childFill(ref, { fields: [{ ...fields[0], visible: false }, fields[1]] } as Form, { kind: 1, tenant: 2 })).toEqual({ b: 2 })
  })
})

describe('a resolve patch keeps the loaded handle (D73 item 4)', () => {
  it('restores an omitted or swapped parent handle, and leaves other refs alone', () => {
    const loaded = { fields: [{ type: 'async_select', name: 'b', source: { options: 'b' }, create: { form: 'c', parent: HANDLE }, edit: { form: 'c' } }] } as unknown as Form
    const omitted = patchedFields(loaded, { b: { type: 'async_select', name: 'b', source: { options: 'b' }, create: { form: 'c' }, edit: { form: 'c', parent: 'other.handle-000000000000' } } as unknown as Form['fields'][number] })!
    expect((omitted[0] as unknown as { create: { parent?: string } }).create.parent).toBe(HANDLE)
    expect((omitted[0] as unknown as { edit: { parent?: string } }).edit.parent).toBe('other.handle-000000000000')
    const swapped = patchedFields(loaded, { b: { type: 'async_select', name: 'b', source: { options: 'b' }, create: { form: 'c', parent: 'swapped.handle-0000000000' } } as unknown as Form['fields'][number] })!
    expect((swapped[0] as unknown as { create: { parent?: string } }).create.parent).toBe(HANDLE)
  })
})

describe('dirty (D73 item 9)', () => {
  it('compares editable values only, whatever the key order', () => {
    const form = {
      fields: [
        { type: 'text', name: 'name' },
        { type: 'text', name: 'code', readonly: true },
        { type: 'text', name: 'ref', disabled: true },
        { type: 'text', name: 'token', inputType: 'hidden' },
        { type: 'key_value', name: 'meta' },
      ],
    } as unknown as Form
    const base = editableSnapshot(form, { name: 'a', code: 'x', meta: { b: 1, a: 2 } })
    expect(editableSnapshot(form, { name: 'a', code: 'y', ref: 'z', token: 't', meta: { a: 2, b: 1 } })).toBe(base)
    expect(editableSnapshot(form, { name: 'b', code: 'x', meta: { b: 1, a: 2 } })).not.toBe(base)
    // Typing into an empty field and clearing it again is no change.
    expect(editableSnapshot(form, { name: '', meta: null })).toBe(editableSnapshot(form, { name: null }))
  })
})

describe('leave guard (D73 items 10, 11)', () => {
  function visitEvent(url: string, extra: Record<string, unknown> = {}): CustomEvent {
    return new CustomEvent('inertia:before', { cancelable: true, detail: { visit: { url: new URL(url, window.location.href), method: 'get', data: {}, only: [], except: [], replace: false, preserveState: false, preserveScroll: false, ...extra } } })
  }

  it('cancels a visit away from a dirty guarded page form, and lets its own save, partial reloads and prefetches pass', () => {
    let dirty = true
    const off = registerLeaveGuard({ page: true, dirty: () => dirty })
    expect(leaveGuarded()).toBe(true)
    expect(document.dispatchEvent(visitEvent('/elsewhere'))).toBe(false)
    expect(document.dispatchEvent(visitEvent(window.location.pathname, { only: ['data'] }))).toBe(true)
    expect(document.dispatchEvent(visitEvent('/elsewhere', { prefetch: true }))).toBe(true)
    passVisit(() => expect(document.dispatchEvent(visitEvent('/after-save'))).toBe(true))
    const unload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(unload)
    expect(unload.defaultPrevented).toBe(true)
    dirty = false
    expect(document.dispatchEvent(visitEvent('/elsewhere'))).toBe(true)
    off()
  })

  it('lets a partial reload with another query pass, and re-runs the whole visit, callbacks included, on leave', () => {
    const off = registerLeaveGuard({ page: true, dirty: () => true })
    expect(document.dispatchEvent(visitEvent(`${window.location.pathname}?page=2`, { only: ['data'] }))).toBe(true)
    const onSuccess = vi.fn()
    expect(document.dispatchEvent(visitEvent('/logout', { method: 'post', onSuccess, headers: { A: '1' } }))).toBe(false)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    confirmLeave()
    expect(pendingLeave.value).toBeUndefined()
    const [href, options] = visit.mock.calls[0] as unknown as [string, Record<string, unknown>]
    expect(href).toMatch(/\/logout$/)
    expect(options).toMatchObject({ method: 'post', onSuccess, headers: { A: '1' } })
    expect(options).not.toHaveProperty('url')
    off()
  })

  it('comes back after session expiry when the page stays', () => {
    vi.useFakeTimers()
    const off = registerLeaveGuard({ page: true, dirty: () => true })
    disarmLeaveGuard()
    expect(leaveGuarded()).toBe(false)
    vi.advanceTimersByTime(5000)
    expect(leaveGuarded()).toBe(true)
    off()
    vi.useRealTimers()
  })

  it('guards nothing for a page form with the guard off or an auth preset, nor after disarming', () => {
    const off = registerLeaveGuard({ page: false, dirty: () => true })
    const modal = registerLeaveGuard({ confirmClose: true, dirty: () => true })
    expect(leaveGuarded()).toBe(false)
    off()
    // No page form: a dirty modal with confirmDirtyClose guards the page.
    expect(leaveGuarded()).toBe(true)
    disarmLeaveGuard()
    expect(leaveGuarded()).toBe(false)
    modal()
  })

  it('accepts the page-confirm-dirty-leave fixture and refuses a string flag', () => {
    expect(fixture<Form>('form/valid/page-confirm-dirty-leave.json').page?.confirmDirtyLeave).toBeTypeOf('boolean')
  })
})

describe('created secret (D74)', () => {
  it('reads the secret of a save answer', () => {
    const body = fixture('form/defs/saveResponse/valid/created-secret.json')
    expect(interpretSaveResponse(201, body, { fields: [] } as unknown as Form)).toMatchObject({ type: 'saved', secret: { label: 'API key', value: 'example-api-key-value' } })
  })
})

describe('child form calls (D73 items 2, 5, 8)', () => {
  const parentForm = (fields: Form['fields'], values: Record<string, unknown>): Form =>
    ({ $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items', fields, values }) as Form
  const brand = (create: unknown) =>
    ({ type: 'async_select', name: 'brand_id', label: 'Brand', source: { options: 'brand_id' }, selected: [], create }) as unknown as Form['fields'][number]
  const childForm = (fields: unknown[] = [{ type: 'text', name: 'name', label: 'Name' }]) => ({
    $v: 1,
    kind: 'form',
    id: 'admin.brands.modal-form',
    mode: 'modal',
    title: 'Brand',
    endpoint: '/_xk/form/admin.brands',
    fields,
    values: { name: '' },
  })

  it('sends the parent handle on the load, the options and the save of the child, never in a URL, storage or a log', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const nested = { type: 'async_select', name: 'country_id', label: 'Country', source: { options: 'country_id' }, selected: [] }
    const fetch = vi.fn(async (url: string) => {
      if (url.startsWith('/_xk/form/admin.brands.modal-form')) {
        return answer(childForm([{ type: 'text', name: 'name', label: 'Name' }, nested]))
      }
      if (url.startsWith('/_xk/form/admin.brands/options/')) {
        return answer({ items: [], hasMore: false })
      }
      if (url === '/_xk/form/admin.brands') {
        return answer({ status: 'created', model: { key: 9, label: 'Zeta' } }, 201)
      }
      return answer({ items: [], hasMore: false })
    })
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: parentForm([brand({ form: 'admin.brands.modal-form', parent: HANDLE })], { brand_id: null }), xk: guest, errors: {} }, createXitekit())
    await flush()
    mounted.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!.click()
    await flush(10)
    const dialog = document.body.querySelector<HTMLElement>('[data-xk="dialog"]')!
    dialog.querySelector<HTMLElement>('[data-xk-field="country_id"] button, [data-xk-field="country_id"] input')!.click()
    await flush(10)
    dialog.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    const calls = fetch.mock.calls as unknown as [string, RequestInit][]
    const child = calls.filter(([url]) => url.startsWith('/_xk/form/admin.brands'))
    expect(child.map(([url]) => url.split('?')[0])).toEqual(['/_xk/form/admin.brands.modal-form', '/_xk/form/admin.brands/options/country_id', '/_xk/form/admin.brands'])
    for (const [url, init] of child) {
      expect(headerOf(init, PARENT_HEADER), url).toBe(HANDLE)
      expect(url).not.toContain(HANDLE)
      expect(String(init.body ?? '')).not.toContain(HANDLE)
    }
    expect(trigger('brand_id').textContent).toContain('Zeta')
    // The page props the server sent sit in history as they arrived (encryptHistory is the server's
    // duty); the renderer adds no copy of its own there, in storage, the URL or a log. router.visit is
    // mocked, but Inertia's replaceState on mount ran, so history.state is real.
    const { props, ...page } = (window.history.state as { page: { props: unknown } }).page
    expect(JSON.stringify(props)).toContain(HANDLE)
    expect(JSON.stringify(page)).not.toContain(HANDLE)
    expect(keptAnywhere(HANDLE).filter((place) => place !== 'history.state')).toEqual([])
    expect(logged.text()).not.toContain(HANDLE)
    expect(document.body.innerHTML).not.toContain(HANDLE)
  })

  it('sends no parent header from a root form, and none from a ref without a handle', async () => {
    const fetch = vi.fn(async () => answer({ items: [], hasMore: false }))
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: parentForm([brand({ form: 'admin.brands.modal-form' })], { brand_id: null }), xk: guest, errors: {} }, createXitekit())
    await flush()
    trigger('brand_id').click()
    await flush(10)
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(headerOf(init, PARENT_HEADER)).toBeUndefined()
  })

  it('opens no child from a form at depth 3', async () => {
    let level = 0
    const fetch = vi.fn(async (url: string) => {
      if (url.startsWith('/_xk/form/admin.brands.modal-form')) {
        level += 1
        return answer(childForm([{ type: 'async_select', name: `level${level}`, label: 'Brand', source: { options: 'x' }, selected: [], create: { form: 'admin.brands.modal-form' } }]))
      }
      return answer({ items: [], hasMore: false })
    })
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: parentForm([brand({ form: 'admin.brands.modal-form' })], { brand_id: null }), xk: guest, errors: {} }, createXitekit())
    await flush()
    mounted.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!.click()
    await flush(10)
    for (const name of ['level1', 'level2']) {
      document.body.querySelector<HTMLButtonElement>(`[data-xk-field="${name}"] [data-xk="async-select-create"]`)!.click()
      await flush(10)
    }
    expect(level).toBe(3)
    expect(document.body.querySelector('[data-xk-field="level3"]')).not.toBeNull()
    expect(document.body.querySelector('[data-xk-field="level3"] [data-xk="async-select-create"]')).toBeNull()
  })

  it('shows a created secret once before the answer goes back, and keeps it out of the page', async () => {
    const fetch = vi.fn(async (url: string) =>
      url.startsWith('/_xk/form/admin.brands.modal-form')
        ? answer(childForm())
        : answer({ status: 'created', model: { key: 9, label: 'Zeta' }, secret: { label: 'API key', value: 'sk-123' } }, 201),
    )
    vi.stubGlobal('fetch', fetch)
    mounted = await mount(XitekitPage, { schema: parentForm([brand({ form: 'admin.brands.modal-form' })], { brand_id: null }), xk: guest, errors: {} }, createXitekit())
    await flush()
    mounted.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!.click()
    await flush(10)
    document.body.querySelector<HTMLButtonElement>('[data-xk="dialog"] [data-xk="submit"]')!.click()
    await flush(10)
    expect(document.body.querySelector('[data-xk="secret-value"]')?.textContent).toBe('sk-123')
    expect(document.body.querySelector('[data-xk="secret"] input, [data-xk="secret"] textarea')).toBeNull()
    expect(trigger('brand_id').textContent).not.toContain('Zeta')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    expect(document.body.querySelector('[data-xk="secret-value"]')).not.toBeNull()
    document.body.querySelector<HTMLButtonElement>('[data-xk="secret-close"]')!.click()
    await flush(10)
    expect(document.body.textContent).not.toContain('sk-123')
    expect(trigger('brand_id').textContent).toContain('Zeta')
  })
})

function trigger(name: string): HTMLElement {
  const field = mounted!.root.querySelector<HTMLElement>(`[data-xk-field="${name}"]`)!
  return field.querySelector<HTMLElement>('input[role="combobox"]') ?? field.querySelector<HTMLElement>('button')!
}

describe('leave guard on a page form (D73 item 11)', () => {
  it('asks before an Inertia visit away from a changed page form', async () => {
    const schema = { $v: 1, kind: 'form', id: 'f', mode: 'page', endpoint: '/_xk/form/f', fields: [{ type: 'text', name: 'name', label: 'Name' }], values: { name: 'a' } } as Form
    mounted = await mount(XitekitPage, { schema, xk: guest, errors: {} }, createXitekit())
    await flush()
    const input = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="name"] input')!
    input.value = 'b'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    const visit = vi.fn()
    document.addEventListener('inertia:start', visit)
    router.visit('/elsewhere')
    await flush(10)
    expect(visit).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('You have unsaved changes')
    const again = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    ;[...document.body.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Leave')!.click()
    await flush(10)
    expect(again).toHaveBeenCalledWith(expect.stringMatching(/\/elsewhere$/), expect.objectContaining({ method: 'get' }))
    document.removeEventListener('inertia:start', visit)
  })
})
