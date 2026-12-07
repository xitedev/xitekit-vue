// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { loadFilterOptions } from '../src/table/options.ts'
import { optionsTarget } from '../src/table/query.ts'
import { currentValues, keyValue, minInput, optionKey, pageLimit, readFieldOption, readFieldOptions } from '../src/form/asyncSelect.ts'
import { fixture } from './helpers/fixtures.ts'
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

describe('async select codec', () => {
  it('keys values by JSON type, so 1, "1" and true stay distinct', () => {
    expect([optionKey(1), optionKey('1'), optionKey(true)]).toEqual(['n:1', 's:1', 'b:true'])
    expect(keyValue('n:1')).toBe(1)
    expect(keyValue('s:1')).toBe('1')
    expect(keyValue('b:false')).toBe(false)
    expect(keyValue('s:')).toBe('')
    for (const bad of ['n:1.5', 'n:01', 'n:9007199254740993', 'b:yes', 'x:1', '1', '', null, 1, '__proto__']) {
      expect(keyValue(bad), String(bad)).toBeUndefined()
    }
  })

  it('reads options with their raw values and refuses anything else', () => {
    expect(readFieldOption({ value: 3, label: 'Acme', depth: 1 })).toEqual({ value: 3, label: 'Acme', depth: 1 })
    for (const bad of [{ value: 1.5, label: 'x' }, { value: 'a' }, { value: 'a', label: 'A', html: '<b>' }, { value: 'a', label: 'A', disabled: 'yes' }, { value: 'a', label: 'A', depth: -1 }, null, 'a']) {
      expect(readFieldOption(bad), JSON.stringify(bad)).toBeUndefined()
    }
    expect(readFieldOptions([{ value: 1, label: 'One' }, { value: {}, label: 'x' }])).toEqual([{ value: 1, label: 'One' }])
    expect(readFieldOptions('x')).toEqual([])
  })

  it('reads the current value, the page limit and the minimum input', () => {
    expect(currentValues(3, false)).toEqual([3])
    expect(currentValues(null, false)).toEqual([])
    expect(currentValues([1, 'a', 1.5, {}], true)).toEqual([1, 'a'])
    expect(currentValues(1, true)).toEqual([])
    expect([pageLimit(20), pageLimit(0), pageLimit(101), pageLimit('5')]).toEqual([20, 25, 25, 25])
    expect([minInput(2), minInput(0), minInput(-1), minInput(1.5)]).toEqual([2, 0, 0, 0])
  })
})

function form(fields: Form['fields'], values: Record<string, unknown>, endpoint = '/_xk/form/admin.items.edit'): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint, fields, values } as Form
}

const BRAND = fixture<Form['fields'][number]>('field/valid/async-select.json')

