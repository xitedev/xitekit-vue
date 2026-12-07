// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { keptAnywhere, recordConsole } from './helpers/leaks.ts'
import { appShared, dictionary } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { ...appShared<SharedProps>(), notify: [] }
const ENDPOINT = '/_xk/table/admin.items'
const RAW_PHONE = '+380501234567'
const SHOWN_PHONE = '+380 50 123 4567'
const TOKEN = 'selection-token-0123456789'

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

function table(patch: Record<string, unknown> = {}): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    title: 'Items',
    endpoint: ENDPOINT,
    columns: [
      { type: 'checkbox', name: 'select' },
      { type: 'drag_handle', name: 'handle' },
      { type: 'text', name: 'name', title: 'Name', sortable: true },
      { type: 'text', name: 'phone', title: 'Phone', masked: true, mask: { kind: 'phone', keep: 2 }, revealable: true, sortable: false, filterable: false, searchable: false },
      { type: 'text', name: 'email', title: 'Email', masked: true, mask: { kind: 'email' }, sortable: false, filterable: false, searchable: false },
    ],
    filters: [{ type: 'text', name: 'code', title: 'Code' }],
    search: { enabled: true },
    selectable: true,
    sortableRows: true,
    sort: { default: 'position', allowed: ['position', 'name'] },
    pagination: { perPage: 25 },
    actions: [
      { key: 'publish', scope: 'bulk', kind: 'action', title: 'Publish', confirm: false },
      { key: 'archive', scope: 'bulk', kind: 'action', title: 'Archive', confirm: { title: 'Archive them?', message: 'They will be hidden.' } },
      { key: 'label', scope: 'bulk', kind: 'action', title: 'Label', description: 'Adds a <b>label</b>. <a href="javascript:alert(1)">x</a><img src=x>', size: 8, class: 'tracking-wide', fields: [{ type: 'text', name: 'label', label: 'Label' }] },
      { key: 'later', scope: 'bulk', kind: 'action', title: 'Later', fields: [{ type: 'file', name: 'at', label: 'At' }] },
    ],
    ...patch,
  } as unknown as Table
}

function data(names: string[] = ['Alpha', 'Beta', 'Gamma'], meta: Record<string, unknown> = {}, rowPatch: Record<number, Record<string, unknown>> = {}): TableData {
  return {
    rows: names.map((name, index) => ({
      key: index + 1,
      cells: { name: { v: name }, phone: { v: '•••• •• 67', masked: true }, email: { v: 'a•••@•••', masked: true } },
      ...rowPatch[index + 1],
    })),
    meta: {
      page: 1,
      perPage: 25,
      total: names.length,
      lastPage: 1,
      sort: 'position',
      search: { term: '', fields: {}, strict: false },
      filters: {},
      ignored: [],
      selection: { count: 0, showSelected: false },
      ...meta,
    },
  } as unknown as TableData
}

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> }

/** Stubs `fetch` for `/_xk/` calls (icons answer 404). `answer` may return a promise to hold the answer. */
function stubFetch(answer: (call: Call) => Response | Promise<Response>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      const call: Call = {
        url,
        method: String(init.method ?? 'GET'),
        body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
        headers: { ...(init.headers as Record<string, string>) },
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

/** The page at `/items`; partial reloads answer `reload()` (the same rows by default). */
async function render(schema: Table = table(), initial: TableData = data(), reload: () => TableData = () => initial, xitekit = createXitekit()): Promise<Mounted> {
  server = installInertiaServer()
  server.route('GET', '/items', (request) => {
    const partial = request.headers['x-inertia-partial-data'] === 'data'
    return { page: { component: 'Test', url: '/items', props: partial ? { data: reload() } : { schema, xk: app, data: reload() } } }
  })
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data: initial }, xitekit, '/items')
  await flush(5)
  return mounted
}

function root(): HTMLElement {
  return mounted!.root
}

/** The element in the bulk aside, opening the aside first. */
async function inAside<T extends Element = HTMLElement>(selector: string): Promise<T | null> {
  if (!document.querySelector('[data-xk="bulk-selection"], [data-xk="bulk-fields"]')) {
    root().querySelector<HTMLButtonElement>('[data-xk="table-bulk-open"]')!.click()
    await settle()
  }
  return document.querySelector<T>(selector)
}

function toasts(): [string, string | undefined][] {
  return useToast().toasts.value.map((toast) => [String(toast.title), toast.description === undefined ? undefined : String(toast.description)])
}

function rowNames(): string[] {
  return [...root().querySelectorAll('tbody tr')].map((tr) => tr.querySelectorAll('td')[2]?.textContent?.trim() ?? '')
}

function rowBox(key: number): HTMLElement {
  return root().querySelector<HTMLElement>(`[data-xk="row-select"][data-xk-row-key="${key}"]`)!
}

function checked(element: Element | null): string | null {
  const box = element?.matches('[role="checkbox"]') ? element : element?.querySelector('[role="checkbox"]')
  return box?.getAttribute('aria-checked') ?? null
}

