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
 *
 * Saves answer with the canonical protocol (docs/inertia-compat.md): a 303
 * back to the same form page with `props.errors` when validation fails, a
 * 303 to the next page with an `xk.notify` toast on success. Errors and the
 * toast travel to that GET in short-lived cookies. The tolerated plain-JSON
 * answers (422 / 200) are served only on request: `?protocol=json` on the
 * save URL or the form page URL, or the header `X-Xk-Protocol: json`.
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
  headers?: Record<string, string | string[]>
  body?: string
}

/** One toast of `xk.notify` (`shared-props.schema.json`). */
export type MockToast = {
  id: string
  type: 'success' | 'info' | 'warning' | 'error'
  message: string
}

/** What a save hands to the next GET (cookies `xk_errors` / `xk_flash`). */
export type MockFlash = {
  errors?: Record<string, string[]>
  notify?: MockToast[]
}

export type SaveProtocol = 'inertia' | 'json'

export const MOCK_VERSION = 'dev'
export const PAGE_COMPONENT = 'Xitekit'
export const ERROR_COMPONENT = 'XitekitError'
export const INDEX_COMPONENT = 'Index'
export const LOCALE_COOKIE = 'xk_locale'
export const ERRORS_COOKIE = 'xk_errors'
export const FLASH_COOKIE = 'xk_flash'
/** Lifetime of the errors and flash cookies, in seconds: only the next GET reads them. */
export const FLASH_MAX_AGE = 60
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

export function lookupPage(url: string, locale: string = DEFAULT_LOCALE, flash: MockFlash = {}): MockPage | undefined {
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
        xk: withNotify(sharedProps('app', locale), flash.notify),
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
      xk: withNotify(sharedProps(isAuthSchema(route.schema) ? 'guest' : 'app', locale), flash.notify),
      errors: flash.errors ?? {},
    },
  }
}

