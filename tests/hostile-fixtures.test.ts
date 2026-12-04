// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  XitekitErrorPage,
  XitekitPage,
  authLinks,
  createXitekit,
  isStatValue,
  safeHref,
  safeNavHref,
  safeWidgetUrl,
  type Dashboard,
  type Form,
  type SharedProps,
} from '../src/index.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

/**
 * Negative spec fixtures rendered as they are: a server that breaks the
 * contract must not get the renderer to request, link to or render anything
 * the contract forbids.
 */

const app = fixture<SharedProps>('shared-props/valid/full.json')
const response = fixture('dashboard/defs/tableWidgetResponse/valid/recent-orders.json')

let mounted: Mounted | undefined
let calls: string[] = []

function stubFetch(): void {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const url = String(input)
      if (!url.startsWith('/_xk/')) {
        // Icons and anything else: no network in tests.
        return new Response('{}', { status: 404 })
      }
      calls.push(url)
      return new Response(JSON.stringify(response), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

/** Every link the page renders passes the display-link rule; nothing script-like is in the DOM. */
function expectSafeDom(root: HTMLElement): void {
  for (const anchor of root.querySelectorAll('a[href]')) {
    expect(safeHref(anchor.getAttribute('href')), anchor.outerHTML).toBeDefined()
  }
  const html = root.innerHTML.toLowerCase()
  expect(html).not.toContain('javascript:')
  expect(html).not.toContain('evil.example')
  expect(html).not.toContain('<script')
}

describe('invalid dashboard fixtures', () => {
  it.each(fixtureDir<Dashboard>('dashboard/invalid'))('%s: no crash, no unsafe request or link', async (_path, schema) => {
    stubFetch()
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(mounted.errors).toEqual([])
    // Only spec widget URLs are requested, each exactly as the widget gives it.
    const widgets = Array.isArray(schema.widgets) ? (schema.widgets as { url?: unknown }[]) : []
    const allowed = widgets.map((widget) => safeWidgetUrl(widget.url)).filter((url) => url !== undefined)
    for (const url of calls) {
      expect(allowed).toContain(url)
    }
    for (const widget of widgets) {
      if (typeof widget.url === 'string' && safeWidgetUrl(widget.url) === undefined) {
        expect(calls).not.toContain(widget.url)
      }
    }
    expectSafeDom(mounted.root)
  })

  it.each(fixtureDir<Dashboard>('dashboard/invalid').filter(([path]) => /url-|table-and-url|table-without/.test(path)))(
    '%s: the broken table widget shows an error and requests nothing',
    async (_path, schema) => {
      stubFetch()
      mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/admin')
      await flush(10)
      const states = [...mounted.root.querySelectorAll('[data-xk="table-widget"]')].map((element) => element.getAttribute('data-xk-state'))
      expect(states).toContain('error')
    },
  )

  it.each(
    fixtureDir<Dashboard>('dashboard/invalid').filter(([, schema]) =>
      (schema.widgets ?? []).some((widget) => widget.type === 'stat' && !isStatValue((widget as { value?: unknown }).value)),
    ),
  )('%s: a stat value outside the D19 encodings is shown as a dash, never as sent', async (_path, schema) => {
    stubFetch()
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    for (const widget of schema.widgets) {
      if (widget.type === 'stat' && !isStatValue(widget.value)) {
        const value = mounted.root.querySelector(`[data-xk-widget="${widget.id}"] [data-xk="stat-value"]`)
        expect(value?.textContent, widget.id).toBe('—')
      }
    }
  })
})

describe('invalid table-data fixtures embedded as widget data', () => {
  type TableData = { rows?: { cells?: Record<string, Record<string, unknown>> }[] }

  /** Every string and number leaf of a value, as it could appear in the DOM. */
  function leaves(value: unknown): string[] {
    if (typeof value === 'string') {
      return [value]
    }
    if (typeof value === 'number') {
      return [String(value)]
    }
    if (value !== null && typeof value === 'object') {
      return Object.values(value).flatMap(leaves)
    }
    return []
  }

  /** A dashboard with one table widget that embeds `data`, one text column per cell name in it. */
  function dashboardWith(data: TableData): Dashboard {
    const cells = [...new Set((data.rows ?? []).flatMap((row) => Object.keys(row.cells ?? {})))]
    // A fixture without rows still gets a valid table (one column), so it is rendered too.
    const names = cells.length > 0 ? cells : ['name']
    return {
      $v: 1,
      kind: 'dashboard',
      id: 'admin.hostile',
      title: 'Hostile',
      widgets: [
        {
          type: 'table',
          id: 'hostile',
          title: 'Hostile',
          table: {
            $v: 1,
            kind: 'table',
            id: 'admin.hostile.rows',
            endpoint: '/_xk/table/admin.hostile.rows',
            columns: names.map((name) => ({ name, title: `Column ${name}`, type: 'text' })),
          },
          data,
        },
      ],
    } as unknown as Dashboard
  }

  it.each(fixtureDir<TableData>('table-data/invalid'))('%s: no unmasked value, no unsafe link, no markup', async (path, data) => {
    stubFetch()
    mounted = await mount(XitekitPage, { schema: dashboardWith(data), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(mounted.errors).toEqual([])
    expect(calls).toEqual([])
    // The checks below must run against a rendered table: every fixture is
    // shown (none is refused), with exactly its rows.
    const widget = mounted.root.querySelector('[data-xk="table-widget"]')
    expect(widget?.getAttribute('data-xk-state')).toBe('ready')
    expect(widget?.querySelectorAll('tbody > tr[data-slot="tr"]').length).toBe((data.rows ?? []).length)
    expectSafeDom(mounted.root)
    expect(mounted.root.querySelector('[data-xk="table-widget"] img, [data-xk="table-widget"] script, [data-xk="table-widget"] b')).toBeNull()
    for (const row of data.rows ?? []) {
      for (const [name, cell] of Object.entries(row.cells ?? {})) {
        if (cell.masked === undefined || cell.masked === false) {
          continue
        }
        // A masked cell shows its mask string `v` only: nothing else it carries
        // (text, formatted, href, tooltip, copy, a structured `v`) reaches the DOM.
        const mask = typeof cell.v === 'string' ? cell.v : undefined
        const unmasked = Object.entries(cell)
          .filter(([key]) => key !== 'masked' && key !== 'format' && !(key === 'v' && mask !== undefined))
          .flatMap(([, value]) => leaves(value))
          .filter((value) => value.length >= 4)
        if (/masked-(with-(text|formatted|href|tooltip|copy)|structured)\.json$/.test(path)) {
          // These fixtures put an unmasked value next to the mask: the sweep must check it.
          expect(unmasked.length, name).toBeGreaterThan(0)
        }
        for (const value of unmasked) {
          expect(mounted.root.innerHTML, `${name}: ${value}`).not.toContain(value)
        }
        if (mask !== undefined) {
          expect(mounted.root.textContent).toContain(mask)
        }
      }
    }
  })

  it('renders an html cell as text, never as markup (html-cell)', async () => {
    stubFetch()
    const data = fixture<TableData>('table-data/invalid/html-cell.json')
    mounted = await mount(XitekitPage, { schema: dashboardWith(data), xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(10)
    expect(mounted.root.querySelector('[data-xk="table-widget"] b')).toBeNull()
    expect(mounted.root.querySelector('[data-xk="table-widget"]')?.getAttribute('data-xk-state')).not.toBe('error')
  })
})

describe('invalid Xitekit page fixtures', () => {
  type PageFixture = { component: string; props: Record<string, unknown> }

  it.each(fixtureDir<PageFixture>('page/invalid'))('%s: no crash, no unsafe link, no echoed password', async (_path, page) => {
    stubFetch()
    const component = page.component === 'XitekitError' ? XitekitErrorPage : XitekitPage
    mounted = await mount(component, page.props, createXitekit(), '/login')
    await flush(10)
    expect(mounted.errors).toEqual([])
    expectSafeDom(mounted.root)
    for (const url of calls) {
      expect(safeWidgetUrl(url)).toBe(url)
    }
    const schema = page.props.schema as Form | undefined
    if (schema?.kind === 'form') {
      // Passwords never come back into the page, whatever `values` carries (D20).
      for (const input of mounted.root.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
        expect(input.value).toBe('')
      }
      for (const [name, value] of Object.entries(schema.values ?? {})) {
        if (/password/i.test(name) && typeof value === 'string' && value !== '') {
          expect(mounted.root.innerHTML).not.toContain(value)
        }
      }
      // auth.* presets render in the auth layout, whatever layout arrives (D18).
      if (schema.preset?.startsWith('auth.')) {
        expect(mounted.root.querySelector('[data-xk-layout]')?.getAttribute('data-xk-layout')).toBe('auth')
      }
    }
  })

  it('does not put undeclared page props (old input, values) into the DOM', async () => {
    stubFetch()
    const props = {
      schema: fixture('auth/valid/login.json'),
      xk: fixture('shared-props/valid/auth-page.json'),
      errors: {},
      old: 'old-input-leak',
      values: 'values-prop-leak',
      dashboard: 'payload-leak',
    }
    mounted = await mount(XitekitPage, props, createXitekit(), '/login')
    expect(mounted.root.innerHTML).not.toContain('leak')
    expect(mounted.warnings.join('\n')).not.toContain('Extraneous non-props attributes')
  })
})

describe('invalid auth links fixtures (D21)', () => {
  it.each(fixtureDir<Form>('auth/invalid').filter(([path]) => path.includes('/links-')))(
    '%s: renders only navHref links of an auth.* preset',
    async (_path, form) => {
      const links = authLinks(form)
      for (const link of links) {
        expect(safeNavHref(link.href)).toBe(link.href)
        expect(['forgot', 'register']).toContain(link.name)
      }
      if (!form.preset?.startsWith('auth.')) {
        expect(links).toEqual([])
      }
      mounted = await mount(XitekitPage, { schema: form, xk: fixture('shared-props/valid/auth-page.json'), errors: {} }, createXitekit(), '/login')
      const rendered = [...mounted.root.querySelectorAll('[data-xk-auth-link]')].map((anchor) => anchor.getAttribute('href'))
      expect(rendered).toEqual(links.map((link) => link.href))
      const html = mounted.root.innerHTML.toLowerCase()
      expect(html).not.toContain('javascript:')
      expect(html).not.toContain('href="http:')
      expect(html).not.toMatch(/href="\/\//)
    },
  )
})
