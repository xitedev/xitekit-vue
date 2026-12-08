// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Dashboard, type Detail, type Form, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { fillOnCreate, loadModalForm, modalLoadTarget, modalOptions, readFormRef, readLoadedForm } from '../src/form/modal.ts'
import { appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { keptAnywhere, recordConsole } from './helpers/leaks.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { ...appShared<SharedProps>(), notify: [] }
const ENDPOINT = '/_xk/table/admin.items'
const FORM_ENDPOINT = '/_xk/form/admin.items.edit-form'

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

describe('modal commands: reading and URLs (D59)', () => {
  it.each(fixtureDir('common/defs/formRef/valid'))('reads the valid formRef %s (as a child ref unless keyless)', (_path, ref) => {
    const childOnly = (ref as { fillFrom?: unknown; parent?: unknown }).fillFrom !== undefined || (ref as { parent?: unknown }).parent !== undefined
    expect(readFormRef(ref) === undefined).toBe(childOnly)
    // D95 item 2: `keyless` never on a field's create / edit ref.
    expect(readFormRef(ref, true) === undefined).toBe((ref as { keyless?: unknown }).keyless === true)
  })

  it('reads keyless (D95): true kept, false dropped, anything else refused', () => {
    const ref = fixture('common/defs/formRef/valid/keyless.json')
    expect(readFormRef(ref)).toEqual({ form: 'admin.invitations.form', endpoint: '/_xk/form/admin.invitations.form/7', mode: 'slideover', keyless: true })
    expect(readFormRef({ form: 'f', keyless: false })).toEqual({ form: 'f' })
    expect(readFormRef({ form: 'f', keyless: false }, true)).toEqual({ form: 'f' })
    expect(readFormRef({ form: 'f', keyless: 'true' })).toBeUndefined()
  })

  it('refuses a keyless load answered with a model, whatever the opener passed (D95)', async () => {
    stubFetch(() => json(200, editForm(7)))
    expect(await loadModalForm({ ref: { form: 'f', endpoint: '/_xk/form/invite/7', keyless: true }, key: 7 })).toEqual({ state: 'error' })
  })

  it('never sends a key for a keyless ref, whatever the opener passes (D95)', () => {
    expect(modalLoadTarget({ ref: { form: 'f', endpoint: '/_xk/form/invite/7', keyless: true, fill: { role: 'member' } }, key: 7 })).toBe('/_xk/form/invite/7?fill[role]=member')
  })

  it.each(fixtureDir('common/defs/formRef/invalid'))('refuses the invalid formRef %s', (_path, ref) => {
    expect(readFormRef(ref)).toBeUndefined()
    expect(readFormRef(ref, true)).toBeUndefined()
  })

  it('loads from /_xk/form/{form} without an endpoint, and from the endpoint when it has one', () => {
    expect(modalLoadTarget({ ref: { form: 'admin.items.edit-form' } })).toBe(FORM_ENDPOINT)
    expect(modalLoadTarget({ ref: { form: 'x', endpoint: '/_xk/forms/items' }, key: 7 })).toBe('/_xk/forms/items?key=7')
  })

  it('sends the key encoded and fill in the D58 encoding, $q replaced by the search text', () => {
    const target = modalLoadTarget({
      ref: { form: 'f', fill: { name: '$q', active: true, archived: false, brand_id: 3, note: null } },
      key: 'a b+c',
      search: 'pump 5',
    })
    expect(target).toBe('/_xk/form/f?key=a%20b%2Bc&fill[name]=pump%205&fill[active]=1&fill[archived]=0&fill[brand_id]=3&fill[note]=')
    expect(modalLoadTarget({ ref: { form: 'f', fill: { name: '$q' } } })).toBe('/_xk/form/f?fill[name]=')
  })

  it('drops a formRef whose fill number has no D58 wire form', () => {
    expect(readFormRef({ form: 'f', fill: { qty: 3 } })).toBeDefined()
    expect(readFormRef({ form: 'f', fill: { qty: 1.5 } })).toBeUndefined()
  })

  it('builds no URL for a key outside the spec', () => {
    expect(modalLoadTarget({ ref: { form: 'f' }, key: 2 ** 60 })).toBeUndefined()
    expect(modalLoadTarget({ ref: { form: 'f' }, key: '' })).toBeUndefined()
    expect(modalLoadTarget({ ref: { form: 'f' }, key: 'a/b' })).toBeUndefined()
  })

  it('accepts a loaded form only with a model exactly when a key was sent', () => {
    const form = editForm(1)
    expect(readLoadedForm(form, 1)).toBeDefined()
    expect(readLoadedForm(form, '1')).toBeDefined()
    for (const path of ['form/invalid/model-version-bad-char.json', 'form/invalid/model-version-empty.json', 'form/invalid/model-version-too-long.json']) {
      const invalid = fixture<Form>(path)
      expect(readLoadedForm({ ...invalid, mode: 'modal' }, invalid.model!.key), path).toBeUndefined()
    }
    const valid = fixture<Form>('form/valid/model-version.json')
    expect(readLoadedForm({ ...valid, mode: 'modal' }, valid.model!.key)).toBeDefined()
    expect(readLoadedForm(form, 2)).toBeUndefined()
    expect(readLoadedForm(form, undefined)).toBeUndefined()
    const create = { ...form, model: undefined }
    expect(readLoadedForm(create, undefined)).toBeDefined()
    expect(readLoadedForm(create, 1)).toBeUndefined()
    expect(readLoadedForm({ kind: 'table', fields: [] }, undefined)).toBeUndefined()
    expect(readLoadedForm({ ...form, fields: [{ type: 'text', name: 'a' }, { type: 'text', name: 'a' }] }, 1)).toBeUndefined()
    expect(readLoadedForm({ ...form, preset: 'profile.edit' }, 1)).toBeUndefined()
  })

  it('applies formRef.mode over the form: page shows as a modal', () => {
    const form = { ...editForm(1), modal: { mode: 'slideover' as const, maxWidth: 'xl' as const } }
    expect(modalOptions(form, undefined)).toEqual({ mode: 'slideover', maxWidth: 'xl' })
    expect(modalOptions(form, 'page')).toEqual({ mode: 'modal', maxWidth: 'xl' })
    expect(modalOptions(form, 'modal').mode).toBe('modal')
  })
})

const LOCKED_STATE = 'locked-form-state-0123456789'

function editForm(key: number | undefined, patch: Partial<Form> = {}): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'admin.items.edit-form',
    mode: 'modal',
    title: 'Edit item',
    endpoint: '/_xk/form/admin.items',
    ...(key === undefined ? {} : { model: { key, updatedAt: '2026-12-01T10:00:00Z' } }),
    fields: [{ type: 'text', name: 'name', label: 'Name' }],
    values: { name: 'Alpha' },
    ...patch,
  } as unknown as Form
}

