import { readFileSync, readdirSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Connect, Plugin, PreviewServer, ResolvedConfig, ViteDevServer } from 'vite'

/**
 * Mock Inertia host for the playground. Pages come from the spec fixtures
 * vendored in vendor/xitekit-spec (pinned by spec.lock):
 *
 *   fixtures/auth/valid/<name>.json  ->  /auth/<name>
 *   fixtures/form/valid/<name>.json  ->  /form/<name>
 *
 * Every fixture page is the Inertia component `Xitekit` with props
 * `{schema, xk, errors}`; `xk` is built from the shared-props and layout
 * fixtures plus the vendored i18n dictionary of the current locale.
 * Unknown paths answer 404 with the `XitekitError` page.
 */

export type JsonObject = Record<string, unknown>

export type MockPage = {
  component: string
  props: JsonObject
}

export type InertiaPageObject = {
  component: string
  props: JsonObject
  url: string
  version: string
  encryptHistory: boolean
  clearHistory: boolean
}

export type MockRoute = {
  path: string
  /** Fixture path relative to vendor/xitekit-spec/fixtures. */
  fixture: string
  schema: JsonObject
}

export type MockResponse = {
  status: number
  headers?: Record<string, string>
  body?: string
}

export const MOCK_VERSION = 'dev'
export const PAGE_COMPONENT = 'Xitekit'
export const ERROR_COMPONENT = 'XitekitError'
export const INDEX_COMPONENT = 'Index'
export const LOCALE_COOKIE = 'xk_locale'
export const DEFAULT_LOCALE = 'en'

const SPEC_DIR = fileURLToPath(new URL('../../vendor/xitekit-spec/', import.meta.url))
const FIXTURES_DIR = join(SPEC_DIR, 'fixtures')

/** Fixture directories served as pages, by route prefix. */
export const PAGE_FIXTURE_DIRS = ['auth/valid', 'form/valid'] as const

/** Locales with a vendored dictionary, with their own names. */
export const LOCALES: readonly { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'uk', label: 'Українська' },
  { code: 'ru', label: 'Русский' },
  { code: 'ka', label: 'ქართული' },
]

function readJson<T = JsonObject>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

export function readFixture<T = JsonObject>(relativePath: string): T {
  return readJson<T>(join(FIXTURES_DIR, relativePath))
}

export function dictionary(locale: string): Record<string, string> {
  return readJson<Record<string, string>>(join(SPEC_DIR, 'i18n', `${locale}.json`))
}

/** One route per page fixture, sorted by path. */
export function fixtureRoutes(): MockRoute[] {
  const routes: MockRoute[] = []
  for (const dir of PAGE_FIXTURE_DIRS) {
    const prefix = dir.split('/')[0]
    for (const file of readdirSync(join(FIXTURES_DIR, dir)).sort()) {
      if (!file.endsWith('.json')) {
        continue
      }
      const fixture = `${dir}/${file}`
      routes.push({ path: `/${prefix}/${basename(file, '.json')}`, fixture, schema: readFixture(fixture) })
    }
  }
  return routes.sort((a, b) => a.path.localeCompare(b.path))
}

const routes = fixtureRoutes()

