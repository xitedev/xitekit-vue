// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, detailSections, type Detail, type SharedProps } from '../src/index.ts'
import { pageChrome } from '../src/layouts/chrome.ts'
import { dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubRequest, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

interface PageFixture {
  url: string
  props: { schema: Detail; xk: SharedProps; errors: Record<string, string> }
}

const en = dictionary('en')
const page = fixture<PageFixture>('page/valid/detail.json')
const refused = fixture<PageFixture>('page/valid/detail-command-error.json')
const RAW_PHONE = '+1 555 010 4567'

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

interface FetchCall {
  url: string
  init: RequestInit
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Plain-JSON calls (reveal, lazy widgets): `answer` per URL. */
function stubFetch(answer: (url: string, init: RequestInit) => Response): FetchCall[] {
  const calls: FetchCall[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      calls.push({ url: String(input), init })
      return answer(String(input), init)
    }),
  )
  return calls
}

/** Lazy widgets of the detail fixture: a money stat and the orders table. */
function widgetAnswer(url: string): Response {
  if (url.endsWith('/widgets/revenue')) {
    return json(200, fixture('dashboard/defs/statWidgetResponse/valid/money.json'))
  }
  if (url.endsWith('/widgets/orders')) {
    return json(200, fixture('dashboard/defs/tableWidgetResponse/valid/recent-orders.json'))
  }
  return json(404, { message: 'Not Found' })
}

async function render(fixturePage: PageFixture = page, schema: Detail = fixturePage.props.schema): Promise<Mounted> {
  server = installInertiaServer()
  server.route('GET', fixturePage.url, () => ({ page: { component: 'Test', url: fixturePage.url, props: { ...fixturePage.props, schema, errors: {} } } }))
  mounted = await mount(XitekitPage, { ...fixturePage.props, schema }, createXitekit(), fixturePage.url)
  await flush(10)
  return mounted
}

function item(name: string): HTMLElement | null {
  return mounted!.root.querySelector<HTMLElement>(`[data-xk-item="${name}"]`)
}

function posts(): StubRequest[] {
  return (server?.sent ?? []).filter((request) => request.method.toUpperCase() === 'POST')
}