function itemsTable(): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    title: 'Items',
    endpoint: ENDPOINT,
    columns: [
      { type: 'text', name: 'name', title: 'Name' },
      { type: 'actions', name: 'actions' },
    ],
    buttons: {
      global: [{ key: 'create', scope: 'global', kind: 'modal', title: 'New item', modal: { form: 'admin.items.edit-form', fill: { name: '$q' } } }],
      row: [{ key: 'edit', scope: 'row', kind: 'modal', title: 'Edit', modal: { form: 'admin.items.edit-form', endpoint: FORM_ENDPOINT } }],
    },
  } as unknown as Table
}

function itemsData(names: string[] = ['Alpha', 'Beta']): TableData {
  return {
    rows: names.map((name, index) => ({ key: index + 1, cells: { name: { v: name } }, buttons: ['edit'] })),
    meta: { page: 1, perPage: 25, total: names.length, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
  } as unknown as TableData
}

interface Call {
  method: string
  url: string
  body?: unknown
}

/** Stubs `fetch` for the modal's own calls: `answer` gets each one. */
function stubFetch(answer: (call: Call) => Response | Promise<Response>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const call: Call = { method: init.method ?? 'GET', url: String(input) }
      if (typeof init.body === 'string') {
        call.body = JSON.parse(init.body)
      }
      calls.push(call)
      return answer(call)
    }),
  )
  return calls
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

async function renderTable(schema: Table = itemsTable(), data: TableData = itemsData()): Promise<void> {
  server = installInertiaServer()
  server.route('GET', '/admin/items', () => ({ page: { component: 'Test', url: '/admin/items', props: { schema, xk: app, data: itemsData(['Alpha 2', 'Beta']) } } }))
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data }, createXitekit(), '/admin/items')
  await flush(5)
}

function root(): HTMLElement {
  return mounted!.root
}

function rowButton(key: string, row = 0): HTMLButtonElement {
  return root().querySelectorAll('[data-xk="row-commands"]')[row]!.querySelector<HTMLButtonElement>(`[data-xk-command="${key}"]`)!
}

function dialog(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[data-xk="dialog"], [data-xk="drawer"]')
}

function nameInput(): HTMLInputElement {
  return dialog()!.querySelector<HTMLInputElement>('input[name="name"]')!
}

