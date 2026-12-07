// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, type Form } from '../src/index.ts'
import { chartView } from '../src/chart/model'
import { cellView } from '../src/dashboard/cells'
import { readActivityPage } from '../src/detail/activity'
import { readFormRef } from '../src/form/modal'
import { initialValues, interpretSaveResponse, saveRequest } from '../src/form/model'
import { readResolveResponse } from '../src/form/resolve'
import { readTwoFactorAnswer } from '../src/form/twoFactor'
import { fileItem, readUploadResponse } from '../src/form/upload'
import { readPaletteResponse } from '../src/layouts/paletteSearch'
import { readInboxPage } from '../src/notifications/inbox'
import { readButtonResponse } from '../src/table/commands'
import { readRevealResponse, readRunStarted, readSelection } from '../src/table/protocol'
import { IGNORED_KEY_FIXTURES, appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

/**
 * D115 item 1: a renderer ignores object members it does not know, at any
 * depth, outside commands. Every consumer fixture (a payload of a later
 * minor) renders exactly like the same payload with its unknown members
 * stripped.
 */

type Json = Record<string, unknown>
interface Consumer {
  unknown: string[]
  payload: Json
}

function strip(payload: Json, pointers: readonly string[]): Json {
  const copy = structuredClone(payload)
  for (const pointer of pointers) {
    const parts = pointer.split('/').slice(1).map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    const last = parts.pop()!
    let node: unknown = copy
    for (const part of parts) {
      node = (node as Json)[part]
    }
    delete (node as Json)[last]
  }
  return copy
}

const shared = appShared()
const tableData = fixture('table-data/valid/full.json')
const table = fixture('table/valid/full.json')
const form = fixture('form/valid/create.json')

function props(kind: string, payload: Json): Json {
  switch (kind) {
    case 'page':
      return payload.props as Json
    case 'shared-props':
      return { schema: form, xk: payload }
    case 'table-data':
      return { schema: table, xk: shared, data: payload }
    case 'table':
      return { schema: payload, xk: shared, data: tableData }
    default:
      return { schema: payload, xk: shared }
  }
}

const consumers = ['dashboard', 'detail', 'form', 'page', 'shared-props', 'table', 'table-data'].flatMap((kind) =>
  fixtureDir<Consumer>(`${kind}/consumer`).map(([path, consumer]) => [path, kind, consumer] as const),
)

let mounted: Mounted | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  useToast().clear()
})

async function render(page: Json): Promise<{ text: string; errors: unknown[]; markers: number }> {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
  mounted = await mount(XitekitPage, page)
  const result = {
    text: document.body.textContent ?? '',
    errors: mounted.errors,
    markers: document.querySelectorAll('[data-xk="unknown-kind"], [data-xk="invalid-payload"], [data-xk="unknown-widget"], [data-xk="table-error"]').length,
  }
  mounted.unmount()
  mounted = undefined
  vi.unstubAllGlobals()
  return result
}

describe('D115 consumer fixtures', () => {
  it('has the seven fixtures of the spec', () => {
    expect(consumers.length).toBe(7)
  })

  it.each(consumers)('%s renders like the payload without its unknown keys', async (_path, kind, consumer) => {
    const later = await render(props(kind, consumer.payload))
    const known = await render(props(kind, strip(consumer.payload, consumer.unknown)))
    expect(later.errors).toEqual([])
    expect(later.markers).toBe(known.markers)
    expect(later.markers).toBe(0)
    expect(later.text).toBe(known.text)
  })
})

describe('D115 spec fixtures that break their schema only by an unknown member', () => {
  it.each([...IGNORED_KEY_FIXTURES])('%s exists in the pinned spec', (path) => {
    expect(fixture(path)).toBeTypeOf('object')
  })
})