function click(element: Element | null): void {
  const target = element?.matches('button, [role="checkbox"]') ? element : element?.querySelector('button, [role="checkbox"]')
  ;(target as HTMLElement).click()
}

async function settle(times = 15): Promise<void> {
  await flush(times)
}

function selectionAnswer(count: number, extra: Record<string, unknown> = {}): Response {
  return json(200, { count, showSelected: false, ...extra })
}

describe('selection (POST {endpoint}/selection)', () => {
  it('ticking a row adds its key; the count and the tick come from the answer', async () => {
    const calls = stubFetch(() => selectionAnswer(1))
    await render()
    expect(root().querySelector('[data-xk="table-selected"]')?.textContent).toBe('Selected: 0')
    click(rowBox(2))
    await settle()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe(`${ENDPOINT}/selection`)
    expect(calls[0]!.method).toBe('POST')
    expect(calls[0]!.body).toEqual({ op: 'add', keys: [2] })
    expect(calls[0]!.headers['X-Xitekit']).toBe('1')
    expect(calls[0]!.headers['Content-Type']).toBe('application/json')
    expect(root().querySelector('[data-xk="table-selected"]')?.textContent).toBe('Selected: 1')
    expect(checked(rowBox(2))).toBe('true')
    expect(checked(rowBox(1))).toBe('false')
  })

  it.each([
    [403, 'You do not have access'],
    [404, 'Not found'],
    [500, 'Something went wrong'],
  ])('a %i leaves the tick and the count as they were, with an error toast', async (status, title) => {
    stubFetch(() => json(status, { message: 'x' }))
    await render()
    click(rowBox(1))
    await settle()
    expect(checked(rowBox(1))).toBe('false')
    expect(root().querySelector('[data-xk="table-selected"]')?.textContent).toBe('Selected: 0')
    expect(toasts()).toEqual([[title, undefined]])
  })

  it('a 429 shows its message; a broken answer shows an error and changes nothing', async () => {
    let answer = json(429, { message: 'Slow down.' })
    stubFetch(() => answer)
    await render()
    click(rowBox(1))
    await settle()
    expect(toasts()).toEqual([['Something went wrong', 'Slow down.']])
    useToast().clear()
    answer = json(200, { count: -1, showSelected: false })
    click(rowBox(1))
    await settle()
    expect(checked(rowBox(1))).toBe('false')
    expect(toasts()).toEqual([['Something went wrong', undefined]])
  })

  it('the page checkbox adds every selectable row of the page; a row with selectable false is disabled', async () => {
    const calls = stubFetch(() => selectionAnswer(2))
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], {}, { 3: { selectable: false } }))
    expect(rowBox(3)).toBeNull()
    click(root().querySelector('[data-xk="table-select-page"]'))
    await settle()
    expect(calls[0]!.body).toEqual({ op: 'add', keys: [1, 2] })
    expect(checked(root().querySelector('[data-xk="table-select-page"]'))).toBe('true')
  })

  it('select all matching, then unticking one row: `all`, then `remove` of that key', async () => {
    let count = 3
    const calls = stubFetch((call) => selectionAnswer((call.body as { op: string }).op === 'all' ? count : (count -= 1)))
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], { total: 40, lastPage: 2 }))
    click(rowBox(1))
    await settle()
    count = 40
    click(await inAside('[data-xk="table-select-all"]'))
    await settle()
    expect(calls[1]!.body).toEqual({ op: 'all' })
    expect([1, 2, 3].map((key) => checked(rowBox(key)))).toEqual(['true', 'true', 'true'])
    expect(document.querySelector('[data-xk="table-select-all"]')).toBeNull()
    click(rowBox(2))
    await settle()
    expect(calls[2]!.body).toEqual({ op: 'remove', keys: [2] })
    expect([1, 2, 3].map((key) => checked(rowBox(key)))).toEqual(['true', 'false', 'true'])
  })

  it('clear selection sends `clear` and unticks every row', async () => {
    let next = 1
    const calls = stubFetch(() => selectionAnswer(next))
    await render()
    click(rowBox(1))
    await settle()
    next = 0
    click(await inAside('[data-xk="table-clear-selection"]'))
    await settle()
    expect(calls[1]!.body).toEqual({ op: 'clear' })
    expect(checked(rowBox(1))).toBe('false')
    expect(document.querySelector('[data-xk="table-clear-selection"]')).toBeNull()
  })

  it('show selected only: `toggleShowSelected`, then the rows load again (a partial reload of `data`)', async () => {
    stubFetch(() => json(200, { count: 2, showSelected: true }))
    let reloads = 0
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], { selection: { count: 2, showSelected: false } }), () => {
      reloads += 1
      return data(['Beta'], { selection: { count: 2, showSelected: true } })
    })
    reloads = 0
    click(await inAside('[data-xk="table-show-selected"]'))
    await settle(25)
    expect(reloads).toBe(1)
    expect(server!.requests.at(-1)!.headers['x-inertia-partial-data']).toBe('data')
    expect(rowNames()).toEqual(['Beta'])
  })

  it('the count comes from `meta.selection` of every new answer', async () => {
    await render(table(), data(['Alpha'], { selection: { count: 7, showSelected: false } }))
    expect(root().querySelector('[data-xk="table-selected"]')?.textContent).toBe('Selected: 7')
  })

  it('a table that is not selectable, or a ReadonlyTable-like view, has no checkboxes', async () => {
    stubFetch(() => selectionAnswer(0))
    await render(table({ selectable: false }))
    expect(root().querySelector('[data-xk="row-select"]')).toBeNull()
    expect(root().querySelector('[data-xk="table-selection"]')).toBeNull()
    // The schema's checkbox column is left out too.
    expect(root().querySelectorAll('thead th').length).toBe(4)
  })
})