function toastTitles(): string[] {
  return useToast().toasts.value.map((toast) => String(toast.title))
}

describe('modal commands on a page table (D59)', () => {
  it('loads the row form, saves it with PUT and reloads only the data prop', async () => {
    const calls = stubFetch((call) =>
      call.method === 'GET' ? json(200, editForm(1)) : json(200, { status: 'updated', message: 'Item saved', model: { key: 1, label: 'Alpha 2', updatedAt: '2026-12-02T10:00:00Z' } }),
    )
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    expect(calls[0]).toEqual({ method: 'GET', url: `${FORM_ENDPOINT}?key=1` })
    expect(dialog()?.textContent).toContain('Edit item')
    expect(nameInput().value).toBe('Alpha')
    // While the dialog is open, the table's commands wait.
    expect(rowButton('edit', 1).disabled).toBe(true)
    nameInput().value = 'Alpha 2'
    nameInput().dispatchEvent(new Event('input'))
    await flush(2)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(15)
    expect(calls[1]).toEqual({ method: 'PUT', url: '/_xk/form/admin.items/1', body: { values: { name: 'Alpha 2' }, updatedAt: '2026-12-01T10:00:00Z' } })
    expect(toastTitles()).toContain('Item saved')
    expect(dialog()).toBeNull()
    const reload = server!.sent.at(-1)!
    expect(reload.method.toUpperCase()).toBe('GET')
    expect(reload.headers['X-Inertia-Partial-Data'] ?? reload.headers['x-inertia-partial-data']).toBe('data')
    expect(root().textContent).toContain('Alpha 2')
    expect(rowButton('edit', 1).disabled).toBe(false)
  })

  it('creates from the toolbar without a key, with the search text for $q', async () => {
    const calls = stubFetch(() => json(200, editForm(undefined, { values: { name: '' } })))
    await renderTable()
    root().querySelector<HTMLButtonElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!.click()
    await flush(10)
    expect(calls[0]).toEqual({ method: 'GET', url: '/_xk/form/admin.items.edit-form?fill[name]=' })
    expect(dialog()).not.toBeNull()
  })

  it('keeps the dialog open with the messages of a 422, and with a reload button on a 409', async () => {
    let save = json(422, { message: 'Invalid', errors: { name: ['Name is taken.'] } })
    const calls = stubFetch((call) => (call.method === 'GET' ? json(200, editForm(1)) : save))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    expect(dialog()?.textContent).toContain('Name is taken.')
    save = json(409, { conflict: true, message: 'Changed elsewhere' })
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    expect(dialog()?.textContent).toContain('Changed elsewhere')
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-reload"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.method === 'GET')).toHaveLength(2)
    expect(server!.sent).toEqual([])
  })

  it.each([
    ['a field', { name: ['Name is taken.'] }],
    ['a hidden field', { secret: ['Expired.'] }],
    ['a nested key of a field', { name: ['x'], 'name.0': ['Bad item.'] }],
  ])('offers no reload for a 422 on %s (D66)', async (_name, errors) => {
    const form = editForm(1, { fields: [{ type: 'text', name: 'name', label: 'Name' }, { type: 'text', name: 'secret', label: 'Secret', visible: false }] } as never)
    stubFetch((call) => (call.method === 'GET' ? json(200, form) : json(422, { message: 'Invalid', errors })))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    expect(dialog()).not.toBeNull()
    expect(dialog()?.querySelector('[data-xk="modal-reload"]')).toBeNull()
  })

  it('sends model.version with the save and never the lock of a 409 (D67)', async () => {
    const calls = stubFetch((call) =>
      call.method === 'GET' ? json(200, editForm(1, { model: { key: 1, updatedAt: '2026-12-01T10:00:00Z', version: 'r1' } } as never)) : json(409, { conflict: true, version: 'r3' }),
    )
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    expect(dialog()?.querySelector('[data-xk="modal-reload"]')).not.toBeNull()
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    const puts = calls.filter((call) => call.method === 'PUT')
    expect(puts.map((call) => call.body)).toEqual([
      { values: { name: 'Alpha' }, updatedAt: '2026-12-01T10:00:00Z', version: 'r1' },
      { values: { name: 'Alpha' }, updatedAt: '2026-12-01T10:00:00Z', version: 'r1' },
    ])
  })

  it('keeps the dialog open with a reload button when a 422 names no field, as a stale locked token (D66)', async () => {
    const calls = stubFetch((call) =>
      call.method === 'GET'
        ? json(200, editForm(1, { locked: { token: LOCKED_STATE } } as never))
        : json(422, { message: 'The form is out of date.', errors: { locked: ['Reload the page.'] } }),
    )
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(10)
    expect(calls.find((call) => call.method === 'PUT')!.body).toMatchObject({ locked: { token: LOCKED_STATE } })
    expect(dialog()?.textContent).toContain('Reload the page.')
    expect(dialog()?.querySelector('[data-xk="form-alert"]')?.textContent).toContain('Reload the page.')
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-reload"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.method === 'GET')).toHaveLength(2)
    expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1)
  })

  it.each([
    [404, 'Not found'],
    [403, 'You do not have access'],
    [500, 'Something went wrong'],
  ])('shows a failed load (%i) and no form', async (status, text) => {
    stubFetch(() => new Response(null, { status }))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    expect(dialog()?.querySelector('[data-xk="modal-error"]')?.textContent).toContain(text)
    expect(dialog()?.querySelector('[data-xk="submit"]')).toBeNull()
  })

  it('refuses a loaded form for another record', async () => {
    stubFetch(() => json(200, editForm(2)))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    expect(dialog()?.querySelector('[data-xk="modal-error"]')).not.toBeNull()
    expect(dialog()?.querySelector('input[name="name"]')).toBeNull()
  })

  it('follows a localHref redirect of the save answer and does not reload the table', async () => {
    stubFetch((call) => (call.method === 'GET' ? json(200, editForm(1)) : json(200, { status: 'updated', redirect: '/admin/items/1' })))
    await renderTable()
    server!.route('GET', '/admin/items/1', () => ({ page: { component: 'Test', url: '/admin/items/1', props: { schema: itemsTable(), xk: app, data: itemsData() } } }))
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(15)
    expect(server!.sent.map((request) => new URL(request.url, window.location.origin).pathname)).toEqual(['/admin/items/1'])
  })

  it('keeps the save message through a redirect to another actor\'s page, and drops the rest (docs/security.md §7)', async () => {
    stubFetch((call) => (call.method === 'GET' ? json(200, editForm(1)) : json(200, { status: 'updated', message: 'Now acting as Other', redirect: '/admin' })))
    await renderTable()
    const other = { ...app, user: { ...(app.user as object), id: 99, name: 'Other' } }
    server!.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema: itemsTable(), xk: other, data: itemsData() }, clearHistory: true } }))
    useToast().add({ title: 'Earlier toast of the first user', duration: 0 })
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(20)
    expect(toastTitles()).toEqual(['Now acting as Other'])
  })

  it('cancelling sends nothing and refreshes nothing', async () => {
    const calls = stubFetch(() => json(200, editForm(1)))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-cancel"]')!.click()
    await flush(10)
    expect(calls).toHaveLength(1)
    expect(server!.sent).toEqual([])
    expect(rowButton('edit').disabled).toBe(false)
  })
})