function withNotify(xk: JsonObject, notify: MockToast[] | undefined): JsonObject {
  return notify && notify.length > 0 ? { ...xk, notify: [...((xk.notify as unknown[] | undefined) ?? []), ...notify] } : xk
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

export function buildPageObject(
  url: string,
  locale: string = DEFAULT_LOCALE,
  flash: MockFlash = {},
): InertiaPageObject | undefined {
  const page = lookupPage(url, locale, flash)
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

export function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  for (const part of (cookieHeader ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

export function readLocaleCookie(cookieHeader: string | undefined): string {
  return resolveLocale(readCookie(cookieHeader, LOCALE_COOKIE))
}

function flashCookie(name: string, value: unknown): string {
  return `${name}=${encodeURIComponent(JSON.stringify(value))}; Path=/; Max-Age=${FLASH_MAX_AGE}; HttpOnly; SameSite=Lax`
}

function clearCookie(name: string): string {
  return `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
}

function readJsonCookie(cookieHeader: string | undefined, name: string): unknown {
  const raw = readCookie(cookieHeader, name)
  if (raw === undefined || raw === '') {
    return undefined
  }
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/**
 * Reads what the previous save left for this GET: the errors (only on the
 * form page they belong to) and the flash toasts. Returns the cookies to
 * clear, so they are read once.
 */
export function readFlash(url: string, cookieHeader: string | undefined): { flash: MockFlash; clear: string[] } {
  const flash: MockFlash = {}
  const clear: string[] = []
  const errors = readJsonCookie(cookieHeader, ERRORS_COOKIE) as { path?: unknown; errors?: unknown } | undefined
  if (readCookie(cookieHeader, ERRORS_COOKIE) !== undefined) {
    clear.push(clearCookie(ERRORS_COOKIE))
  }
  if (errors?.path === pathOf(url) && typeof errors.errors === 'object' && errors.errors !== null) {
    flash.errors = errors.errors as Record<string, string[]>
  }
  const notify = readJsonCookie(cookieHeader, FLASH_COOKIE)
  if (readCookie(cookieHeader, FLASH_COOKIE) !== undefined) {
    clear.push(clearCookie(FLASH_COOKIE))
  }
  if (Array.isArray(notify)) {
    flash.notify = notify as MockToast[]
  }
  return { flash, clear }
}

/**
 * `json` when the client asks for the tolerated plain-JSON answers:
 * `?protocol=json` on the save URL or on the form page (Referer), or the
 * header `X-Xk-Protocol: json`. Otherwise the canonical Inertia 303. A
 * malformed URL or Referer (`http://[`) does not ask for JSON: the save gets
 * the canonical answer, a 303 to the form page.
 */
export function saveProtocol(url: string, headers: { referer?: string; 'x-xk-protocol'?: string | string[] } = {}): SaveProtocol {
  if (headers['x-xk-protocol'] === 'json') {
    return 'json'
  }
  for (const source of [url, headers.referer]) {
    if (source && queryParam(source, 'protocol') === 'json') {
      return 'json'
    }
  }
  return 'inertia'
}

function queryParam(source: string, name: string): string | null {
  try {
    return new URL(source, 'http://mock.invalid').searchParams.get(name)
  } catch {
    return null
  }
}

function seeOther(location: string, cookies: string[] = []): MockResponse {
  return { status: 303, headers: { Location: location, ...(cookies.length > 0 ? { 'Set-Cookie': cookies } : {}) } }
}

let toastCounter = 0

function toastId(): string {
  toastCounter += 1
  return `mock-${Date.now().toString(36)}-${toastCounter}`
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

/** Where a successful save goes: `/` after an auth step, else `page.redirectAfterSave` or the form page. */
function successTarget(route: MockRoute): string {
  if (isAuthSchema(route.schema)) {
    return '/'
  }
  const after = (route.schema.page as { redirectAfterSave?: unknown } | undefined)?.redirectAfterSave
  return typeof after === 'string' && after.startsWith('/') && !after.startsWith('//') ? after : route.path
}

/**
 * Save endpoint of a fixture form (`POST {endpoint}` or `PUT {endpoint}/{key}`).
 * Validates like a backend would: empty required fields and mismatched
 * confirmations (messages from the `form.validation.*` dictionary keys).
 *
 * Canonical answer (`protocol: 'inertia'`, the default):
 * - validation failure: 303 back to the **same** form page; the errors go in
 *   a short-lived cookie and arrive as `props.errors` of that page's GET;
 * - success: 303 to the next page (`/` after an auth step, else
 *   `page.redirectAfterSave` or the form page) with an `xk.notify` toast.
 *
 * Tolerated fallback (`protocol: 'json'`), spec shapes only:
 * - 422 `validation-error`;
 * - auth presets: 200 with the auth `response` fixture (redirect);
 * - other forms: 200 with a `saveResponse` fixture.
 */
export function handleSave(
  method: string,
  url: string,
  body: unknown,
  locale: string,
  protocol: SaveProtocol = 'inertia',
): MockResponse | undefined {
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
  if (protocol === 'inertia') {
    if (Object.keys(errors).length > 0) {
      return seeOther(route.path, [flashCookie(ERRORS_COOKIE, { path: route.path, errors })])
    }
    const message = isAuthSchema(route.schema)
      ? readFixture<{ message: string }>('auth/defs/response/valid/redirect.json').message
      : messages['ui.state.saved']!
    const toast: MockToast = { id: toastId(), type: 'success', message }
    return seeOther(successTarget(route), [flashCookie(FLASH_COOKIE, [toast])])
  }
  if (Object.keys(errors).length > 0) {
    return json(422, { errors })
  }
  if (isAuthSchema(route.schema)) {
    return json(200, { ...readFixture<JsonObject>('auth/defs/response/valid/redirect.json'), redirect: '/' })
  }
  return json(200, readFixture('form/defs/saveResponse/valid/updated.json'))
}

/** `POST /_xk/auth/logout` (the renderer's default logout endpoint): 303 to the login page. */
export function handleLogout(method: string): MockResponse | undefined {
  return method === 'POST' ? seeOther('/auth/login') : undefined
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

function sendInertia(res: ServerResponse, status: number, page: InertiaPageObject, headers: MockResponse['headers'] = {}): void {
  send(res, {
    status,
    headers: {
      ...headers,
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

export function mockHostMiddleware(html: HtmlSource) {
  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction): void => {
    const url = req.url ?? '/'
    const method = (req.method ?? 'GET').toUpperCase()
    const locale = readLocaleCookie(req.headers.cookie)

    if (pathOf(url).startsWith('/_xk/')) {
      void readBody(req)
        .then((body) => {
          const protocol = saveProtocol(url, {
            referer: req.headers.referer,
            'x-xk-protocol': req.headers['x-xk-protocol'],
          })
          const path = pathOf(url)
          const response =
            path === '/_xk/locale' && method === 'POST'
              ? handleLocale(body)
              : path === '/_xk/auth/logout'
                ? handleLogout(method)
                : handleSave(method, url, body, locale, protocol)
          send(res, response ?? json(404, { message: 'Not Found' }))
        })
        // Never leave a request hanging: an unexpected throw answers 500.
        .catch(() => {
          if (!res.headersSent) {
            send(res, json(500, { message: 'Server Error' }))
          } else {
            res.end()
          }
        })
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

    const { flash, clear } = readFlash(url, req.headers.cookie)
    const page = buildPageObject(url, locale, flash)
    const status = page ? 200 : 404
    const resolved = page ?? buildErrorPageObject(url, 404, locale)
    const cookies: Record<string, string[]> = clear.length > 0 ? { 'Set-Cookie': clear } : {}

    if (inertia) {
      sendInertia(res, status, resolved, cookies)
      return
    }

    html(url).then((document) => {
      send(res, {
        status,
        headers: { ...cookies, 'Content-Type': 'text/html; charset=utf-8' },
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