describe('bulk commands (POST {endpoint}/actions/{key})', () => {
  async function selectOne(calls: Call[]): Promise<void> {
    click(rowBox(1))
    await settle()
    expect(calls.at(-1)!.url).toBe(`${ENDPOINT}/selection`)
  }

  it('are disabled without a selection; a command with a field type nobody renders is not shown', async () => {
    let count = 1
    stubFetch(() => selectionAnswer(count))
    await render()
    click(rowBox(1))
    await settle()
    await inAside('[data-xk="table-bulk"]')
    count = 0
    click(rowBox(1))
    await settle()
    const keys = [...document.querySelectorAll('[data-xk-bulk]')].map((button) => button.getAttribute('data-xk-bulk'))
    expect(keys).toEqual(['publish', 'archive', 'label'])
    expect((await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.disabled).toBe(true)
  })

  it('a foreground run that finishes at once: one POST with the locked state, a toast, the rows reload', async () => {
    const calls = stubFetch((call) =>
      call.url.endsWith('/selection')
        ? selectionAnswer(1, { state: { token: TOKEN } })
        : json(200, { runId: 'run-1', progress: { done: 1, total: 1, failed: 0, finished: true } }),
    )
    let reloads = 0
    await render(table(), data(), () => {
      reloads += 1
      return data()
    })
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle(25)
    expect(calls[1]!.url).toBe(`${ENDPOINT}/actions/publish`)
    expect(calls[1]!.body).toEqual({ fields: {}, background: false, state: { token: TOKEN } })
    // The lockedState token travels only in request bodies, never in a URL or in storage.
    expect(calls.some((call) => call.url.includes(TOKEN))).toBe(false)
    expect(keptAnywhere(TOKEN)).toEqual([])
    expect(calls[1]!.headers['X-Xitekit']).toBe('1')
    expect(toasts()).toEqual([['Done', undefined]])
    expect(reloads).toBe(1)
  })

  it('a 422 under the command key of a command without fields shows its message and does not retry (D66)', async () => {
    const calls = stubFetch((call) =>
      call.url.endsWith('/selection')
        ? selectionAnswer(1, { state: { token: TOKEN } })
        : json(422, { message: 'Stale.', errors: { publish: ['The selection changed, reload the page.'] } }),
    )
    let reloads = 0
    await render(table(), data(), () => {
      reloads += 1
      return data()
    })
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle(25)
    expect(reloads).toBe(1)
    expect(calls.filter((call) => call.url.endsWith('/actions/publish'))).toHaveLength(1)
    expect(calls[1]!.body).toEqual({ fields: {}, background: false, state: { token: TOKEN } })
    expect(toasts()).toEqual([['Something went wrong', 'The selection changed, reload the page.']])
  })

  it('a run without final progress is polled about every second until it finishes', async () => {
    let polls = 0
    const calls = stubFetch((call) => {
      if (call.url.endsWith('/selection')) {
        return selectionAnswer(1)
      }
      if (call.url.endsWith('/actions/publish')) {
        return json(202, { runId: 'run_2' })
      }
      polls += 1
      return json(200, { done: polls, total: 2, failed: polls === 2 ? 1 : 0, finished: polls === 2 })
    })
    await render()
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle()
    expect(polls).toBe(0)
    await new Promise((resolve) => setTimeout(resolve, 1100))
    await settle()
    expect(calls.at(-1)!.url).toBe(`${ENDPOINT}/actions/runs/run_2`)
    expect(calls.at(-1)!.method).toBe('GET')
    expect(document.querySelector('[data-xk="table-run-progress"]')?.textContent).toBe('Processed 1 of 2')
    await new Promise((resolve) => setTimeout(resolve, 1100))
    await settle()
    expect(polls).toBe(2)
    expect(toasts()).toEqual([['Done', 'Failed: 1']])
    expect(document.querySelector('[data-xk="table-run-progress"]')).toBeNull()
  }, 10000)

  it('a realtime run shows pushed progress, ignores going backwards, and confirms finished with one GET (D82)', async () => {
    let polls = 0
    const calls = stubFetch((call) => {
      if (call.url.endsWith('/selection')) {
        return selectionAnswer(1)
      }
      if (call.url.endsWith('/actions/publish')) {
        return json(202, { runId: 'run_9' })
      }
      polls += 1
      return json(200, { done: 2, total: 2, failed: 0, finished: true })
    })
    const listeners: ((payload: unknown) => void)[] = []
    const subscribed: string[] = []
    const left = vi.fn()
    const realtime = {
      subscribe: (channel: string, event: string, listener: (payload: unknown) => void) => {
        subscribed.push(`${channel} ${event}`)
        listeners.push(listener)
        return left
      },
    }
    const schema = table({ actions: [{ key: 'publish', scope: 'bulk', kind: 'action', title: 'Publish', confirm: false, realtime: true }] })
    await render(schema, data(), undefined, createXitekit({ realtime }))
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle()
    expect(subscribed).toEqual(['xk.run.run_9 xk.run.progress'])
    listeners[0]!({ done: 1, total: 2, failed: 0, finished: false })
    await settle()
    expect(document.querySelector('[data-xk="table-run-progress"]')?.textContent).toBe('Processed 1 of 2')
    listeners[0]!({ done: 0, total: 2, failed: 0, finished: false })
    listeners[0]!({ done: 1, total: 2, extra: true })
    await settle()
    expect(document.querySelector('[data-xk="table-run-progress"]')?.textContent).toBe('Processed 1 of 2')
    expect(polls).toBe(0)
    listeners[0]!({ done: 2, total: 2, failed: 0, finished: true })
    await settle()
    expect(polls).toBe(1)
    expect(toasts()).toEqual([['Done', undefined]])
    expect(left).toHaveBeenCalledTimes(1)
  })

  it('a run without a realtime client, or with a refused subscription, polls every second', async () => {
    const calls = stubFetch((call) => (call.url.endsWith('/selection') ? selectionAnswer(1) : call.url.endsWith('/actions/publish') ? json(202, { runId: 'run_8' }) : json(200, { done: 1, total: 1, failed: 0, finished: true })))
    const realtime = { subscribe: (_c: string, _e: string, _l: unknown, onError?: () => void) => (onError?.(), () => undefined) }
    const schema = table({ actions: [{ key: 'publish', scope: 'bulk', kind: 'action', title: 'Publish', confirm: false, realtime: true }] })
    await render(schema, data(), undefined, createXitekit({ realtime }))
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 1100))
    await settle()
    expect(calls.at(-1)!.url).toBe(`${ENDPOINT}/actions/runs/run_8`)
  })

  it('polling stops when the table unmounts', async () => {
    const calls = stubFetch((call) => (call.url.endsWith('/selection') ? selectionAnswer(1) : json(200, { runId: 'run-3' })))
    await render()
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle()
    const sent = calls.length
    mounted!.unmount()
    mounted = undefined
    await new Promise((resolve) => setTimeout(resolve, 1200))
    expect(calls.length).toBe(sent)
  })

  it('with confirm: cancelling sends nothing, confirming runs', async () => {
    const calls = stubFetch((call) =>
      call.url.endsWith('/selection') ? selectionAnswer(1) : json(200, { runId: 'r', progress: { done: 1, total: 1, failed: 0, finished: true } }),
    )
    await render()
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="archive"]'))!.click()
    await settle()
    expect(document.body.textContent).toContain('Archive them?')
    document.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')!.click()
    await settle()
    expect(calls).toHaveLength(1)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="archive"]'))!.click()
    await settle()
    document.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await settle()
    expect(calls[1]!.url).toBe(`${ENDPOINT}/actions/archive`)
  })

  it('without confirm: asks "Run “{command}”?" with the selected count before running (D87)', async () => {
    const calls = stubFetch((call) =>
      call.url.endsWith('/selection') ? selectionAnswer(1) : json(200, { runId: 'r', progress: { done: 1, total: 1, failed: 0, finished: true } }),
    )
    await render(table({ actions: [{ key: 'refresh', scope: 'bulk', kind: 'action', title: 'Refresh' }] }))
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="refresh"]'))!.click()
    await settle()
    expect(calls).toHaveLength(1)
    expect(document.querySelector('[data-xk="command-confirm"]')?.closest('[role="dialog"]')?.textContent).toContain('Run “Refresh”? Selected rows: 1')
    document.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await settle()
    expect(calls[1]!.url).toBe(`${ENDPOINT}/actions/refresh`)
  })

  it('with fields: the aside asks them in a step; the values are sent; a 422 keeps the step with the messages', async () => {
    let answer = json(422, { message: 'Invalid.', errors: { label: ['The label is too long.'] } })
    const calls = stubFetch((call) => (call.url.endsWith('/selection') ? selectionAnswer(1) : answer))
    await render()
    await selectOne(calls)
    const button = (await inAside<HTMLButtonElement>('[data-xk-bulk="label"]'))!
    expect(button.className).toContain('tracking-wide')
    // The description is plain text in the row, never markup.
    expect(button.textContent).toContain('Adds a label. x<img src=x>')
    expect(button.querySelector('img')).toBeNull()
    button.click()
    await settle()
    const description = document.querySelector('[data-xk="bulk-description"]')!
    expect(description.querySelector('b')?.textContent).toBe('label')
    expect(description.querySelector('a')).toBeNull()
    expect(description.querySelector('img')).toBeNull()
    // `size` widens the aside for this step.
    expect(document.querySelector('[data-xk="bulk-aside"]')?.className).toContain('sm:max-w-3xl')
    const input = document.querySelector<HTMLInputElement>('[data-xk="bulk-fields"] input[name="label"]')!
    input.value = 'Sale'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-submit"]')!.click()
    await settle()
    expect(calls[1]!.body).toEqual({ fields: { label: 'Sale' }, background: false })
    expect(document.querySelector('[data-xk="bulk-fields"]')?.textContent).toContain('The label is too long.')
    answer = json(200, { runId: 'r', progress: { done: 1, total: 1, failed: 0, finished: true } })
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-submit"]')!.click()
    await settle(25)
    expect(calls[2]!.body).toEqual({ fields: { label: 'Sale' }, background: false })
    expect(toasts()).toEqual([['Done', undefined]])
  })

  it('a password field of a bulk command starts empty and is cleared after a 422', async () => {
    const schema = table({ actions: [{ key: 'secure', scope: 'bulk', kind: 'action', title: 'Secure', fields: [{ type: 'text', name: 'pin', inputType: 'password', label: 'PIN' }] }] })
    const calls = stubFetch((call) => (call.url.endsWith('/selection') ? selectionAnswer(1) : json(422, { message: 'x', errors: { pin: ['Wrong PIN.'] } })))
    await render(schema)
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="secure"]'))!.click()
    await settle()
    const input = document.querySelector<HTMLInputElement>('[data-xk="bulk-fields"] input[name="pin"]')!
    expect(input.value).toBe('')
    input.value = '1234'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-submit"]')!.click()
    await settle()
    expect(calls[1]!.body).toEqual({ fields: { pin: '1234' }, background: false })
    expect(document.querySelector('[data-xk="bulk-fields"]')?.textContent).toContain('Wrong PIN.')
    expect(document.querySelector<HTMLInputElement>('[data-xk="bulk-fields"] input[name="pin"]')!.value).toBe('')
  })

  it.each([
    [403, { message: 'No.' }, ['You do not have access', undefined]],
    [404, { message: 'No.' }, ['Not found', undefined]],
    [429, { message: 'Too many runs.' }, ['Something went wrong', 'Too many runs.']],
    [500, {}, ['Something went wrong', undefined]],
    [200, { runId: '../x' }, ['Something went wrong', undefined]],
  ])('a %i start answer shows an error and polls nothing', async (status, body, toast) => {
    const calls = stubFetch((call) => (call.url.endsWith('/selection') ? selectionAnswer(1) : json(status, body)))
    await render()
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="publish"]'))!.click()
    await settle()
    expect(toasts()).toEqual([toast])
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect(calls.filter((call) => call.url.includes('/runs/'))).toEqual([])
  })

  it('`backgroundOnly` commands are sent with `background: true`', async () => {
    const schema = table({ actions: [{ key: 'export', scope: 'bulk', kind: 'action', title: 'Export', confirm: false, backgroundOnly: true }] })
    const calls = stubFetch((call) =>
      call.url.endsWith('/selection') ? selectionAnswer(1) : json(200, { runId: 'r', progress: { done: 0, total: 0, failed: 0, finished: true } }),
    )
    await render(schema)
    await selectOne(calls)
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="export"]'))!.click()
    await settle()
    expect(calls[1]!.body).toEqual({ fields: {}, background: true })
  })
})