describe('fillOnCreate filters (D80)', () => {
  const filters = [
    { name: 'brand_id', fillOnCreate: true },
    { name: 'tags', fillOnCreate: true },
    { name: 'active', fillOnCreate: true },
    { name: 'price', fillOnCreate: true },
    { name: 'blank', fillOnCreate: true },
    { name: 'status' },
  ]

  it('takes strings, safe integers, booleans and lists of applied fillOnCreate filters, nothing else', () => {
    const meta = { filters: { brand_id: '12', tags: ['a', 'b'], active: false, price: { from: 1, to: 2 }, blank: null, status: 'open' } }
    expect(fillOnCreate(filters, meta)).toEqual({ brand_id: '12', tags: ['a', 'b'], active: false })
    expect(fillOnCreate(filters, { filters: { brand_id: 1.5, tags: [], active: 7 } })).toEqual({ active: 7 })
    expect(fillOnCreate(filters, { filters: { tags: ['a', { x: 1 }] } })).toEqual({})
  })

  it('reads malformed schemas and answers without throwing', () => {
    const meta = { filters: { brand: 'x' } }
    expect(fillOnCreate({}, meta)).toEqual({})
    expect(fillOnCreate([null, { name: ['brand'], fillOnCreate: true }, { name: 'brand', fillOnCreate: 'yes' }], meta)).toEqual({})
    expect(fillOnCreate(filters, undefined)).toEqual({})
    expect(fillOnCreate(filters, { filters: [] })).toEqual({})
  })

  it('never fills a filter over a masked column (D74)', () => {
    expect(fillOnCreate(filters, { filters: { brand_id: '12' } }, new Set(['brand_id']))).toEqual({})
  })

  it('sends a list as fill[name][] and keeps formRef.fill when the value has no wire form', () => {
    expect(modalLoadTarget({ ref: { form: 'f', fill: { brand_id: 5 } }, fill: fillOnCreate(filters, { filters: { brand_id: 1.5, tags: ['a', 'b'] } }) })).toBe('/_xk/form/f?fill[brand_id]=5&fill[tags][]=a&fill[tags][]=b')
  })

  it('fills a global modal form from the applied filter, over formRef.fill, and never a row form', async () => {
    const fixtureTable = fixture('table/valid/fill-on-create-modal.json') as unknown as Table
    const schema = { ...itemsTable(), filters: fixtureTable.filters, buttons: { ...itemsTable().buttons, global: [{ ...fixtureTable.buttons!.global![0]!, modal: { form: 'admin.items.edit-form', fill: { brand_id: null, name: '$q' } } }] } } as unknown as Table
    const data = itemsData()
    ;(data.meta as unknown as { filters: Record<string, unknown> }).filters = { brand_id: '7' }
    const calls = stubFetch((call) => (call.url.includes('/options/') ? json(200, { options: [] }) : json(200, call.url.includes('key=') ? editForm(1) : editForm(undefined, { values: { name: '' } }))))
    await renderTable(schema, data)
    root().querySelector<HTMLButtonElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!.click()
    await flush(10)
    const formCalls = (): Call[] => calls.filter((call) => call.url.startsWith('/_xk/form/'))
    expect(formCalls()[0]).toEqual({ method: 'GET', url: '/_xk/form/admin.items.edit-form?fill[brand_id]=7&fill[name]=' })
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-cancel"]')!.click()
    await flush(10)
    rowButton('edit').click()
    await flush(10)
    expect(formCalls().at(-1)).toEqual({ method: 'GET', url: `${FORM_ENDPOINT}?key=1` })
  })

  it('stops filling once the answer shows the filter cleared', async () => {
    const fixtureTable = fixture('table/valid/fill-on-create-modal.json') as unknown as Table
    const schema = { ...itemsTable(), filters: fixtureTable.filters, buttons: { ...itemsTable().buttons, global: [{ ...fixtureTable.buttons!.global![0]!, modal: { form: 'admin.items.edit-form' } }] } } as unknown as Table
    const data = itemsData()
    ;(data.meta as unknown as { filters: Record<string, unknown> }).filters = { brand_id: '7' }
    const calls = stubFetch((call) => (call.url.includes('/options/') ? json(200, { options: [] }) : json(200, editForm(undefined, { values: { name: '' } }))))
    await renderTable(schema, data)
    const create = (): void => root().querySelector<HTMLButtonElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!.click()
    create()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-cancel"]')!.click()
    await flush(10)
    // The reload answers without the filter.
    router.reload({ only: ['data'] })
    await flush(10)
    create()
    await flush(10)
    const formCalls = calls.filter((call) => call.url.startsWith('/_xk/form/'))
    expect(formCalls.map((call) => call.url)).toEqual(['/_xk/form/admin.items.edit-form?fill[brand_id]=7', '/_xk/form/admin.items.edit-form'])
  })
})