describe('D115 item 2: unknown discriminators', () => {
  async function page(props: Json): Promise<Mounted> {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
    mounted = await mount(XitekitPage, props)
    return mounted
  }

  it('shows a widget of an unknown type as the unsupported placeholder', async () => {
    const dashboard = { $v: 1, kind: 'dashboard', id: 'd', title: 'D', widgets: [{ type: 'heatmap', id: 'h', title: 'Heat', secret: 's3cret' }] }
    const view = await page({ schema: dashboard, xk: shared })
    const placeholder = view.root.querySelector('[data-xk="unknown-widget"]')
    expect(placeholder?.textContent?.trim()).toBe('Not supported in this version')
    expect(view.root.textContent).not.toContain('s3cret')
    expect(view.root.textContent).not.toContain('Heat')
  })

  it('shows a stat with an unknown valueType and a chart of an unknown kind as unsupported', async () => {
    const dashboard = {
      $v: 1,
      kind: 'dashboard',
      id: 'd',
      title: 'D',
      widgets: [
        { type: 'stat', id: 's', label: 'Rating', valueType: 'stars', value: 'raw-value' },
        { type: 'chart', id: 'c', title: 'Chart', chart: 'sankey', data: { labels: [], series: [] } },
      ],
    }
    const view = await page({ schema: dashboard, xk: shared })
    expect(view.root.querySelector('[data-xk="stat-value"]')?.textContent).toBe('Not supported in this version')
    expect(view.root.querySelector('[data-xk-widget="c"] [data-xk="unknown-widget"]')).not.toBeNull()
    expect(view.root.textContent).not.toContain('raw-value')
  })

  it('shows a column of an unknown type or format as unsupported, nothing of the cell', async () => {
    const schema = structuredClone(table) as Json & { columns: Json[] }
    const name = schema.columns.find((column) => column.name === 'name')!
    name.type = 'sparkline'
    const created = schema.columns.find((column) => column.name === 'createdAt')!
    created.format = 'relative'
    const view = await page({ schema, xk: shared, data: tableData })
    const cells = view.root.querySelectorAll('[data-xk="cell-unsupported"]')
    expect(cells.length).toBe(2)
    expect(view.root.textContent).not.toContain('Alpha Widget')
    expect([...cells].every((cell) => cell.textContent === 'Not supported in this version')).toBe(true)
  })

  it('shows a detail block of an unknown type as the placeholder and the other blocks as usual', async () => {
    const schema = structuredClone(fixture('detail/valid/blocks.json')) as Json & { blocks: Json[] }
    schema.blocks.push({ type: 'timeline', id: 'later', title: 'Later', items: ['x'] })
    const view = await page({ schema, xk: shared })
    expect(view.root.querySelector('[data-xk="unknown-widget"][data-xk-unknown-type="timeline"]')).not.toBeNull()
    expect(view.root.querySelector('[data-xk-block-type="fields"]')).not.toBeNull()
  })

  it.each([
    ['an unknown field type', (form: Json & { fields: Json[] }) => form.fields.push({ type: 'signature', name: 'sig' }), 'unknown-field-type'],
    ['an unknown inputType', (form: Json & { fields: Json[] }) => form.fields.push({ type: 'text', name: 'iban', inputType: 'iban' }), 'unknown-input-type'],
    ['an unknown datetime mode', (form: Json & { fields: Json[] }) => form.fields.push({ type: 'datetime', name: 'at', mode: 'week' }), 'unknown-field-mode'],
    ['an unknown submit method', (form: Json) => (form.submit = { method: 'patch' }), 'unknown-submit-method'],
  ])('fails closed on a form with %s: an error, no input, nothing that submits', async (_name, change, reason) => {
    const schema = structuredClone(form) as Json & { fields: Json[] }
    change(schema)
    const view = await page({ schema, xk: shared })
    expect(view.root.querySelector('[data-xk="form-invalid"]')?.getAttribute('data-xk-reason')).toBe(reason)
    expect(document.querySelectorAll('input, textarea, select, button[type="submit"]').length).toBe(0)
  })

  it('drops a command that carries a member the renderer does not know (D43 stays fail closed)', async () => {
    const schema = structuredClone(table) as Json & { buttons: { global: Json[] } }
    schema.buttons.global[0]!.laterFlag = true
    const view = await page({ schema, xk: shared, data: tableData })
    expect(view.root.querySelector('[data-xk-command="create"]')).toBeNull()
  })
})