describe('reorder (POST {endpoint}/reorder, D34, D93)', () => {
  function deferred(): { promise: Promise<Response>; resolve: (response: Response) => void } {
    let resolve!: (response: Response) => void
    const promise = new Promise<Response>((done) => {
      resolve = done
    })
    return { promise, resolve }
  }

  it('move down: the row moves at once, `{op: "order", keys}` of the two rows is sent, then the rows reload', async () => {
    const answer = deferred()
    const calls = stubFetch(() => answer.promise)
    let reloads = 0
    await render(table(), data(), () => {
      reloads += 1
      return data(['Beta', 'Alpha', 'Gamma'])
    })
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[0]!.click()
    await settle()
    expect(calls[0]!.url).toBe(`${ENDPOINT}/reorder`)
    expect(calls[0]!.body).toEqual({ op: 'order', keys: [2, 1] })
    expect(rowNames()).toEqual(['Beta', 'Alpha', 'Gamma'])
    answer.resolve(new Response(null, { status: 204 }))
    await settle(25)
    expect(reloads).toBe(1)
    expect(rowNames()).toEqual(['Beta', 'Alpha', 'Gamma'])
  })

  it.each([403, 404, 422, 500])('a %i rolls the move back, shows an error and reloads the rows', async (status) => {
    stubFetch(() => json(status, { message: 'No.' }))
    let reloads = 0
    await render(table(), data(), () => {
      reloads += 1
      return data()
    })
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[2]!.click()
    await settle(25)
    expect(rowNames()).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(toasts()).toHaveLength(1)
    expect(reloads).toBe(1)
  })

  it('a 429 rolls the move back and does not reload; a 403 keeps the controls off after the reload', async () => {
    let status = 429
    stubFetch(() => json(status, { message: 'No.' }))
    let reloads = 0
    await render(table(), data(), () => {
      reloads += 1
      return data()
    })
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[2]!.click()
    await settle(25)
    expect(rowNames()).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(reloads).toBe(0)
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[2]!.disabled).toBe(true)
    mounted?.unmount()
    status = 403
    await render(table(), data(), () => {
      reloads += 1
      return data()
    })
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[2]!.click()
    await settle(25)
    expect(reloads).toBe(1)
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[2]!.disabled).toBe(true)
  })

  it('a sort change during a move waits for it and replaces the reload; the refusal lifts on a full visit', async () => {
    const answer = deferred()
    stubFetch(() => answer.promise)
    await render()
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[0]!.click()
    await settle()
    root().querySelector<HTMLButtonElement>('[data-xk-sort="name"]')!.click()
    await settle()
    expect(server!.sent.filter((request) => request.method === 'GET')).toHaveLength(0)
    answer.resolve(new Response(null, { status: 204 }))
    await settle(25)
    const gets = server!.sent.filter((request) => request.method === 'GET')
    expect(gets).toHaveLength(1)
    expect(decodeURIComponent(gets[0]!.url)).toContain('sort=name')
  })

  it('describes the disabled controls for assistive tech outside the default order for assistive tech when not in default order', async () => {
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], { sort: 'name' }))
    const up = root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[1]!
    const hint = root().querySelector('[data-xk="reorder-hint"]')!
    expect(hint.textContent).toBe(dictionary('en')['ui.table.reorder_default_order'])
    expect(up.getAttribute('aria-describedby')).toBe(hint.id)
  })

  it('moves only within the rows on screen, on any page', async () => {
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], { page: 2, lastPage: 3, total: 60 }))
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[0]!.disabled).toBe(true)
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[2]!.disabled).toBe(true)
  })

  it('offers nothing without a drag_handle column', async () => {
    const schema = table()
    schema.columns = schema.columns.filter((column) => column.type !== 'drag_handle') as Table['columns']
    await render(schema)
    expect(root().querySelector('[data-xk="row-reorder"]')).toBeNull()
  })

  it('drag and drop sends every key of the page in the new order', async () => {
    const calls = stubFetch(() => new Response(null, { status: 204 }))
    await render()
    const handles = root().querySelectorAll<HTMLElement>('[data-xk="row-drag"]')
    const rows = root().querySelectorAll<HTMLElement>('tbody tr')
    handles[0]!.dispatchEvent(new Event('dragstart', { bubbles: true }))
    const over = new Event('dragover', { bubbles: true, cancelable: true })
    rows[2]!.querySelector('td')!.dispatchEvent(over)
    expect(over.defaultPrevented).toBe(true)
    rows[2]!.querySelector('td')!.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
    await settle()
    expect(calls[0]!.body).toEqual({ op: 'order', keys: [2, 3, 1] })
  })

  it('the first row cannot move up on page 1, the last cannot move down on the last page', async () => {
    await render()
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"]')[0]!.disabled).toBe(true)
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[2]!.disabled).toBe(true)
    expect(root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[0]!.disabled).toBe(false)
  })

  it.each([
    ['a search', { search: { term: 'a', fields: {}, strict: false } }],
    ['a filter', { filters: { code: 'x' } }],
    ['another sort', { sort: '-name' }],
    ['show selected only', { selection: { count: 1, showSelected: true } }],
    ['field search', { search: { term: '', fields: { name: 'a' }, strict: false } }],
  ])('is disabled while the rows are narrowed or reordered: %s', async (_name, meta) => {
    const calls = stubFetch(() => new Response(null, { status: 204 }))
    await render(table(), data(['Alpha', 'Beta', 'Gamma'], meta))
    const buttons = [...root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-up"], [data-xk="row-move-down"]')]
    expect(buttons.every((button) => button.disabled)).toBe(true)
    expect(root().querySelector('[data-xk="row-drag"]')?.getAttribute('draggable')).toBe('false')
    root().querySelector('[data-xk="row-drag"]')!.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    await settle()
    expect(calls).toEqual([])
  })

  it('a table without sortableRows has no handles', async () => {
    await render(table({ sortableRows: false }))
    expect(root().querySelector('[data-xk="row-reorder"]')).toBeNull()
  })
})