describe('created secret (D74, docs/security.md §5)', () => {
  const SECRET = 'sk-example-0001'

  function secretValue(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('[data-xk="secret-value"]')
  }

  async function createWithSecret(extra: Record<string, unknown> = {}): Promise<Call[]> {
    const calls = stubFetch((call) =>
      call.method === 'GET'
        ? json(200, editForm(undefined, { values: { name: '' } }))
        : json(201, { status: 'created', secret: { label: 'API key', value: SECRET }, ...extra }),
    )
    await renderTable()
    root().querySelector<HTMLButtonElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!.click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(15)
    return calls
  }

  it('shows it once as text, closes only through its own button, and keeps no copy anywhere', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    await createWithSecret()
    expect(secretValue()?.textContent).toBe(SECRET)
    expect(secretValue()?.tagName).toBe('CODE')
    expect(document.body.querySelector('[data-xk="secret"] input, [data-xk="secret"] textarea')).toBeNull()
    for (const attribute of ['data-private', 'data-hj-suppress', 'data-sentry-block', 'data-openreplay-obscured']) {
      expect(secretValue()?.hasAttribute(attribute), attribute).toBe(true)
    }
    expect(secretValue()?.getAttribute('data-dd-privacy')).toBe('hidden')
    expect(secretValue()?.getAttribute('data-clarity-mask')).toBe('true')
    expect(['ph-no-capture', 'rr-block', 'fs-exclude'].every((name) => secretValue()?.classList.contains(name))).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    expect(secretValue()).not.toBeNull()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(5)
    expect(secretValue()).not.toBeNull()
    expect(keptAnywhere(SECRET)).toEqual([])
    document.body.querySelector<HTMLButtonElement>('[data-xk="secret-close"]')!.click()
    await flush(15)
    expect(secretValue()).toBeNull()
    expect(document.body.innerHTML).not.toContain(SECRET)
    expect(keptAnywhere(SECRET)).toEqual([])
    expect(logged.text()).not.toContain(SECRET)
  })

  it('follows the redirect of the answer only after the dialog closes', async () => {
    await createWithSecret({ redirect: '/admin/items/9' })
    server!.route('GET', '/admin/items/9', () => ({ page: { component: 'Test', url: '/admin/items/9', props: { schema: itemsTable(), xk: app, data: itemsData() } } }))
    await flush(10)
    expect(secretValue()?.textContent).toBe(SECRET)
    expect(server!.sent).toEqual([])
    document.body.querySelector<HTMLButtonElement>('[data-xk="secret-close"]')!.click()
    await flush(15)
    expect(server!.sent.map((request) => new URL(request.url, window.location.origin).pathname)).toEqual(['/admin/items/9'])
    expect(document.body.innerHTML).not.toContain(SECRET)
  })

  it('never resends a save whose answer was lost', async () => {
    const calls = stubFetch((call) => {
      if (call.method === 'GET') {
        return json(200, editForm(undefined, { values: { name: '' } }))
      }
      throw new TypeError('network down')
    })
    await renderTable()
    root().querySelector<HTMLButtonElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!.click()
    await flush(10)
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    try {
      dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
      await flush(10)
      await vi.advanceTimersByTimeAsync(120_000)
      await flush(10)
    } finally {
      vi.useRealTimers()
    }
    expect(calls.filter((call) => call.method !== 'GET')).toHaveLength(1)
    expect(dialog()).not.toBeNull()
  })

  it('copies only to the clipboard, and a refused copy leaves no trace', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await createWithSecret()
    const copy = document.body.querySelector<HTMLButtonElement>('[data-xk="secret-copy"]')!
    copy.click()
    await flush(5)
    expect(writeText).toHaveBeenCalledWith(SECRET)
    writeText.mockRejectedValueOnce(new Error('denied'))
    copy.click()
    await flush(5)
    expect(keptAnywhere(SECRET)).toEqual([])
    expect(logged.text()).not.toContain(SECRET)
    document.body.querySelector<HTMLButtonElement>('[data-xk="secret-close"]')!.click()
    await flush(10)
    expect(document.body.innerHTML).not.toContain(SECRET)
  })
})