export function pathOf(url: string): string {
  const path = url.split(/[?#]/)[0] ?? '/'
  return path.length === 0 ? '/' : path
}

export function resolveLocale(locale: string | undefined): string {
  return LOCALES.some((entry) => entry.code === locale) ? (locale as string) : DEFAULT_LOCALE
}

function isAuthSchema(schema: JsonObject): boolean {
  return typeof schema.preset === 'string' && schema.preset.startsWith('auth.')
}

/**
 * `props.xk` for a page. App pages start from shared-props/valid/full.json
 * (menu, layout with topbar, page chrome, notify, user); guest and auth pages
 * from shared-props/valid/guest.json with layout/valid/guest.json. The
 * dictionary, locale and locale list are replaced with the vendored ones.
 */
export function sharedProps(kind: 'app' | 'guest', locale: string): JsonObject {
  const base =
    kind === 'app'
      ? readFixture('shared-props/valid/full.json')
      : { ...readFixture('shared-props/valid/guest.json'), layout: readFixture('layout/valid/guest.json') }
  const resolved = resolveLocale(locale)
  return {
    ...base,
    i18n: dictionary(resolved),
    locale: resolved,
    locales: LOCALES,
  }
}

/** `/admin` is the menu fixture's dashboard link; it shows the index page. */
const INDEX_PATHS = new Set(['/', '/admin'])

export function lookupPage(url: string, locale: string = DEFAULT_LOCALE): MockPage | undefined {
  const path = pathOf(url)
  if (INDEX_PATHS.has(path)) {
    return {
      component: INDEX_COMPONENT,
      props: {
        routes: routes.map((route) => ({
          path: route.path,
          fixture: route.fixture,
          kind: route.schema.kind,
          preset: route.schema.preset ?? null,
          title: route.schema.title ?? null,
        })),
        xk: sharedProps('app', locale),
      },
    }
  }
  const route = routes.find((entry) => entry.path === path)
  if (!route) {
    return undefined
  }
  return {
    component: PAGE_COMPONENT,
    props: {
      schema: route.schema,
      xk: sharedProps(isAuthSchema(route.schema) ? 'guest' : 'app', locale),
      errors: {},
    },
  }
}

function pageObject(page: MockPage, url: string): InertiaPageObject {
  return {
    component: page.component,
    props: page.props,
    url,
    version: MOCK_VERSION,
    encryptHistory: false,
    clearHistory: false,
  }
}

export function buildPageObject(url: string, locale: string = DEFAULT_LOCALE): InertiaPageObject | undefined {
  const page = lookupPage(url, locale)
  return page ? pageObject(page, url) : undefined
}

export function buildErrorPageObject(url: string, status: number, locale: string = DEFAULT_LOCALE): InertiaPageObject {
  return pageObject({ component: ERROR_COMPONENT, props: { status, xk: sharedProps('guest', locale) } }, url)
}

/** JSON for a `<script type="application/json">`; `<` is escaped so the script cannot close itself. */
export function serializeInertiaPage(page: InertiaPageObject): string {
  return JSON.stringify(page).replace(/</g, '\\u003c')
}

export function injectPage(html: string, page: InertiaPageObject): string {
  const script = `<script data-page="app" type="application/json">${serializeInertiaPage(page)}</script>`
  // A replacer function: a replacement string would expand `$&`, `$'` and
  // `$`` found in the page JSON.
  return html.replace('</body>', () => `    ${script}\n  </body>`)
}

export function readLocaleCookie(cookieHeader: string | undefined): string {
  for (const part of (cookieHeader ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === LOCALE_COOKIE) {
      return resolveLocale(decodeURIComponent(rest.join('=')))
    }
  }
  return DEFAULT_LOCALE
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): MockResponse {
  return {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  }
}

/** `POST /_xk/locale {locale}` (§8.11): 204 and a cookie, or 422. */
export function handleLocale(body: unknown): MockResponse {
  const locale = (body as { locale?: unknown } | null)?.locale
  if (typeof locale !== 'string' || !LOCALES.some((entry) => entry.code === locale)) {
    return json(422, { errors: { locale: ['The selected locale is invalid.'] } })
  }
  return {
    status: 204,
    headers: { 'Set-Cookie': `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; SameSite=Lax` },
  }
}

type MockField = {
  type: string
  name: string
  label?: string
  required?: boolean
  visible?: boolean
  readonly?: boolean
  confirmation?: boolean
  inputType?: string
}

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function attributeName(field: MockField, messages: Record<string, string>): string {
  return field.label ?? messages[`auth.field.${field.name}`] ?? field.name.replace(/_/g, ' ')
}

/**
 * Save endpoint of a fixture form (`POST {endpoint}` or `PUT {endpoint}/{key}`).
 * Answers like a backend would, with spec shapes only:
 * - 422 `validation-error` for empty required fields and mismatched confirmations
 *   (messages from the `form.validation.*` dictionary keys);
 * - auth presets: the auth `response` fixture (redirect);
 * - other forms: a `saveResponse` fixture.
 */
export function handleSave(method: string, url: string, body: unknown, locale: string): MockResponse | undefined {
  const path = pathOf(url)
  const route = routes.find((entry) => {
    const endpoint = entry.schema.endpoint
    if (typeof endpoint !== 'string') {
      return false
    }
    const model = entry.schema.model as { key?: unknown } | undefined
    const target = model?.key !== undefined ? `${endpoint}/${encodeURIComponent(String(model.key))}` : endpoint
    return target === path
  })
  if (!route || (method !== 'POST' && method !== 'PUT')) {
    return undefined
  }
  const messages = dictionary(resolveLocale(locale))
  const values = ((body as { values?: unknown } | null)?.values ?? {}) as JsonObject
  const errors: Record<string, string[]> = {}
  for (const field of route.schema.fields as MockField[]) {
    if (field.visible === false || field.readonly) {
      continue
    }
    const attribute = attributeName(field, messages)
    if (field.required && isEmpty(values[field.name])) {
      errors[field.name] = [messages['form.validation.required']!.replace('{attribute}', attribute)]
    }
    if (field.confirmation && values[field.name] !== values[`${field.name}_confirmation`]) {
      errors[field.name] = [messages['form.validation.confirmed']!.replace('{attribute}', attribute)]
    }
  }
  if (Object.keys(errors).length > 0) {
    return json(422, { errors })
  }
  if (isAuthSchema(route.schema)) {
    return json(200, { ...readFixture<JsonObject>('auth/defs/response/valid/redirect.json'), redirect: '/' })
  }
  return json(200, readFixture('form/defs/saveResponse/valid/updated.json'))
}

function isViteInternal(url: string): boolean {
  const path = pathOf(url)
  return (
    path.startsWith('/@') ||
    path.startsWith('/node_modules') ||
    path.startsWith('/src/') ||
    path.startsWith('/playground/') ||
    path.startsWith('/assets/') ||
    /\.[a-z0-9]+$/i.test(path)
  )
}

function send(res: ServerResponse, response: MockResponse): void {
  res.statusCode = response.status
  for (const [key, value] of Object.entries(response.headers ?? {})) {
    res.setHeader(key, value)
  }
  res.end(response.body ?? '')
}

function sendInertia(res: ServerResponse, status: number, page: InertiaPageObject): void {
  send(res, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Inertia': 'true',
      Vary: 'X-Inertia',
    },
    body: JSON.stringify(page),
  })
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(chunk as Buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (text.length === 0) {
    return undefined
  }
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

type HtmlSource = (url: string) => Promise<string>

function mockHostMiddleware(html: HtmlSource) {
  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction): void => {
    const url = req.url ?? '/'
    const method = (req.method ?? 'GET').toUpperCase()
    const locale = readLocaleCookie(req.headers.cookie)

    if (pathOf(url).startsWith('/_xk/')) {
      void readBody(req).then((body) => {
        const response =
          pathOf(url) === '/_xk/locale' && method === 'POST' ? handleLocale(body) : handleSave(method, url, body, locale)
        send(res, response ?? json(404, { message: 'Not Found' }))
      }, next)
      return
    }

    if (method !== 'GET' || isViteInternal(url)) {
      next()
      return
    }

    const inertia = req.headers['x-inertia'] === 'true'
    // Asset version mismatch: ask the client for a full reload.
    if (inertia && req.headers['x-inertia-version'] && req.headers['x-inertia-version'] !== MOCK_VERSION) {
      send(res, { status: 409, headers: { 'X-Inertia-Location': url } })
      return
    }

    const page = buildPageObject(url, locale)
    const status = page ? 200 : 404
    const resolved = page ?? buildErrorPageObject(url, 404, locale)

    if (inertia) {
      sendInertia(res, status, resolved)
      return
    }

    html(url).then((document) => {
      send(res, {
        status,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: injectPage(document, resolved),
      })
    }, next)
  }
}

export function inertiaMockHost(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'inertia-mock-host',
    configResolved(resolved) {
      config = resolved
    },
    configureServer(server: ViteDevServer) {
      const source = resolve(config.root, 'index.html')
      server.middlewares.use(
        mockHostMiddleware((url) => server.transformIndexHtml(url, readFileSync(source, 'utf8'))),
      )
    },
    configurePreviewServer(server: PreviewServer) {
      const built = resolve(config.root, config.build.outDir, 'index.html')
      server.middlewares.use(mockHostMiddleware(async () => readFileSync(built, 'utf8')))
    },
  }
}