describe('reveal (POST {endpoint}/reveal)', () => {
  function revealButton(row: number): HTMLButtonElement {
    return root().querySelectorAll<HTMLButtonElement>('[data-xk="cell-reveal-toggle"]')[row]!
  }

  it('shows the value only after a successful answer, and hides it again', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    const calls = stubFetch(() => json(200, { value: { number: RAW_PHONE, country: 'UA' } }))
    await render()
    expect(root().innerHTML).not.toContain(RAW_PHONE)
    expect(root().querySelectorAll('[data-xk="cell-reveal-toggle"]')).toHaveLength(3)
    revealButton(1).click()
    await settle()
    expect(calls[0]!.url).toBe(`${ENDPOINT}/reveal`)
    expect(calls[0]!.body).toEqual({ key: 2, column: 'phone' })
    expect(calls[0]!.headers['X-Xitekit']).toBe('1')
    expect(root().querySelector('[data-xk="cell-revealed"]')?.textContent).toBe(SHOWN_PHONE)
    // A revealed value lives in the view only: never in history, storage or the URL.
    expect(keptAnywhere(RAW_PHONE)).toEqual([])
    expect(keptAnywhere(SHOWN_PHONE)).toEqual([])
    expect(logged.text()).not.toContain(RAW_PHONE)
    expect(revealButton(1).getAttribute('aria-label')).toBe('Hide')
    revealButton(1).click()
    await settle()
    expect(root().innerHTML).not.toContain(RAW_PHONE)
    expect(root().innerHTML).not.toContain(SHOWN_PHONE)
    expect(root().textContent).toContain('•••• •• 67')
  })

  it.each([
    ['403', () => json(403, { message: 'No.' })],
    ['404', () => json(404, {})],
    ['422', () => json(422, { message: 'x', errors: {} })],
    ['429', () => json(429, { message: 'Slow.' })],
    ['500', () => json(500, {})],
    ['a body with an extra key', () => json(200, { value: RAW_PHONE, raw: RAW_PHONE })],
    ['a broken phone', () => json(200, { value: { number: RAW_PHONE } })],
    ['no value', () => json(200, {})],
    ['HTML', () => new Response(`<b>${RAW_PHONE}</b>`, { status: 200 })],
  ])('%s keeps the mask, shows an error and leaks nothing', async (_name, answer) => {
    stubFetch(answer)
    await render()
    revealButton(0).click()
    await settle()
    expect(root().innerHTML).not.toContain(RAW_PHONE)
    expect(document.body.innerHTML).not.toContain(RAW_PHONE)
    expect(root().querySelector('[data-xk="cell-revealed"]')).toBeNull()
    expect(toasts()).toHaveLength(1)
  })

  it('a masked column without revealable has no reveal button', async () => {
    await render()
    const emailCells = [...root().querySelectorAll('tbody tr')].map((tr) => tr.querySelectorAll('td')[4]!)
    expect(emailCells.every((cell) => cell.querySelector('[data-xk="cell-reveal-toggle"]') === null)).toBe(true)
  })

  it('new rows drop every revealed value', async () => {
    stubFetch((call) => (call.url.endsWith('/reveal') ? json(200, { value: RAW_PHONE }) : new Response(null, { status: 204 })))
    await render(table(), data(), () => data(['Beta', 'Alpha', 'Gamma']))
    revealButton(0).click()
    await settle()
    expect(root().textContent).toContain(RAW_PHONE)
    root().querySelectorAll<HTMLButtonElement>('[data-xk="row-move-down"]')[1]!.click()
    await settle(25)
    expect(root().innerHTML).not.toContain(RAW_PHONE)
  })

  it('money is shown in the locale currency format', async () => {
    stubFetch(() => json(200, { value: { amount: '12.50', currency: 'USD' } }))
    await render()
    revealButton(0).click()
    await settle()
    expect(root().querySelector('[data-xk="cell-revealed"]')?.textContent).toBe('$12.50')
  })
})