describe('modal commands: closing (D59)', () => {
  function cancel(): void {
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-cancel"]')!.click()
  }

  it('does not close while the save is on its way, and refreshes after it', async () => {
    let answer: (response: Response) => void = () => {}
    stubFetch((call) => (call.method === 'GET' ? json(200, editForm(1)) : new Promise<Response>((resolve) => (answer = resolve))))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(3)
    expect(dialog()!.querySelector<HTMLButtonElement>('[data-xk="modal-cancel"]')!.disabled).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(3)
    expect(dialog()).not.toBeNull()
    answer(json(200, { status: 'updated', message: 'Item saved' }))
    await flush(15)
    expect(dialog()).toBeNull()
    expect(toastTitles()).toContain('Item saved')
    expect(server!.sent).toHaveLength(1)
  })

  it('keeps the typed values when the rows reload under the dialog', async () => {
    const calls = stubFetch(() => json(200, editForm(1)))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    nameInput().value = 'Typed'
    nameInput().dispatchEvent(new Event('input'))
    const { router } = await import('@inertiajs/vue3')
    router.reload({ only: ['data'] })
    await flush(15)
    expect(calls).toHaveLength(1)
    expect(nameInput().value).toBe('Typed')
  })

  it('asks before discarding a changed form with confirmDirtyClose, and closes a clean one at once', async () => {
    stubFetch(() => json(200, editForm(1, { modal: { confirmDirtyClose: true } } as never)))
    await renderTable()
    rowButton('edit').click()
    await flush(10)
    cancel()
    await flush(5)
    expect(dialog()).toBeNull()

    rowButton('edit').click()
    await flush(10)
    nameInput().value = 'Changed'
    nameInput().dispatchEvent(new Event('input'))
    await flush(2)
    cancel()
    await flush(5)
    const confirm = document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')
    expect(document.body.textContent).toContain('You have unsaved changes')
    confirm!.click()
    await flush(5)
    expect(nameInput().value).toBe('Changed')
    cancel()
    await flush(5)
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(10)
    expect(document.body.querySelector('input[name="name"]')).toBeNull()
    expect(rowButton('edit').disabled).toBe(false)
  })
})

