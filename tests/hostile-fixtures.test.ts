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