describe('detail page (D54)', () => {
  it('renders page/valid/detail.json: title, sections of cells, commands and widgets', async () => {
    stubFetch(widgetAnswer)
    await render()
    expect(mounted!.errors).toEqual([])
    expect(mounted!.warnings).toEqual([])
    const root = mounted!.root
    expect(root.querySelector('[data-xk="detail"]')?.getAttribute('data-xk-detail')).toBe('admin.items.show')
    // The layout shows the title as the last breadcrumb (and the <h1>); the header does not repeat it.
    expect(root.querySelector('[data-xk="detail-title"]')).toBeNull()
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Alpha Widget')
    // The record's commands sit in the layout's page-actions area, next to the breadcrumbs.
    expect(root.querySelector('[data-xk="page-actions"] [data-xk="detail-commands"]')).not.toBeNull()
    expect([...root.querySelectorAll('[data-xk-section]')].map((section) => section.getAttribute('data-xk-section'))).toEqual(['main', 'contact'])
    expect(item('name')?.querySelector('dt')?.textContent?.trim()).toBe('Name')
    expect(item('name')?.querySelector('dd')?.textContent?.trim()).toBe('Alpha Widget')
    expect(item('status')?.textContent).toContain('Draft')
    expect(item('cost')?.textContent).toContain('$19.90')
    expect(item('created_at')?.querySelector('dd')?.textContent?.trim()).not.toBe('2026-11-20T10:15:00Z')
    expect(item('notes')?.className).toContain('sm:col-span-2')
    expect(item('team')?.querySelector('a')?.getAttribute('href')).toBe('/teams/3')
    expect(item('phone')?.querySelector('[data-xk-masked]')?.textContent).toBe('•••• •• 4567')
    expect(item('phone')?.querySelector('[data-xk="cell-reveal-toggle"]')).not.toBeNull()
    expect(root.querySelector('a[data-xk-command="edit"]')?.getAttribute('href')).toBe('/items/12/edit')
    expect(root.querySelector('button[data-xk-command="archive"]')?.getAttribute('data-xk-command-kind')).toBe('action')
    const widgets = [...root.querySelectorAll('[data-xk-widget]')].map((widget) => widget.getAttribute('data-xk-widget'))
    expect(widgets).toEqual(['orders-total', 'last-order', 'revenue', 'orders'])
    expect(root.querySelector('[data-xk-widget="revenue"] [data-xk="stat-value"]')?.textContent?.trim()).toBe('$125,400.00')
    expect(root.querySelector('[data-xk-widget="orders"] [data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('ready')
  })

  it.each(fixtureDir<Detail>('detail/valid'))('renders %s without errors or warnings', async (_path, schema) => {
    stubFetch(widgetAnswer)
    await render(page, schema)
    expect(mounted!.errors).toEqual([])
    expect(mounted!.warnings).toEqual([])
    expect(mounted!.root.querySelector('[data-xk="detail-invalid"]')).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="unknown-kind"]')).toBeNull()
  })

  it('shows a refusal from props.errors above the sections (D40)', async () => {
    stubFetch(widgetAnswer)
    mounted = await mount(XitekitPage, refused.props, createXitekit(), refused.url)
    await flush(10)
    expect(mounted.root.querySelector('[data-xk="detail-errors"]')?.textContent).toContain(refused.props.errors.archive)
  })

  it('shows ui.state.error and no value for two items of the same name', async () => {
    const schema = structuredClone(page.props.schema)
    schema.sections[1]!.items[0]!.name = 'name'
    expect(detailSections(schema)).toBeUndefined()
    stubFetch(widgetAnswer)
    await render(page, schema)
    expect(mounted!.root.querySelector('[data-xk="detail-invalid"]')?.textContent).toContain(en['ui.state.error'])
    expect(mounted!.root.querySelector('[data-xk-item]')).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="detail-commands"]')).toBeNull()
  })

  it('reads back and breadcrumbs from the top level, as on a form page', () => {
    const chrome = pageChrome(page.props.schema, page.props.xk)
    expect(chrome.back).toEqual({ href: '/items' })
    expect(chrome.breadcrumbs.map((crumb) => crumb.title)).toEqual(['Items', 'Alpha Widget'])
    const hostile = { ...page.props.schema, back: { href: 'javascript:alert(1)' } }
    expect(pageChrome(hostile, page.props.xk).back).toBeNull()
  })
})

