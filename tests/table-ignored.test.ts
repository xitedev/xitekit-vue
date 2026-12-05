// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, createPageTranslator, createXitekit, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { rendererDictionaries } from '../src/i18n/renderer.ts'
import { readIgnored } from '../src/table/ignored.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { ...fixture<SharedProps>('shared-props/valid/full.json'), notify: [] }

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
})

describe('meta.ignored reader', () => {
  it('reads param, echoed value and reason', () => {
    expect(
      readIgnored({
        ignored: [
          { param: 'sort', value: '-phone', reason: 'masked' },
          { param: 'filter[secret]', reason: 'unknown' },
          { param: 'search[sku]', reason: 'not_allowed' },
          { param: 'strict', value: '1', reason: 'disabled' },
        ],
      }),
    ).toEqual([
      { label: 'sort=-phone', reason: 'masked' },
      { label: 'filter[secret]', reason: 'unknown' },
      { label: 'search[sku]', reason: 'not_allowed' },
      { label: 'strict=1', reason: 'disabled' },
    ])
  })

  it('skips malformed entries and caps length and count', () => {
    expect(readIgnored(undefined)).toEqual([])
    expect(readIgnored({ ignored: 'x' })).toEqual([])
    expect(
      readIgnored({
        ignored: [null, 'x', [], { param: '', reason: 'unknown' }, { param: 'a', reason: 'evil' }, { param: 'b', value: 3, reason: 'unknown' }, { param: 3, reason: 'unknown' }],
      }),
    ).toEqual([])
    const long = readIgnored({ ignored: [{ param: 'filter[x]', value: 'y'.repeat(500), reason: 'unknown' }] })
    expect(Array.from(long[0]!.label)).toHaveLength(121)
    expect(long[0]!.label.endsWith('…')).toBe(true)
    const many = readIgnored({ ignored: Array.from({ length: 50 }, (_, index) => ({ param: `filter[f${index}]`, reason: 'unknown' })) })
    expect(many).toHaveLength(20)
  })
})

describe('dictionary keys (D44)', () => {
  it('come from the spec dictionaries in every locale, each reason with {param}', () => {
    for (const locale of ['en', 'uk', 'ru', 'ka']) {
      const messages = dictionary(locale)
      expect(messages['ui.table.ignored.title'], locale).toBeTruthy()
      for (const reason of ['unknown', 'masked', 'not_allowed', 'disabled']) {
        expect(messages[`ui.table.ignored.${reason}`], `${locale} ${reason}`).toContain('{param}')
      }
    }
  })

  it('are no longer in the renderer dictionary, which never shadows a spec key', () => {
    for (const [locale, messages] of Object.entries(rendererDictionaries)) {
      for (const key of Object.keys(messages)) {
        expect(key.startsWith('ui.table.ignored.'), key).toBe(false)
        expect(dictionary(locale === 'ka' ? 'en' : locale)[key], key).toBeUndefined()
      }
    }
  })

  it('sit below app messages and the server dictionary', () => {
    expect(createPageTranslator('uk').t('ui.table.ignored.title')).toBe(dictionary('uk')['ui.table.ignored.title'])
    expect(createPageTranslator('ka').t('ui.table.ignored.title')).toBe(dictionary('ka')['ui.table.ignored.title'])
    expect(createPageTranslator('uk', undefined, { uk: { 'ui.table.ignored.title': 'app' } }).t('ui.table.ignored.title')).toBe('app')
    expect(createPageTranslator('en', { 'ui.table.ignored.title': 'server' }).t('ui.table.ignored.title')).toBe('server')
  })
})

function table(): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    endpoint: '/_xk/table/admin.items',
    columns: [{ type: 'text', name: 'name', title: 'Name' }],
    search: { enabled: true, fields: ['name'] },
  } as unknown as Table
}

function data(ignored: unknown[], names = ['Alpha']): TableData {
  return {
    rows: names.map((name, index) => ({ key: index + 1, cells: { name: { v: name } } })),
    meta: { page: 1, perPage: 25, total: names.length, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored },
  } as unknown as TableData
}

async function render(initial: TableData, answer: () => TableData = () => initial, locale = 'en'): Promise<Mounted> {
  server = installInertiaServer()
  server.route('GET', '/items', () => ({ page: { component: 'Test', url: '/items', props: { data: answer() } } }))
  mounted = await mount(XitekitPage, { schema: table(), xk: { ...app, locale }, errors: {}, data: initial }, createXitekit(), '/items?filter[secret]=1')
  await flush(5)
  return mounted
}

function notice(): HTMLElement | null {
  return mounted!.root.querySelector('[data-xk="table-ignored"]')
}

async function search(term: string): Promise<void> {
  const input = mounted!.root.querySelector<HTMLInputElement>('input[name="search"]')!
  input.value = term
  input.dispatchEvent(new Event('input', { bubbles: true }))
  mounted!.root.querySelector<HTMLFormElement>('[data-xk="table-search-form"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush(15)
}

describe('meta.ignored notice', () => {
  it('lists each ignored parameter with its reason, as escaped text, outside any alert role', async () => {
    await render(
      data([
        { param: 'filter[secret]', reason: 'unknown' },
        { param: 'sort', value: '<img src=x onerror=alert(1)>', reason: 'not_allowed' },
      ]),
    )
    const element = notice()!
    expect(element).not.toBeNull()
    expect(element.getAttribute('role')).not.toBe('alert')
    expect(element.textContent).toContain('Some parameters in the address were not applied')
    expect(element.textContent).toContain('filter[secret]: not a column, filter or search field of this table')
    expect(element.textContent).toContain('sort=<img src=x onerror=alert(1)>: not allowed for this table')
    expect(element.querySelector('img')).toBeNull()
    expect([...element.querySelectorAll('[data-xk-ignored-reason]')].map((item) => item.getAttribute('data-xk-ignored-reason'))).toEqual(['unknown', 'not_allowed'])
  })

  it('shows nothing for an empty list', async () => {
    await render(data([]))
    expect(notice()).toBeNull()
  })

  it('closes, stays closed for the same list, and shows again for a new one', async () => {
    let next = data([{ param: 'filter[secret]', reason: 'unknown' }], ['Beta'])
    await render(data([{ param: 'filter[secret]', reason: 'unknown' }]), () => next)
    const close = notice()!.querySelector<HTMLButtonElement>('button[aria-label="Close"]')
    expect(close).not.toBeNull()
    close!.click()
    await flush(5)
    expect(notice()).toBeNull()
    await search('b')
    expect(mounted!.root.textContent).toContain('Beta')
    expect(notice()).toBeNull()
    next = data([{ param: 'search[sku]', reason: 'disabled' }], ['Gamma'])
    await search('g')
    expect(notice()?.textContent).toContain('search[sku]: switched off for this table')
  })

  it('uses the page locale', async () => {
    await render(data([{ param: 'sort', value: '-phone', reason: 'masked' }]), undefined, 'uk')
    expect(notice()?.textContent).toContain(dictionary('uk')['ui.table.ignored.title'])
    expect(notice()?.textContent).toContain('sort=-phone: замасковану колонку')
  })
})