function answer(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function stubFetch(handler: (url: string) => Response): ReturnType<typeof vi.fn> {
  const fetch = vi.fn(async (url: string) => handler(url))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

async function render(schema: Form, errors: Record<string, string> = {}, onSessionExpired = vi.fn()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit({ onSessionExpired }))
  await flush()
  return mounted
}

function trigger(name: string): HTMLElement {
  const field = mounted!.root.querySelector<HTMLElement>(`[data-xk-field="${name}"]`)!
  return field.querySelector<HTMLElement>('input[role="combobox"]') ?? field.querySelector<HTMLElement>('button')!
}

async function open(name: string): Promise<HTMLElement[]> {
  trigger(name).click()
  await flush(10)
  return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('async select field', () => {
  it('renders the spec fixture with the selected label before anything loads', async () => {
    const fetch = stubFetch(() => answer({ items: [], hasMore: false }))
    const page = await render(form([BRAND], { brand_id: 3 }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    expect(trigger('brand_id').textContent).toContain('Acme')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('loads options on open from {endpoint}/options/{name} with the limit and X-Xitekit, and sends the typed value', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = stubFetch(() =>
      answer({ items: [{ value: 3, label: 'Acme' }, { value: '3', label: 'Three (text)' }, { value: 7, label: 'Globex' }], hasMore: false }),
    )
    await render(form([BRAND], { brand_id: 3 }))
    const options = await open('brand_id')
    expect(fetch).toHaveBeenCalledOnce()
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/_xk/form/admin.items.edit/options/brand_id?limit=20')
    expect((init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect(init.redirect).toBe('error')
    options.find((element) => element.textContent?.includes('Three (text)'))!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ brand_id: '3' })
    ;(await open('brand_id')).find((element) => element.textContent?.includes('Globex'))!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ brand_id: 7 })
  })

  it('searches after a pause, and waits for minInputLength characters', async () => {
    const fetch = stubFetch(() => answer({ items: [{ value: 1, label: 'Acme' }], hasMore: false }))
    await render(form([{ ...BRAND, minInputLength: 2 } as Form['fields'][number]], {}))
    await open('brand_id')
    expect(fetch).not.toHaveBeenCalled()
    const search = document.body.querySelector<HTMLInputElement>('[role="listbox"]')!.closest('[data-slot="content"]')!.querySelector('input')!
    search.value = 'a'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush()
    expect(fetch).not.toHaveBeenCalled()
    search.value = 'ac me'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush()
    expect(fetch).toHaveBeenCalledOnce()
    expect(fetch.mock.calls[0]![0]).toBe('/_xk/form/admin.items.edit/options/brand_id?search=ac%20me&limit=20')
  })

  it('loads more with the cursor while hasMore', async () => {
    const fetch = stubFetch((url) =>
      url.includes('cursor=') ? answer({ items: [{ value: 2, label: 'Second' }], hasMore: false }) : answer({ items: [{ value: 1, label: 'First' }], hasMore: true, cursor: 'c1' }),
    )
    await render(form([BRAND], {}))
    await open('brand_id')
    const more = document.body.querySelector<HTMLButtonElement>('[data-xk="async-select-more"]')!
    expect(more.textContent).toContain('Load more')
    more.click()
    await flush(10)
    expect(fetch.mock.calls[1]![0]).toBe('/_xk/form/admin.items.edit/options/brand_id?limit=20&cursor=c1')
    const labels = [...document.body.querySelectorAll('[role="option"]')].map((element) => element.textContent?.trim())
    expect(labels).toEqual(['First', 'Second'])
    expect(document.body.querySelector('[data-xk="async-select-more"]')).toBeNull()
  })

  it('refuses a malformed answer as a whole and shows the error state', async () => {
    stubFetch(() => answer({ items: [{ value: 1, label: 'Ok' }, { value: 2, label: '<b>x</b>', html: true }], hasMore: false }))
    await render(form([BRAND], {}))
    const options = await open('brand_id')
    expect(options).toHaveLength(0)
    expect(document.body.textContent).toContain('Something went wrong')
  })

  it('hands 401 and 419 to onSessionExpired', async () => {
    for (const status of [401, 419]) {
      stubFetch(() => answer({}, status))
      const onSessionExpired = vi.fn()
      await render(form([BRAND], {}), {}, onSessionExpired)
      await open('brand_id')
      expect(onSessionExpired).toHaveBeenCalledWith(status)
      mounted!.unmount()
      mounted = undefined
      document.body.innerHTML = ''
    }
  })

  it('requests nothing for an endpoint or source that would leave the app', async () => {
    const fetch = stubFetch(() => answer({ items: [], hasMore: false }))
    await render(form([BRAND], {}, '//evil.example/x'))
    await open('brand_id')
    mounted!.unmount()
    document.body.innerHTML = ''
    await render(form([{ ...BRAND, source: { options: '../../x' } } as Form['fields'][number]], {}))
    await open('brand_id')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('multiple and nullable: sends a list, clears to []', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    stubFetch(() => answer({ items: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }], hasMore: false }))
    await render(form([{ ...BRAND, multiple: true, nullable: true, selected: [{ value: 1, label: 'One' }] } as Form['fields'][number]], { brand_id: [1] }))
    ;(await open('brand_id')).find((element) => element.textContent?.includes('Two'))!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ brand_id: [1, 2] })
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="select-clear"]')!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ brand_id: [] })
  })

  it('multiple: shows the picked records as tags with a remove button each', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    stubFetch(() => answer({ items: [], hasMore: false }))
    const selected = ['One', '<b>Two</b>'].map((label, index) => ({ value: index + 1, label }))
    await render(form([{ ...BRAND, multiple: true, selected } as Form['fields'][number]], { brand_id: [1, 2] }))
    const tags = [...mounted!.root.querySelectorAll<HTMLElement>('[data-xk-field="brand_id"] [data-slot="tagsItem"]')]
    expect(tags.map((tag) => tag.textContent?.trim())).toEqual(['One', '<b>Two</b>'])
    expect(tags[1]!.querySelector('b')).toBeNull()
    tags[0]!.querySelector<HTMLElement>('[data-slot="tagsItemDelete"]')!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ brand_id: [2] })
  })

  it('multiple without search keeps the select: no text input sends searches', async () => {
    stubFetch(() => answer({ items: [], hasMore: false }))
    await render(form([{ ...BRAND, multiple: true, searchable: false, selected: [] } as Form['fields'][number]], { brand_id: [] }))
    expect(mounted!.root.querySelector('[data-xk-field="brand_id"] input[role="combobox"]')).toBeNull()
  })

  it('tree: indents by depth with a connector, roots emphasised', async () => {
    stubFetch(() => answer({ items: [{ value: 1, label: 'Brakes', depth: 0 }, { value: 2, label: 'Pads', depth: 1 }, { value: 3, label: 'Front', depth: 2 }], hasMore: false }))
    await render(form([{ ...BRAND, tree: true } as Form['fields'][number]], {}))
    const options = await open('brand_id')
    const front = options.find((element) => element.textContent?.includes('Front'))!
    expect(front.querySelector<HTMLElement>('[style]')?.style.paddingInlineStart).toBe('1.25rem')
    expect(front.querySelector('[aria-hidden="true"].border-s')).not.toBeNull()
    expect(options.find((element) => element.textContent?.includes('Brakes'))!.querySelector('.font-medium')).not.toBeNull()
  })

  it('escapes labels and shows the error under the field', async () => {
    stubFetch(() => answer({ items: [{ value: 1, label: '<img src=x onerror=alert(1)>' }], hasMore: false }))
    const page = await render(form([BRAND], {}), { brand_id: 'Pick a brand.' })
    expect(page.root.querySelector('[data-xk-field="brand_id"]')?.textContent).toContain('Pick a brand.')
    await open('brand_id')
    expect(document.body.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(document.body.querySelector('[role="listbox"] img')).toBeNull()
  })

  it('binds allowed attrs on the trigger, not on the search box (D63)', async () => {
    stubFetch(() => answer({ items: [], hasMore: false }))
    await render(form([fixture<Form['fields'][number]>('field/valid/async-select-attrs.json')], { brand_id: 3 }))
    const button = trigger('brand_id')
    expect(button.getAttribute('data-test')).toBe('brand')
    expect(button.getAttribute('title')).toBe('Brand of the product')
    await open('brand_id')
    expect(document.body.querySelectorAll('[data-test="brand"]')).toHaveLength(1)
  })

  it('a masked field shows its mask, readonly, and is never sent', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = stubFetch(() => answer({ items: [], hasMore: false }))
    await render(form([{ ...BRAND, masked: true, readonly: true, mask: { kind: 'phone', keep: 0 } } as Form['fields'][number]], { brand_id: '•••' }))
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="brand_id"] input')!
    expect(input.value).toBe('•••')
    expect(input.readOnly).toBe(true)
    expect(await saved(visit)).not.toHaveProperty('brand_id')
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('async select create and edit (D59 forms)', () => {
  const brandForm = (key?: number) => ({
    $v: 1,
    kind: 'form',
    id: 'admin.brands.modal-form',
    mode: 'modal',
    title: 'Brand',
    endpoint: '/_xk/form/admin.brands',
    ...(key === undefined ? {} : { model: { key, updatedAt: '2026-12-01T10:00:00Z' } }),
    fields: [{ type: 'text', name: 'name', label: 'Name' }],
    values: { name: key === undefined ? '' : 'Acme' },
  })

  function dialog(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('[data-xk="dialog"], [data-xk="drawer"]')
  }

  async function submitDialog(): Promise<void> {
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
  }

  it('creates a record with the search text filled in and selects it, without leaving the page', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = stubFetch((url) => {
      if (url.startsWith('/_xk/form/admin.brands.modal-form')) {
        return answer(brandForm())
      }
      if (url === '/_xk/form/admin.brands') {
        return answer({ status: 'created', model: { key: 9, label: 'Zeta' }, redirect: '/brands/9' }, 201)
      }
      return answer({ items: [], hasMore: false })
    })
    await render(form([BRAND], { brand_id: 3, title: 'typed' }))
    await open('brand_id')
    const search = document.body.querySelector<HTMLInputElement>('[role="listbox"]')!.closest('[data-slot="content"]')!.querySelector('input')!
    search.value = ' Zeta '
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    // Closing the menu clears its search box; `$q` keeps the last search.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    search.value = ''
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    const create = mounted!.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!
    expect(create.getAttribute('aria-label')).toBe('Create: Brand')
    create.click()
    await flush(10)
    expect(fetch.mock.calls.map(([url]) => url)).toContain('/_xk/form/admin.brands.modal-form?fill[name]=Zeta')
    expect(dialog()).not.toBeNull()
    await submitDialog()
    expect(dialog()).toBeNull()
    // The nested save neither redirects nor reloads; the outer form now holds the new key.
    expect(visit).not.toHaveBeenCalled()
    expect(trigger('brand_id').textContent).toContain('Zeta')
    expect(await saved(visit)).toEqual({ brand_id: 9 })
  })

  it('attaches the create button to the menu as an input-group addon', async () => {
    stubFetch(() => answer({ items: [], hasMore: false }))
    await render(form([BRAND], { brand_id: 3 }))
    const group = mounted!.root.querySelector('[data-xk-field="brand_id"] [data-xk="select-group"]')!
    expect(group.querySelector('[data-xk="async-select-create"]')).not.toBeNull()
    expect(group.querySelector('[data-xk-async-select="brand_id"]')).not.toBeNull()
  })

  it('tags without addons keep their end corners', async () => {
    stubFetch(() => answer({ items: [], hasMore: false }))
    const plain = { ...BRAND, create: null, multiple: true, selected: [] } as Form['fields'][number]
    await render(form([plain], { brand_id: [] }))
    const menu = mounted!.root.querySelector('[data-xk-async-select="brand_id"]')!.closest('[data-slot="base"]')!
    expect(menu.className).toContain('rounded-e-md!')
    expect(mounted!.root.querySelector('[data-xk="async-select-create"]')).toBeNull()
  })

  it('adds a created record to a multiple value', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    stubFetch((url) => (url.startsWith('/_xk/form/admin.brands.modal-form') ? answer(brandForm()) : answer({ status: 'created', model: { key: 'z', label: 'Zeta' } }, 201)))
    await render(form([{ ...BRAND, multiple: true, selected: [] } as Form['fields'][number]], { brand_id: ['a'] }))
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!.click()
    await flush(10)
    await submitDialog()
    expect(await saved(visit)).toEqual({ brand_id: ['a', 'z'] })
  })

  it('closes on a save without a model and keeps the value', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    stubFetch((url) => (url.startsWith('/_xk/form/admin.brands.modal-form') ? answer(brandForm()) : new Response(null, { status: 204 })))
    await render(form([BRAND], { brand_id: 3 }))
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="async-select-create"]')!.click()
    await flush(10)
    await submitDialog()
    expect(dialog()).toBeNull()
    expect(await saved(visit)).toEqual({ brand_id: 3 })
  })

  it('labels the shown value when the answer key differs in JSON type only', async () => {
    stubFetch((url) => (url.startsWith('/_xk/form/admin.brands.modal-form') ? answer(brandForm(3)) : answer({ status: 'updated', model: { key: 3, label: 'Renamed' } })))
    await render(form([{ ...BRAND, create: null, selected: [{ value: '3', label: 'Old' }], edit: { form: 'admin.brands.modal-form' } } as Form['fields'][number]], { brand_id: '3' }))
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="async-select-edit"]')!.click()
    await flush(10)
    await submitDialog()
    expect(trigger('brand_id').textContent).toContain('Renamed')
  })

  it('edits the selected record and takes its new label; no buttons when locked', async () => {
    const fetch = stubFetch((url) => (url.startsWith('/_xk/form/admin.brands.modal-form') ? answer(brandForm(3)) : answer({ status: 'updated', model: { key: 3, label: 'Acme Corp' } })))
    await render(form([{ ...BRAND, create: null, edit: { form: 'admin.brands.modal-form' } } as Form['fields'][number]], { brand_id: 3 }))
    expect(mounted!.root.querySelector('[data-xk="async-select-create"]')).toBeNull()
    const edit = mounted!.root.querySelector<HTMLButtonElement>('[data-xk="async-select-edit"]')!
    expect(edit.getAttribute('aria-label')).toBe('Edit: Acme')
    edit.click()
    await flush(10)
    expect(fetch.mock.calls.map(([url]) => url)).toContain('/_xk/form/admin.brands.modal-form?key=3')
    await submitDialog()
    expect(trigger('brand_id').textContent).toContain('Acme Corp')
    mounted!.unmount()
    mounted = undefined
    await render(form([{ ...BRAND, readonly: true, edit: { form: 'admin.brands.modal-form' } } as Form['fields'][number]], { brand_id: 3 }))
    expect(mounted!.root.querySelector('[data-xk="async-select-create"], [data-xk="async-select-edit"]')).toBeNull()
  })
})