describe('detail commands (D54, D39, D40)', () => {
  it('confirms an action, then posts {return} to endpoint/buttons/{key} as an Inertia visit', async () => {
    stubFetch(widgetAnswer)
    await render()
    server!.route('POST', '/_xk/items/12/buttons/archive', () => ({ redirect: page.url }))
    mounted!.root.querySelector<HTMLButtonElement>('button[data-xk-command="archive"]')!.click()
    await flush(5)
    expect(posts()).toEqual([])
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(15)
    expect(posts()).toHaveLength(1)
    expect(posts()[0]!.url.replace(window.location.origin, '')).toBe('/_xk/items/12/buttons/archive')
    expect(posts()[0]!.body).toEqual({ return: '/items/12' })
    expect(posts()[0]!.headers['x-inertia']).toBe('true')
  })

  it('the action in the page-actions area shows loading and locks the other commands while it runs', async () => {
    stubFetch(widgetAnswer)
    server = installInertiaServer({ delay: 200 })
    server.route('GET', page.url, () => ({ page: { component: 'Test', url: page.url, props: { ...page.props, errors: {} } } }))
    server.route('POST', '/_xk/items/12/buttons/archive', () => ({ redirect: page.url }))
    mounted = await mount(XitekitPage, page.props, createXitekit(), page.url)
    await flush(10)
    const area = () => mounted!.root.querySelector('[data-xk="page-actions"]')!
    area().querySelector<HTMLButtonElement>('button[data-xk-command="archive"]')!.click()
    await flush(5)
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')!.click()
    await flush(5)
    expect(area().querySelector('button[data-xk-command="archive"]')?.hasAttribute('disabled')).toBe(true)
    expect(area().querySelector('button[data-xk-command="archive"] [class*="animate-spin"]')).not.toBeNull()
    expect(area().querySelector('a[data-xk-command="edit"]')?.getAttribute('aria-disabled')).toBe('true')
  })

  it('under the layout, a header with no description renders nothing; media show as a gallery of checked URLs', async () => {
    stubFetch(widgetAnswer)
    const schema = structuredClone(page.props.schema) as Detail & { sections: { items: unknown[] }[] }
    delete (schema as { description?: string }).description
    schema.sections[0]!.items.push({
      name: 'photos',
      label: 'Photos',
      value: { media: [{ id: 1, url: '/media/1.png' }, { id: 2, url: 'javascript:alert(1)' }, { id: 3, url: '/media/3.png', name: 'Back' }] },
    })
    await render(page, schema)
    const root = mounted!.root
    expect(root.querySelector('[data-xk="detail-header"]')).toBeNull()
    const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-xk-item="photos"] [data-xk="detail-media"] a')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/media/1.png', '/media/3.png'])
    expect(links.every((link) => link.rel === 'noopener noreferrer' && link.target === '_blank')).toBe(true)
    expect(links.every((link) => (link.getAttribute('aria-label') ?? '') !== '')).toBe(true)
  })

  it('cancelling the confirmation sends nothing', async () => {
    stubFetch(widgetAnswer)
    await render()
    mounted!.root.querySelector<HTMLButtonElement>('button[data-xk-command="archive"]')!.click()
    await flush(5)
    document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')!.click()
    await flush(5)
    expect(posts()).toEqual([])
  })

  it('drops row and bulk commands and links without a local href', async () => {
    const schema = structuredClone(page.props.schema)
    schema.buttons = [
      { key: 'row-action', scope: 'row', kind: 'action', title: 'Row' },
      { key: 'away', scope: 'global', kind: 'link', title: 'Away', href: 'https://evil.example/' },
      { key: 'export', scope: 'global', kind: 'action', title: 'Export' },
    ] as never
    stubFetch(widgetAnswer)
    await render(page, schema)
    const keys = [...mounted!.root.querySelectorAll('[data-xk-command]')].map((element) => element.getAttribute('data-xk-command'))
    expect(keys).toEqual(['export'])
  })
})

describe('detail reveal (D54)', () => {
  it('reveals a masked item with {key: model.key, column: name}, then hides it', async () => {
    const calls = stubFetch((url) => (url.endsWith('/reveal') ? json(200, { value: RAW_PHONE }) : widgetAnswer(url)))
    await render()
    const toggle = () => item('phone')!.querySelector<HTMLButtonElement>('[data-xk="cell-reveal-toggle"]')!
    toggle().click()
    await flush(10)
    const reveal = calls.filter((call) => call.url.endsWith('/reveal'))
    expect(reveal.map((call) => call.url)).toEqual(['/_xk/items/12/reveal'])
    expect(JSON.parse(String(reveal[0]!.init.body))).toEqual({ key: 12, column: 'phone' })
    expect(item('phone')?.querySelector('[data-xk="cell-revealed"]')?.textContent).toBe(RAW_PHONE)
    toggle().click()
    await flush(5)
    expect(item('phone')?.textContent).not.toContain(RAW_PHONE)
  })

  it.each([403, 404, 500])('keeps the mask after a %i and says so', async (status) => {
    stubFetch((url) => (url.endsWith('/reveal') ? json(status, { message: 'No.' }) : widgetAnswer(url)))
    await render()
    item('phone')!.querySelector<HTMLButtonElement>('[data-xk="cell-reveal-toggle"]')!.click()
    await flush(10)
    expect(item('phone')?.querySelector('[data-xk="cell-revealed"]')).toBeNull()
    expect(item('phone')?.querySelector('[data-xk-masked]')?.textContent).toBe('•••• •• 4567')
    expect(useToast().toasts.value.length).toBeGreaterThan(0)
  })
})
