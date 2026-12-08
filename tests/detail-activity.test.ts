// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Detail, type SharedProps } from '../src/index.ts'
import { activityTarget, MAX_ACTIVITY_ENTRIES, readActivityMore, readActivityPage } from '../src/detail/activity.ts'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

interface PageFixture {
  url: string
  props: { schema: Detail; xk: SharedProps; errors: Record<string, string> }
}

const blocksPage = fixture<PageFixture>('page/valid/detail-blocks.json')
const MORE = fixture<Detail>('detail/valid/blocks-activity-more.json')
const URL_ = '/_xk/detail/admin.items.show/12/activity/history'
const CURSOR = 'v1.k3Jq9xT0bQ2mZcW8pL4sYw'

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

function stubFetch(activity: (url: string) => Response | Promise<Response>): string[] {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const url = String(input)
      if (!url.startsWith(URL_)) {
        return json(404, {})
      }
      calls.push(url)
      return activity(url)
    }),
  )
  return calls
}

async function render(schema: Detail = MORE, xitekit = createXitekit()): Promise<Mounted> {
  server = installInertiaServer()
  server.route('GET', blocksPage.url, () => ({ page: { component: 'Test', url: blocksPage.url, props: { ...blocksPage.props, schema, errors: {} } } }))
  mounted = await mount(XitekitPage, { ...blocksPage.props, schema }, xitekit, blocksPage.url)
  await flush(10)
  return mounted
}

function more(): HTMLButtonElement | null {
  return mounted!.root.querySelector<HTMLButtonElement>('[data-xk="detail-activity-more"]')
}

function texts(): string[] {
  return [...mounted!.root.querySelectorAll('[data-xk="detail-activity-entry"] p:first-child')].map((node) => node.textContent!.trim())
}

function page(items: unknown[], cursor: string | null): unknown {
  return { items, cursor }
}

const entry = (text: string) => ({ at: '2026-11-01T10:00:00Z', text })

describe('activity block pages: reading (D99)', () => {
  it.each(fixtureDir('detail/defs/activityPage/valid'))('reads the valid page %s', (_path, body) => {
    expect(readActivityPage(body)).toBeDefined()
  })

  it.each(refusedFixtureDir('detail/defs/activityPage/invalid'))('refuses the invalid page %s', (_path, body) => {
    expect(readActivityPage(body)).toBeUndefined()
  })

  it('refuses a page with a malformed entry or too many entries', () => {
    expect(readActivityPage(page([{ at: 'yesterday', text: 'x' }], null))).toBeUndefined()
    expect(readActivityPage(page(Array.from({ length: 101 }, (_, i) => entry(String(i))), null))).toBeUndefined()
  })

  it('offers load more only with a valid url and cursor together', () => {
    const block = (MORE.blocks as Record<string, unknown>[]).find((item) => item.type === 'activity')!
    expect(readActivityMore(block)).toEqual({ url: URL_, cursor: CURSOR })
    for (const path of ['url-without-cursor', 'cursor-without-url', 'url-absolute', 'url-with-query', 'url-outside-xk', 'cursor-too-long']) {
      const invalid = fixture<Detail>(`detail/invalid/activity-${path}.json`)
      const activity = (invalid.blocks as Record<string, unknown>[]).find((item) => item.type === 'activity')!
      expect(readActivityMore(activity), path).toBeUndefined()
    }
    expect(activityTarget({ url: URL_, cursor: 'a~b.c' })).toBe(`${URL_}?cursor=a~b.c`)
  })
})