describe('dashboard widgets', () => {
  function dashboard(features: Record<string, boolean>) {
    return {
      $v: 1,
      kind: 'dashboard',
      id: 'test.dashboard',
      widgets: [{ type: 'table', id: 'w', title: 'Widget', table: { ...table(), id: 'widget.items' }, data: data(), features }],
    }
  }

  it('an embedded widget shows the selection only with features.selection, and never reorder', async () => {
    stubFetch(() => selectionAnswer(1))
    mounted = await mount(XitekitPage, { schema: dashboard({ selection: true }), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(root().querySelector('[data-xk="table-selection"]')).not.toBeNull()
    expect(root().querySelector('[data-xk="row-reorder"]')).toBeNull()
    expect(root().querySelectorAll('[data-xk="cell-reveal-toggle"]')).toHaveLength(3)
    mounted.unmount()
    mounted = await mount(XitekitPage, { schema: dashboard({}), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(root().querySelector('[data-xk="table-selection"]')).toBeNull()
    expect(root().querySelector('[data-xk="row-select"]')).toBeNull()
    // Reveal works regardless of the flags (D14).
    expect(root().querySelectorAll('[data-xk="cell-reveal-toggle"]')).toHaveLength(3)
  })

  it('an embedded widget keeps its commands in its own toolbar, never in the page header', async () => {
    mounted = await mount(XitekitPage, { schema: dashboard({}), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(root().querySelector('[data-xk="page-actions"] [data-xk="table-toolbar"]')).toBeNull()
  })
})

describe('bulk aside', () => {
  it('no bulk button until rows are selected; then it follows Filters, and the aside holds the selection and the commands', async () => {
    stubFetch(() => selectionAnswer(1))
    await render()
    const bar = root().querySelector('[data-xk="table-selection"]')!
    expect(bar.classList.contains('sr-only')).toBe(true)
    expect(root().querySelector('[data-xk="table-bulk-open"]')).toBeNull()
    click(rowBox(1))
    await settle()
    // The count line stays a visually hidden live region; on screen the count is the button's badge.
    expect(bar.classList.contains('sr-only')).toBe(true)
    expect(bar.textContent).toContain('1')
    expect(bar.querySelector('[data-xk-bulk], [data-xk="table-show-selected"], [data-xk="table-bulk-open"]')).toBeNull()
    const open = root().querySelector<HTMLButtonElement>('[data-xk="table-bulk-open"]')!
    expect(root().querySelector('[data-xk="table-filters-toggle"]')!.nextElementSibling).toBe(open)
    expect(open.querySelector('[data-xk="table-bulk-count"]')?.textContent).toBe('1')
    expect(open.getAttribute('aria-expanded')).toBe('false')
    open.click()
    await settle()
    expect(open.getAttribute('aria-expanded')).toBe('true')
    const aside = document.querySelector('[data-xk="bulk-aside"]')!
    expect(aside.querySelector('[data-xk="table-show-selected"]')).not.toBeNull()
    expect(aside.querySelectorAll('[data-xk-bulk]').length).toBe(3)
  })

  it('when the button goes with the selection, focus goes to the toolbar', async () => {
    let count = 1
    stubFetch(() => selectionAnswer(count))
    await render()
    click(rowBox(1))
    await settle()
    const open = root().querySelector<HTMLButtonElement>('[data-xk="table-bulk-open"]')!
    open.focus()
    count = 0
    click(rowBox(1))
    await settle()
    expect(root().querySelector('[data-xk="table-bulk-open"]')).toBeNull()
    expect(document.activeElement?.getAttribute('data-xk')).toBe('table-filters-toggle')
  })

  it('back from the fields step sends nothing and shows the commands again', async () => {
    const calls = stubFetch(() => selectionAnswer(1))
    await render()
    click(rowBox(1))
    await settle()
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="label"]'))!.click()
    await settle()
    expect(document.querySelector('[data-xk="bulk-fields"]')).not.toBeNull()
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-cancel"]')!.click()
    await settle()
    expect(document.querySelector('[data-xk="bulk-fields"]')).toBeNull()
    expect(document.querySelector('[data-xk-bulk="label"]')).not.toBeNull()
    expect(calls.every((call) => call.url.endsWith('/selection'))).toBe(true)
  })

  it('slides in, except under reduced motion', async () => {
    stubFetch(() => selectionAnswer(1))
    await render()
    click(rowBox(1))
    await settle()
    await inAside('[data-xk="table-bulk"]')
    expect(document.querySelector('[data-xk="bulk-aside"]')!.className).toContain('slide-in-from-right')
    mounted!.unmount()
    mounted = undefined
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
    await render()
    click(rowBox(1))
    await settle()
    await inAside('[data-xk="table-bulk"]')
    expect(document.querySelector('[data-xk="bulk-aside"]')!.className).not.toContain('slide-in-from-right')
  })

  it('the fields step takes the focus and gives it back to its command; it does not run once the selection is empty', async () => {
    let count = 1
    const calls = stubFetch(() => selectionAnswer(count))
    await render()
    click(rowBox(1))
    await settle()
    ;(await inAside<HTMLButtonElement>('[data-xk-bulk="label"]'))!.click()
    await settle()
    expect(document.activeElement?.getAttribute('name')).toBe('label')
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-cancel"]')!.click()
    await settle()
    expect(document.activeElement?.getAttribute('data-xk-bulk')).toBe('label')
    ;(document.activeElement as HTMLButtonElement).click()
    await settle()
    count = 0
    click(rowBox(1))
    await settle()
    document.querySelector<HTMLButtonElement>('[data-xk="bulk-fields-submit"]')!.click()
    await settle()
    expect(calls.every((call) => call.url.endsWith('/selection'))).toBe(true)
  })
})