describe('modal commands on a detail page (D59)', () => {
  it('loads a keyless create form without the page key, POSTs it, and reloads the whole page (D95)', async () => {
    const detail = fixture<Detail>('detail/valid/modal-create-keyless.json')
    const endpoint = '/_xk/form/admin.invitations.form/7'
    const create = editForm(undefined, { id: 'admin.invitations.form', endpoint, values: { name: '' } })
    const calls = stubFetch((call) => (call.method === 'GET' ? json(200, create) : json(201, { status: 'created' })))
    server = installInertiaServer()
    server.route('GET', '/admin/organizations/7', () => ({ page: { component: 'Test', url: '/admin/organizations/7', props: { schema: detail, xk: app } } }))
    mounted = await mount(XitekitPage, { schema: detail, xk: app, errors: {} }, createXitekit(), '/admin/organizations/7')
    await flush(5)
    root().querySelector<HTMLButtonElement>('[data-xk="detail-commands"] [data-xk-command="invite"]')!.click()
    await flush(10)
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([`GET ${endpoint}`])
    nameInput().value = 'Ann'
    nameInput().dispatchEvent(new Event('input', { bubbles: true }))
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(15)
    expect(calls.at(-1)).toMatchObject({ method: 'POST', url: endpoint })
    expect(calls.some((call) => call.url.includes('key='))).toBe(false)
    const reload = server.sent.at(-1)!
    expect(new URL(reload.url, window.location.origin).pathname).toBe('/admin/organizations/7')
    expect(reload.headers['X-Inertia-Partial-Data'] ?? reload.headers['x-inertia-partial-data']).toBeUndefined()
  })

  it('still offers a keyless command on a detail page whose key cannot be sent, and no keyed one', async () => {
    const detail = fixture<Detail>('detail/valid/modal-create-keyless.json')
    detail.buttons = [...(detail.buttons as never[]), { key: 'edit', scope: 'global', kind: 'modal', title: 'Edit', modal: { form: 'admin.items.edit-form' } }] as never
    ;(detail.model as { key: unknown }).key = 'a/b'
    stubFetch(() => json(500, {}))
    mounted = await mount(XitekitPage, { schema: detail, xk: app, errors: {} }, createXitekit(), '/admin/organizations/7')
    await flush(5)
    expect(root().querySelector('[data-xk="detail-commands"] [data-xk-command="invite"]')).not.toBeNull()
    expect(root().querySelector('[data-xk="detail-commands"] [data-xk-command="edit"]')).toBeNull()
  })

  it('opens the form for model.key and reloads the whole page after a save', async () => {
    const detail = fixture<Detail>('detail/valid/item.json')
    detail.buttons = [{ key: 'edit', scope: 'global', kind: 'modal', title: 'Edit', modal: { form: 'admin.items.edit-form' } }] as never
    const key = detail.model.key as number
    const calls = stubFetch((call) => (call.method === 'GET' ? json(200, editForm(key)) : json(200, { status: 'updated' })))
    server = installInertiaServer()
    server.route('GET', '/admin/items/1', () => ({ page: { component: 'Test', url: '/admin/items/1', props: { schema: detail, xk: app } } }))
    mounted = await mount(XitekitPage, { schema: detail, xk: app, errors: {} }, createXitekit(), '/admin/items/1')
    await flush(5)
    root().querySelector<HTMLButtonElement>('[data-xk="detail-commands"] [data-xk-command="edit"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.url.startsWith('/_xk/form/')).map((call) => call.url)).toEqual([`${FORM_ENDPOINT}?key=${encodeURIComponent(String(key))}`])
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(15)
    const reload = server.sent.at(-1)!
    expect(new URL(reload.url, window.location.origin).pathname).toBe('/admin/items/1')
    expect(reload.headers['X-Inertia-Partial-Data'] ?? reload.headers['x-inertia-partial-data']).toBeUndefined()
  })
})

describe('page commands on a dashboard (D100)', () => {
  const ENDPOINT_INVITE = '/_xk/form/admin.invitations.form'

  async function renderDashboard(schema: Dashboard, answer: (call: { method: string; url: string }) => Response = () => json(404, {})) {
    const calls = stubFetch((call) => (call.url.startsWith('/_xk/form/') ? answer(call) : json(404, {})))
    server = installInertiaServer()
    server.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema, xk: app } } }))
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    return calls
  }

  function commandKeys(): string[] {
    return [...document.body.querySelectorAll<HTMLElement>('[data-xk-command]')].map((node) => node.getAttribute('data-xk-command')!)
  }

  it('shows link and modal buttons in the page header, in order', async () => {
    await renderDashboard(fixture<Dashboard>('dashboard/valid/page-buttons.json'))
    expect(commandKeys()).toEqual(['invite', 'report'])
    const link = document.body.querySelector<HTMLAnchorElement>('[data-xk-command="report"]')!
    expect(link.getAttribute('href')).toBe('/admin/reports/sales')
  })

  it.each([
    ['buttons-action', ['invite', 'report']],
    ['buttons-row-scope', ['invite']],
    ['buttons-duplicate-key', ['invite']],
  ])('drops what %s adds and never posts', async (name, keys) => {
    const calls = await renderDashboard(fixture<Dashboard>(`dashboard/invalid/${name}.json`))
    expect(commandKeys()).toEqual(keys)
    expect(document.body.querySelector('[data-xk-command="refresh"]')).toBeNull()
    expect(server!.sent.filter((request) => request.method.toUpperCase() === 'POST')).toEqual([])
    expect(calls.filter((call) => call.method !== 'GET')).toEqual([])
  })

  it('an action first does not hide a valid command with the same key; at most 50 are shown', async () => {
    const schema = fixture<Dashboard>('dashboard/valid/page-buttons.json')
    await renderDashboard({ ...schema, buttons: [{ key: 'report', scope: 'global', kind: 'action', title: 'Run' }, ...(schema.buttons as unknown[])] } as Dashboard)
    expect(commandKeys()).toEqual(['invite', 'report'])
    mounted!.unmount()
    await renderDashboard(fixture<Dashboard>('dashboard/invalid/buttons-too-many.json'))
    expect(commandKeys()).toHaveLength(50)
  })

  it('loads a modal without a key even when the ref is not keyless', async () => {
    const schema = fixture<Dashboard>('dashboard/valid/page-buttons.json')
    const buttons = [{ key: 'invite', scope: 'global', kind: 'modal', title: 'Invite', modal: { form: 'admin.invitations.form' } }]
    const calls = await renderDashboard({ ...schema, buttons } as Dashboard, () => json(200, editForm(undefined)))
    document.body.querySelector<HTMLButtonElement>('[data-xk-command="invite"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.url.startsWith('/_xk/form/')).map((call) => call.url)).toEqual([ENDPOINT_INVITE])
  })

  it('refetches the lazy widgets after a save, and follows a redirect instead when the answer has one', async () => {
    const create = editForm(undefined, { id: 'admin.invitations.form', endpoint: ENDPOINT_INVITE, values: { name: '' } })
    let answer: unknown = { status: 'created' }
    const calls = await renderDashboard(fixture<Dashboard>('dashboard/valid/page-buttons.json'), (call) => (call.method === 'GET' ? json(200, create) : json(201, answer)))
    const widgetCalls = () => calls.filter((call) => call.url.includes('/widgets/')).length
    const before = widgetCalls()
    expect(before).toBeGreaterThan(0)
    document.body.querySelector<HTMLButtonElement>('[data-xk-command="invite"]')!.click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(20)
    expect(widgetCalls()).toBe(before * 2)
    server!.route('GET', '/admin/members', () => ({ page: { component: 'Test', url: '/admin/members', props: { schema: fixture<Dashboard>('dashboard/valid/page-buttons.json'), xk: app } } }))
    answer = { status: 'created', redirect: '/admin/members' }
    document.body.querySelector<HTMLButtonElement>('[data-xk-command="invite"]')!.click()
    await flush(10)
    dialog()!.querySelector<HTMLButtonElement>('[data-xk="submit"]')!.click()
    await flush(20)
    expect(new URL(server!.sent.at(-1)!.url, window.location.origin).pathname).toBe('/admin/members')
  })

  it('shows no commands for a dashboard without buttons or with an empty list', async () => {
    const schema = fixture<Dashboard>('dashboard/valid/page-buttons.json')
    await renderDashboard({ ...schema, buttons: [] } as Dashboard)
    expect(commandKeys()).toEqual([])
    mounted!.unmount()
    const without: Dashboard = { ...schema }
    delete without.buttons
    await renderDashboard(without)
    expect(commandKeys()).toEqual([])
    expect(document.body.querySelector('[data-xk="detail-commands"]')).toBeNull()
  })
})