describe('activity block load more (D99)', () => {
  it('appends older entries, replaces the cursor, and removes the button at the end; href stays', async () => {
    const calls = stubFetch((url) => (url.endsWith(CURSOR) ? json(200, fixture('detail/defs/activityPage/valid/more.json')) : json(200, page([entry('Imported')], null))))
    await render()
    expect(texts()).toEqual(['Changed status to Active', 'Created'])
    expect(more()?.textContent).toContain('Load more')
    more()!.click()
    await flush(10)
    expect(calls).toEqual([`${URL_}?cursor=${CURSOR}`])
    expect(texts()).toEqual(['Changed status to Active', 'Created', 'Price changed'])
    more()!.click()
    await flush(10)
    expect(calls[1]).toBe(`${URL_}?cursor=v1.Hn5rT2cVq8ZpLw3xYb7mQa`)
    expect(texts().at(-1)).toBe('Imported')
    expect(more()).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="detail-activity-all"]')).not.toBeNull()
  })

  it('ends the list on an expired cursor, answered like a forged one, and keeps what it loaded (D161)', async () => {
    const calls = stubFetch(() => json(200, page([], null)))
    await render()
    more()!.click()
    await flush(10)
    expect(calls).toHaveLength(1)
    expect(texts()).toEqual(['Changed status to Active', 'Created'])
    expect(more()).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="detail-activity-refused"]')).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="detail-activity-error"]')).toBeNull()
  })

  it('sends one request at a time, as plain JSON', async () => {
    let answer!: (response: Response) => void
    const calls = stubFetch(() => new Promise<Response>((resolve) => (answer = resolve)))
    await render()
    more()!.click()
    await flush(2)
    expect(more()!.disabled).toBe(true)
    more()!.click()
    await flush(2)
    expect(calls).toHaveLength(1)
    const init = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((call) => String(call[0]).startsWith(URL_))![1] as RequestInit
    expect((init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    answer(json(200, page([], null)))
    await flush(5)
  })

  it('keeps what it loaded and offers a retry after an error or an invalid answer', async () => {
    let status = 200
    stubFetch(() => (status === 200 ? json(200, page([entry('Older')], 'c2')) : status === 299 ? json(200, { items: 'x', cursor: null }) : json(status, {})))
    await render()
    more()!.click()
    await flush(10)
    status = 500
    more()!.click()
    await flush(10)
    expect(texts()).toContain('Older')
    expect(mounted!.root.querySelector('[data-xk="detail-activity-error"]')?.textContent).toContain('Something went wrong')
    expect(more()?.textContent).toContain('Try again')
    status = 299
    more()!.click()
    await flush(10)
    expect(texts()).toContain('Older')
    expect(more()).not.toBeNull()
  })

  it.each([
    [403, 'You do not have access'],
    [404, 'Not found'],
  ])('discards every entry of the block on %i', async (status, text) => {
    stubFetch(() => json(status, {}))
    await render()
    more()!.click()
    await flush(10)
    expect(texts()).toEqual([])
    expect(mounted!.root.querySelector('[data-xk="detail-activity-refused"]')?.textContent).toContain(text)
    expect(more()).toBeNull()
  })

  it.each([401, 419])('discards the entries and hands over to session expiry on %i', async (status) => {
    stubFetch(() => json(status, {}))
    const onSessionExpired = vi.fn()
    await render(MORE, createXitekit({ onSessionExpired }))
    more()!.click()
    await flush(10)
    expect(texts()).toEqual([])
    expect(onSessionExpired).toHaveBeenCalledWith(status)
  })

  it('on 429 shows the message and offers the retry only after Retry-After', async () => {
    const calls = stubFetch(() => json(429, { message: 'Too many requests. Wait 2 s.' }, { 'Retry-After': '2' }))
    await render()
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] })
    more()!.click()
    await vi.advanceTimersByTimeAsync(10)
    expect(mounted!.root.querySelector('[data-xk="detail-activity-error"]')?.textContent).toContain('Too many requests')
    expect(more()!.disabled).toBe(true)
    more()!.click()
    await vi.advanceTimersByTimeAsync(10)
    expect(calls).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(2100)
    expect(more()!.disabled).toBe(false)
  })

  it('drops an answer that started before a page visit, and the loaded entries and cursor with it', async () => {
    let answer: ((response: Response) => void) | undefined
    let hold = false
    const calls = stubFetch(() => (hold ? new Promise<Response>((resolve) => (answer = resolve)) : json(200, page([entry('Older')], 'c2'))))
    await render()
    more()!.click()
    await flush(10)
    expect(texts()).toContain('Older')
    hold = true
    more()!.click()
    await flush(2)
    router.reload()
    await flush(20)
    answer!(json(200, page([entry('Stale')], 'c9')))
    await flush(10)
    expect(texts()).toEqual(['Changed status to Active', 'Created'])
    hold = false
    more()!.click()
    await flush(10)
    expect(calls.at(-1)).toBe(`${URL_}?cursor=${CURSOR}`)
  })

  it('a partial reload of other props keeps a refusal and the loaded entries', async () => {
    let status = 200
    stubFetch(() => json(status, status === 200 ? page([entry('Older')], 'c2') : {}))
    await render()
    more()!.click()
    await flush(10)
    router.reload({ only: ['xk'] })
    await flush(20)
    expect(texts()).toContain('Older')
    status = 403
    more()!.click()
    await flush(10)
    router.reload({ only: ['xk'] })
    await flush(20)
    expect(texts()).toEqual([])
    expect(mounted!.root.querySelector('[data-xk="detail-activity-refused"]')).not.toBeNull()
    expect(mounted!.root.querySelector('[data-xk="detail-activity-all"]')).not.toBeNull()
  })

  it('a network failure keeps the list and offers a retry; the request is plain JSON', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('offline')
    })
    vi.stubGlobal('fetch', fetch)
    await render()
    more()!.click()
    await flush(10)
    expect(texts()).toEqual(['Changed status to Active', 'Created'])
    expect(more()?.textContent).toContain('Try again')
    const init = (fetch.mock.calls as unknown as [string, RequestInit][]).find((call) => String(call[0]).startsWith(URL_))![1]
    const headers = init.headers as Record<string, string>
    expect([headers['X-Xitekit'], headers.Accept, headers['X-Inertia'], init.credentials, init.redirect]).toEqual(['1', 'application/json', undefined, 'same-origin', 'error'])
  })

  it('moves focus to the first new entry, and names the button after the block', async () => {
    stubFetch(() => json(200, page([entry('Older')], null)))
    await render()
    expect(more()!.getAttribute('aria-label')).toBe('Load more: History')
    more()!.focus()
    more()!.click()
    await flush(10)
    expect(more()).toBeNull()
    expect(document.activeElement?.textContent).toContain('Older')
  })

  it('refuses a page whose text is too long in code points, but not one long only in UTF-16 units', () => {
    expect(readActivityPage(page([entry('😀'.repeat(4000))], null))).toBeDefined()
    expect(readActivityPage(page([entry('😀'.repeat(4001))], null))).toBeUndefined()
    expect(readActivityPage(page([{ ...entry('x'), at: '2026-11-01T10:00:00.5Z' }], null))).toBeUndefined()
    expect(readActivityPage(page([{ ...entry('x'), color: 'Red' }], null))).toBeUndefined()
  })

  it(`keeps at most ${MAX_ACTIVITY_ENTRIES} entries and then removes the button`, async () => {
    let n = 0
    stubFetch(() => json(200, page(Array.from({ length: 100 }, () => entry(`e${(n += 1)}`)), 'c2')))
    await render()
    for (let i = 0; i < 10 && more() !== null; i += 1) {
      more()!.click()
      await flush(5)
    }
    expect(texts()).toHaveLength(MAX_ACTIVITY_ENTRIES)
    expect(more()).toBeNull()
  })
})