describe('D115 readers ignore unknown members and keep them out of requests', () => {
  it('reads the spec fixtures that break their schema only by an unknown member', () => {
    expect(chartView(fixture('dashboard/defs/chart/invalid/extra-key.json')).source).not.toBe('invalid')
    expect(readActivityPage(fixture('detail/defs/activityPage/invalid/extra-key.json'))).toBeDefined()
    expect(readInboxPage(fixture('notifications/invalid/menu-badge-extra-key.json'))).toBeDefined()
    expect(readPaletteResponse(fixture('shared-props/defs/paletteResponse/invalid/total-in-module.json'))).toBeDefined()
    expect(readTwoFactorAnswer(fixture('auth/defs/twoFactorResponse/invalid/setup-qr-image.json'))?.type).toBe('setup')
  })

  it('reads protocol answers with later members', () => {
    expect(readSelection({ count: 1, showSelected: false, later: [1], state: { token: 'abcdefghijklmnop', later: 1 } })).toEqual({ count: 1, showSelected: false, state: { token: 'abcdefghijklmnop' } })
    expect(readRunStarted({ runId: 'r', later: 1 })).toEqual({ runId: 'r' })
    expect(readRevealResponse({ value: 'x', later: 1 })).toEqual({ value: 'x' })
    expect(readResolveResponse({ fields: [], values: {}, later: 1 })).toEqual({ fields: [], values: {} })
    expect(interpretSaveResponse(201, { status: 'created', later: 13 })).toEqual({ type: 'saved' })
    expect(readUploadResponse({ token: 'u'.repeat(32), later: 1 })?.token).toBe('u'.repeat(32))
    expect(fileItem({ id: 7, later: 1 })).toEqual({ id: 7 })
    expect(fileItem({ id: 7, token: 'u'.repeat(32) })).toBeUndefined()
  })

  it('reads a command answer with later members but never an Inertia page object', () => {
    expect(readButtonResponse({ redirect: '/x', later: 1 })).toEqual({ redirect: '/x', notify: [] })
    expect(readButtonResponse({ component: 'Xitekit', props: {}, url: '/x' })).toBeUndefined()
  })

  it('reads an async_select create ref with a later member, never a command ref with one', () => {
    expect(readFormRef({ form: 'admin.brands.create', later: 1 }, true)).toEqual({ form: 'admin.brands.create' })
    expect(readFormRef({ form: 'admin.brands.create', later: 1 })).toBeUndefined()
  })

  it('never sends unknown members of money, phone and datetime range values back', () => {
    const schema = {
      $v: 1,
      kind: 'form',
      id: 'f',
      mode: 'page',
      endpoint: '/_xk/form/f',
      fields: [
        { type: 'money', name: 'price', currencies: ['UAH'] },
        { type: 'phone', name: 'phone' },
        { type: 'datetime', name: 'period', mode: 'range' },
      ],
      values: {
        price: { amount: '1.00', currency: 'UAH', later: 1 },
        phone: { number: '+380501234567', country: 'UA', later: 1 },
        period: { from: '2026-01-01', to: '2026-01-31', later: 1 },
      },
    } as unknown as Form
    expect(saveRequest(schema, initialValues(schema)).values).toEqual({
      price: { amount: '1.00', currency: 'UAH' },
      phone: { number: '+380501234567', country: 'UA' },
      period: { from: '2026-01-01', to: '2026-01-31' },
    })
  })

  it('shows an unknown cell format as unsupported and keeps a mask', () => {
    expect(cellView({ type: 'text', name: 'x' } as never, { v: 'raw', format: 'relative' } as never, 'en').unsupported).toBe(true)
    expect(cellView({ type: 'sparkline', name: 'x' } as never, undefined, 'en').unsupported).toBe(true)
    const masked = cellView({ type: 'sparkline', name: 'x' } as never, { v: '•••', masked: true } as never, 'en')
    expect(masked.masked).toBe(true)
    expect(masked.text).toBe('•••')
  })
})