describe('async select options under the record key (D94)', () => {
  const MODEL = { ...BRAND, name: 'model_id', label: 'Model', source: { options: 'model_id' } } as Form['fields'][number]

  function edit(fields: Form['fields'], values: Record<string, unknown>, key: string | number = 12): Form {
    return { ...form(fields, values), model: { key, updatedAt: '2026-12-01T10:00:00Z' } } as Form
  }

  it('writes key after search, limit and cursor and before values, as the spec fixture', () => {
    const request = fixture<{ key: string; limit: number; search: string; values: Record<string, unknown> }>('options/defs/request/valid/record-key.json')
    expect(optionsTarget('/_xk/form/x', 'model_id', { ...request, cursor: 'c1' })).toBe('/_xk/form/x/options/model_id?search=wid&limit=20&cursor=c1&key=12&values[brand_id]=3')
    expect(optionsTarget('/_xk/form/x', 'model_id', {})).toBe('/_xk/form/x/options/model_id')
    expect(optionsTarget('/_xk/form/x', 'model_id', { key: 'a b' })).toBe('/_xk/form/x/options/model_id?key=a%20b')
    for (const key of ['', '.', '..', 'a/b', 'a\\b', 'x'.repeat(192), 2 ** 60]) {
      expect(optionsTarget('/_xk/form/x', 'model_id', { key })).toBeUndefined()
    }
  })

  it('never sends key with filter options', async () => {
    const fetch = stubFetch(() => answer({ items: [], hasMore: false }))
    await loadFilterOptions('/_xk/table/items', 'brand_id', { key: 12 } as never)
    expect(fetch.mock.calls[0]![0]).toBe('/_xk/table/items/options/brand_id')
  })

  it('a 404 stops only that field; a 403 stops every options call of the form', async () => {
    const fetch = stubFetch((url) => answer({}, url.includes('/options/brand_id') ? 404 : 403))
    await render(edit([BRAND, MODEL], { brand_id: 3, model_id: null }))
    await open('brand_id')
    expect(fetch.mock.calls.map((call) => call[0])).toEqual(['/_xk/form/admin.items.edit/options/brand_id?limit=20&key=12'])
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    await open('brand_id')
    expect(fetch).toHaveBeenCalledTimes(1)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    await open('model_id')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1]![0]).toBe('/_xk/form/admin.items.edit/options/model_id?limit=20&key=12')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    await open('model_id')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(document.body.textContent).toContain('Something went wrong')
  })

  it('a create form sends no key, and a 403 there does not stop the next call', async () => {
    const fetch = stubFetch(() => answer({}, 403))
    await render(form([BRAND], { brand_id: null }))
    await open('brand_id')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    await open('brand_id')
    expect(fetch.mock.calls.map((call) => call[0])).toEqual(['/_xk/form/admin.items.edit/options/brand_id?limit=20', '/_xk/form/admin.items.edit/options/brand_id?limit=20'])
  })
})
