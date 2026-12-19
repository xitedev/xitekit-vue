import { DETAIL_ALL_PATH, HISTORY_URL, allBlocksDetail, historyPage } from './mock-detail'
import { CHARTS_PATH, chartsDashboard, liveChartAnswer } from './mock-charts'
import { FORMATS_PATH, formatsTablePage } from './mock-formats'
import { VARIANTS_PATH, variantsTablePage } from './mock-variants'
import { ALL_FIELDS_PATH, CHILD_PARENT_HANDLES, FORM_OPTIONS, allFieldsForm, childForm, generatedSku } from './mock-forms'
import { readFileSync, readdirSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Connect, Plugin, PreviewServer, ResolvedConfig, ViteDevServer } from 'vite'
import {
  BRANDS,
  answerOptions,
  answerTable,
  fullItems,
  interactiveWidgetTable,
  orderItems,
  pageItems,
  parseQuery,
  positionItems,
  tagItems,
  type MockItem,
  type MockTable,
  type TableFeatureGates,
} from './mock-tables'
import { handleTableExtras, selectionView, withSelectionMeta } from './mock-bulk'
import { handleExportViews, withLiveViews } from './mock-export-views'

/**
 * Mock Inertia host for the playground. Pages come from the spec fixtures
 * vendored in vendor/xitekit-spec (pinned by spec.lock):
 *
 *   fixtures/auth/valid/<name>.json       ->  /auth/<name>
 *   fixtures/dashboard/valid/<name>.json  ->  /dashboard/<name>
 *   fixtures/form/valid/<name>.json       ->  /form/<name>
 *   fixtures/page/valid/<name>.json       ->  /page/<name> (whole Xitekit pages, D16)
 *   fixtures/table/valid/<name>.json      ->  /table/<name> (table pages, synthetic rows)
 *
 * Table pages (`/table/full`, `/table/minimal` and `/page/table`) answer the
 * §8.1 query string over synthetic rows (`mock-tables.ts`): search, sort,
 * filters and pagination, `meta.ignored` for dropped parameters, 422 for a
 * filter value the filter cannot take. A partial reload (`only: ["data"]`)
 * answers `props: {data, errors}` (D16; `errors` is `{}` when empty, D33);
 * `/mock/table-without-errors` answers `props: {data}` alone, like a server
 * that leaves `errors` out of partial reloads. Async filter choices answer
 * `GET {endpoint}/options/{name}`; the lazy widget URL of the dashboard
 * fixtures answers the query parameters its `features` enable (D14).
 *
 * Every fixture page is the Inertia component `Xitekit` with props
 * `{schema, xk, errors}`; `xk` is built from the shared-props and layout
 * fixtures plus the vendored i18n dictionary of the current locale. `auth.*`
 * presets get the `auth` layout (D18). Unknown paths answer 404 with the
 * `XitekitError` page.
 *
 * Lazy dashboard widgets answer `GET {url}` under `/_xk/` with the
 * `tableWidgetResponse` fixture. Every plain request under `/_xk/` (no
 * `X-Inertia`) without `X-Xitekit: 1` answers 400 (D24).
 *
 * Saves answer with the canonical protocol (docs/inertia-compat.md): a 303
 * back to the same form page with `props.errors` when validation fails, a
 * 303 to the next page with an `xk.notify` toast on success. Errors and the
 * toast travel to that GET in short-lived cookies. The tolerated plain-JSON
 * answers (422 / 200) are served only on request: `?protocol=json` on the
 * save URL or the form page URL, or the header `X-Xk-Protocol: json`; a save
 * without `X-Inertia: true` is a JSON client and gets them too (D20, D22).
 *
 * `POST /_xk/auth/login` is rate limited like a backend (D26): the password
 * `wrong-password` fails the login (`auth.failed` under `email`); after
 * `LOGIN_MAX_ATTEMPTS` failures for one email the next submits within
 * `LOGIN_DECAY_SECONDS` are throttled: an Inertia visit gets a 303 back with
 * the message in `props.errors.email` (D27), a JSON client a 429 with
 * `Retry-After` and `{message}`. No password is echoed in either answer.
 *
 * Every Inertia `GET` must carry the current asset version (D30):
 * `X-Inertia-Version: dev`; a missing or different one answers 409 with
 * `X-Inertia-Location` and no body, so the client does a full page load.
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

/**
 * What a save hands to the next GET (cookies `xk_errors` / `xk_flash`).
 * `errors` is the page error bag: one message string per key (D23).
 */
export type MockFlash = {
  errors?: Record<string, string>
  notify?: MockToast[]
}

export type SaveProtocol = 'inertia' | 'json'

/** The password the mock login rejects (`auth.failed`); every other one signs in. */
export const MOCK_WRONG_PASSWORD = 'wrong-password'
/** Failed logins of one email before the next submits are throttled (D26). */
export const LOGIN_MAX_ATTEMPTS = 3
/** How long a throttled email waits, in seconds. */
export const LOGIN_DECAY_SECONDS = 60

/** Failed logins and lock per email (lower-cased), in memory. */
const loginAttempts = new Map<string, { failures: number; lockedUntil?: number }>()

/** Forgets every failed login and lock (tests, a restarted playground). */
export function resetLoginThrottle(): void {
  loginAttempts.clear()
}

/**
 * Seconds a throttled email still waits (`Retry-After`: whole seconds,
 * rounded up, at least 1), or `undefined` when it is not throttled at `now`.
 */
export function loginRetryAfter(email: string, now: number): number | undefined {
  const lockedUntil = loginAttempts.get(email)?.lockedUntil
  if (lockedUntil === undefined || lockedUntil <= now) {
    return undefined
  }
  return Math.max(1, Math.ceil((lockedUntil - now) / 1000))
}

function recordLoginFailure(email: string, now: number): void {
  const entry = loginAttempts.get(email) ?? { failures: 0 }
  if (entry.lockedUntil !== undefined && entry.lockedUntil <= now) {
    entry.lockedUntil = undefined
  }
  entry.failures += 1
  if (entry.failures >= LOGIN_MAX_ATTEMPTS) {
    entry.failures = 0
    entry.lockedUntil = now + LOGIN_DECAY_SECONDS * 1000
  }
  loginAttempts.set(email, entry)
}

/** The server-localized throttle text (plain text, not part of the contract; synthetic). */
export function throttleMessage(seconds: number): string {
  return `Too many login attempts. Please try again in ${seconds} seconds.`
}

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

const SPEC_DIR = specDir()

/**
 * vendor/xitekit-spec of this repository. Under a DOM test environment
 * `import.meta.url` is not a `file:` URL; tests run from the repository
 * root, so the working directory stands in there.
 */
function specDir(): string {
  const url = new URL('../../vendor/xitekit-spec/', import.meta.url)
  return url.protocol === 'file:' ? fileURLToPath(url) : join(process.cwd(), 'vendor', 'xitekit-spec')
}
const FIXTURES_DIR = join(SPEC_DIR, 'fixtures')

/** Fixture directories served as pages, by route prefix. */
export const PAGE_FIXTURE_DIRS = ['auth/valid', 'dashboard/valid', 'form/valid'] as const

/** Whole Xitekit page fixtures (D16), served as they are; partial reloads are left out. */
export const XITEKIT_PAGE_DIR = 'page/valid'

/** A table page whose partial reloads leave `errors` out (D33, the absent case). */
export const TABLE_WITHOUT_ERRORS_PATH = '/mock/table-without-errors'

/** A synthetic `sortableRows` table (reorder, D34). */
export const REORDER_TABLE_PATH = '/mock/table-reorder'

/** Synthetic dashboard of the playground: one lazy widget per failure state. */
export const STATES_PATH = '/mock/dashboard-states'

/** Lazy widget URLs of the synthetic states dashboard and what they answer. */
export const STATE_WIDGETS: Readonly<Record<string, { status: number; body?: string }>> = {
  '/_xk/mock/widgets/forbidden': { status: 403, body: JSON.stringify({ message: 'Forbidden.' }) },
  '/_xk/mock/widgets/missing': { status: 404, body: JSON.stringify({ message: 'Not Found.' }) },
  '/_xk/mock/widgets/error': { status: 500, body: JSON.stringify({ message: 'Server Error.' }) },
  '/_xk/mock/widgets/expired': { status: 401, body: JSON.stringify({ message: 'Unauthenticated.' }) },
  '/_xk/mock/widgets/malformed': { status: 200, body: '<!doctype html><title>Sign in</title>' },
}

/** Where a successful auth step goes: the dashboard (login -> dashboard). */
export const AUTH_SUCCESS_PATH = '/dashboard/overview'

/** Locales with a vendored dictionary, with their own names. */
export const LOCALES: readonly { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'uk', label: 'Українська' },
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

/** Whole Xitekit pages (`page/valid/*.json` with a `schema`), by route `/page/<name>`. */
export function xitekitPageRoutes(): { path: string; fixture: string; page: { props: JsonObject } }[] {
  return readdirSync(join(FIXTURES_DIR, XITEKIT_PAGE_DIR))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({ path: `/page/${basename(file, '.json')}`, fixture: `${XITEKIT_PAGE_DIR}/${file}`, page: readFixture<{ props: JsonObject }>(`${XITEKIT_PAGE_DIR}/${file}`) }))
    .filter((route) => typeof route.page.props?.schema === 'object' && route.page.props.schema !== null)
}

/** The synthetic states dashboard (playground only, not a spec fixture). */
export function statesDashboard(): JsonObject {
  return {
    $v: 1,
    kind: 'dashboard',
    id: 'mock.states',
    title: 'Widget states',
    description: 'Lazy widgets answering 403, 404, 500, 401 and a non-JSON 200, plus one with a refused URL.',
    grid: { cols: 2 },
    widgets: [
      ...Object.keys(STATE_WIDGETS).map((url) => ({ type: 'table', id: url.split('/').pop(), title: url, span: 1, url })),
      { type: 'table', id: 'refused', title: 'Refused URL (outside /_xk/)', span: 1, url: '/admin/logout' },
    ],
  }
}

/** The schemas that carry widgets: the dashboard fixtures and the dashboard and detail Xitekit pages. */
function widgetHosts(): JsonObject[] {
  return [
    ...routes.map((route) => route.schema),
    ...pageRoutes.map((route) => route.page.props.schema as JsonObject),
  ].filter((schema) => schema.kind === 'dashboard' || schema.kind === 'detail')
}

/** Lazy widgets of the dashboard and detail fixtures by URL: table widgets get the table answer, stats a `statWidgetResponse` (D56). */
export function lazyWidgets(): Map<string, JsonObject> {
  const out = new Map<string, JsonObject>()
  for (const schema of widgetHosts()) {
    for (const widget of (schema.widgets as JsonObject[] | undefined) ?? []) {
      if (typeof widget.url === 'string' && !out.has(widget.url)) {
        out.set(widget.url, widget)
      }
    }
  }
  return out
}

export function lazyWidgetUrls(): string[] {
  return [...lazyWidgets().keys()].sort()
}

/** The answer of a lazy stat: the `statWidgetResponse` fixture of its `valueType` (`money.json` without one). */
export function statAnswer(valueType: unknown): JsonObject {
  const dir = 'dashboard/defs/statWidgetResponse/valid'
  for (const file of readdirSync(join(FIXTURES_DIR, dir)).filter((name) => name.endsWith('.json')).sort()) {
    const answer = readFixture(`${dir}/${file}`)
    if (valueType === undefined ? file === 'money.json' : answer.valueType === valueType) {
      return answer
    }
  }
  return { value: 0 }
}

/** The synthetic form with translatable and dependent fields (playground only, not a spec fixture). */
export const DEPENDENT_FORM_PATH = '/mock/form-dependent'
const DEPENDENT_ENDPOINT = '/_xk/form/mock.orders.edit'

/** Models by brand for the dependent `model_id` select. */
export const MODELS: Readonly<Record<number, readonly { value: number; label: string }[]>> = {
  1: [{ value: 11, label: 'Acme A1' }, { value: 12, label: 'Acme A2' }],
  3: [{ value: 31, label: 'Bolt B1' }],
}

export function dependentForm(): JsonObject {
  return {
    $v: 1,
    kind: 'form',
    id: 'mock.orders.edit',
    mode: 'page',
    title: 'Dependent, translatable and list fields',
    endpoint: DEPENDENT_ENDPOINT,
    page: { redirectAfterSave: DEPENDENT_FORM_PATH },
    fields: [
      { type: 'text', name: 'title', label: 'Title', translatable: ['uk', 'en'], required: true },
      {
        type: 'select',
        name: 'status',
        label: 'Status',
        options: [
          { value: 'draft', label: 'Draft' },
          { value: 'paid', label: 'Paid' },
        ],
      },
      { type: 'text', name: 'discount_note', label: 'Discount note', dependsOn: ['status'], visible: false },
      { type: 'async_select', name: 'brand_id', label: 'Brand', nullable: true, source: { options: 'brand_id' } },
      { type: 'async_select', name: 'model_id', label: 'Model', nullable: true, dependsOn: ['brand_id'], disableUntilDependenciesSet: true, source: { options: 'model_id' } },
      { type: 'tags', name: 'labels', label: 'Labels', suggestions: ['urgent', 'vip', 'wholesale'], maxItems: 5 },
      { type: 'text_list', name: 'aliases', label: 'Aliases', addLabel: 'Add alias', maxItems: 3 },
    ],
    values: { title: { uk: 'Замовлення', en: 'Order' }, status: 'draft', discount_note: null, brand_id: null, model_id: null, labels: ['vip'], aliases: [] },
  }
}

/**
 * `POST {endpoint}/resolve` of the dependent form: `status: "paid"` shows
 * `discount_note`, anything else hides and clears it; a new `brand_id`
 * clears `model_id`. `GET {endpoint}/options/model_id` lists the models of
 * `values[brand_id]`.
 */
export function handleDependent(method: string, url: string, body: unknown): MockResponse | undefined {
  const path = pathOf(url)
  if (method === 'POST' && path === `${DEPENDENT_ENDPOINT}/resolve`) {
    const record = body !== null && typeof body === 'object' ? (body as { values?: JsonObject; changed?: unknown }) : {}
    const values = record.values ?? {}
    if (record.changed === 'status') {
      const paid = values.status === 'paid'
      const field = { type: 'text', name: 'discount_note', label: 'Discount note', dependsOn: ['status'], visible: paid }
      return json(200, { fields: [field], values: paid ? {} : { discount_note: null } })
    }
    if (record.changed === 'brand_id') {
      return json(200, { fields: [], values: { model_id: null } })
    }
    return json(422, { message: 'The given data was invalid.', errors: { changed: ['Nothing depends on this field.'] } })
  }
  if (method === 'GET' && path === `${DEPENDENT_ENDPOINT}/options/model_id`) {
    const brand = Number(new Map(parseQuery(url)).get('values[brand_id]'))
    const answer = answerOptions([...(MODELS[brand] ?? [])], url)
    return json(answer.status, answer.body)
  }
  return undefined
}

const routes = [
  ...fixtureRoutes(),
  { path: DEPENDENT_FORM_PATH, fixture: '(synthetic)', schema: dependentForm() },
  { path: ALL_FIELDS_PATH, fixture: '(synthetic)', schema: allFieldsForm() },
]
const pageRoutes = xitekitPageRoutes()
pageRoutes.push({ path: DETAIL_ALL_PATH, fixture: '(synthetic)', page: { props: { ...allBlocksDetail().props, xk: sharedProps('app', 'en') } } })
pageRoutes.push({ path: FORMATS_PATH, fixture: '(synthetic)', page: { props: { ...formatsTablePage(), xk: sharedProps('app', 'en') } } })
pageRoutes.push({ path: VARIANTS_PATH, fixture: '(synthetic)', page: { props: { ...variantsTablePage(), xk: sharedProps('app', 'en') } } })
pageRoutes.push({ path: CHARTS_PATH, fixture: '(synthetic)', page: { props: { schema: chartsDashboard(), xk: sharedProps('app', 'en'), errors: {} } } })

/**
 * Table pages with synthetic rows: the `table/valid` fixtures at
 * `/table/<name>`, and the schema of `page/valid/table.json` at `/page/table`.
 */
export function tableRoutes(): MockTable[] {
  const page = readFixture<{ props: { schema: JsonObject } }>('page/valid/table.json')
  return [
    { path: '/page/table', fixture: 'page/valid/table.json', schema: page.props.schema, items: pageItems() },
    {
      path: '/table/full',
      fixture: 'table/valid/full.json',
      schema: withExportAndViews(withActiveFilter(withBulkCommands(withGlobalAction(withOpenLink(readFixture('table/valid/full.json')))))),
      items: fullItems(),
      options: { brand_id: BRANDS },
    },
    { path: '/table/minimal', fixture: 'table/valid/minimal.json', schema: readFixture('table/valid/minimal.json'), items: tagItems() },
    { path: TABLE_WITHOUT_ERRORS_PATH, fixture: 'page/valid/table.json', schema: page.props.schema, items: pageItems(), partialErrors: false },
    { path: REORDER_TABLE_PATH, fixture: 'table/valid/minimal.json', schema: reorderTable(readFixture('table/valid/minimal.json')), items: positionItems() },
  ]
}

/**
 * The full table fixture plus two synthetic bulk commands the renderer can
 * run today: `tag` (a required text field) and `archive-selected` (with a
 * confirmation). The fixture's `publish` asks a `datetime` field.
 */
function withBulkCommands(schema: JsonObject): JsonObject {
  const actions = Array.isArray(schema.actions) ? schema.actions : []
  return {
    ...schema,
    actions: [
      ...actions,
      { key: 'tag', scope: 'bulk', kind: 'action', title: 'Tag', icon: 'i-lucide-tag', fields: [{ type: 'text', name: 'label', label: 'Label', required: true }] },
      { key: 'archive-selected', scope: 'bulk', kind: 'action', title: 'Archive', color: 'error', confirm: { title: 'Archive the selected items?', message: 'Demo only: nothing changes.', danger: true } },
    ],
  }
}

/** The minimal table fixture as a `sortableRows` table with a drag handle, ordered by `position`. */
function reorderTable(schema: JsonObject): JsonObject {
  return {
    ...schema,
    id: 'mock.reorder',
    title: 'Reorder',
    endpoint: '/_xk/table/mock.reorder',
    columns: [{ type: 'drag_handle', name: 'handle' }, ...(schema.columns as JsonObject[])],
    sort: { default: 'position', allowed: ['position'] },
    pagination: { perPage: 10 },
    sortableRows: true,
  }
}

/**
 * The full table fixture plus a synthetic row link command `open` (the rows
 * carry `links.open`), so the playground shows a row link next to the
 * fixture's `archive` action. The fixture's `edit` (`kind: "modal"`)
 * opens `admin.items.edit-form` (`handleModalForm`).
 */
/** `/table/full` also offers export (D245) and saved views (D246): `mock-export-views.ts`. */
function withExportAndViews(schema: JsonObject): JsonObject {
  return { ...schema, export: { formats: ['csv', 'xlsx'], maxRows: 50, filename: 'Items' }, views: { max: 5 } }
}

/** `/table/full` also gets the spec's boolean filter fixture (`active`: every third row is inactive). */
function withActiveFilter(schema: JsonObject): JsonObject {
  return { ...schema, filters: [...((schema.filters as unknown[] | undefined) ?? []), readFixture('filter/valid/boolean.json')] }
}

/** `/table/full` also gets the spec's global action fixture (`recalculate`, D39). */
function withGlobalAction(schema: JsonObject): JsonObject {
  const buttons = (schema.buttons ?? {}) as { global?: unknown[]; row?: unknown[] }
  return { ...schema, buttons: { ...buttons, global: [...(buttons.global ?? []), readFixture('command/valid/global-action.json'), { key: 'refresh-prices', scope: 'global', kind: 'action', title: 'Refresh prices', icon: 'i-lucide-refresh-cw' }] } }
}

function withOpenLink(schema: JsonObject): JsonObject {
  const buttons = (schema.buttons ?? {}) as { global?: unknown[]; row?: unknown[] }
  const open = { key: 'open', scope: 'row', kind: 'link', title: 'Open', icon: 'i-lucide-search' }
  return { ...schema, buttons: { ...buttons, row: [open, ...(buttons.row ?? [])] } }
}

const tables = tableRoutes().map(withLiveViews)

/** D92: the `menu-items` widget of `dashboard/valid/lazy-table-reorder.json`, reorderable in memory. */
const MENU_WIDGET_URL = '/_xk/dashboard/admin.sales/widgets/menu-items'
const MENU_FIXTURE = 'dashboard/defs/tableWidgetResponse/valid/sortable-rows.json'

function menuTable(): MockTable {
  const answer = readFixture<{ table: JsonObject; data: { rows: { key: number; cells: { title: { v: string } } }[] } }>(MENU_FIXTURE)
  const titles = ['Home', 'Catalog', 'Contacts', 'Delivery', 'Payment', 'Blog']
  const items: MockItem[] = titles.map((title, index) => {
    const key = answer.data.rows[index]?.key ?? 20 + index
    const values: Record<string, string | number> = { title, position: index + 1 }
    return {
      key,
      values,
      get row() {
        return { key, cells: { title: { v: title }, position: { v: values.position } } }
      },
    }
  })
  return { path: MENU_WIDGET_URL, fixture: MENU_FIXTURE, schema: answer.table, items }
}

const menu = menuTable()

/** The table pages this host serves (their rows and in-memory state are the ones requests see). */
export function hostTables(): readonly MockTable[] {
  return tables
}

export function findTable(url: string): MockTable | undefined {
  const path = pathOf(url)
  return tables.find((table) => table.path === path)
}

/**
 * `url` without the `filter[name]...` parameters of the filters a 422 named
 * (`filter.name`, `filter.name.from`, ...): what D48 renders instead.
 */
function withoutInvalidFilters(url: string, errorKeys: readonly string[]): string {
  const names = new Set(errorKeys.filter((key) => key.startsWith('filter.')).map((key) => key.split('.')[1]))
  const [path = '', query = ''] = url.split('?')
  const kept = query.split('&').filter((part) => {
    if (part === '') {
      return false
    }
    let name: string
    try {
      name = decodeURIComponent((part.split('=')[0] ?? '').replace(/\+/g, ' '))
    } catch {
      return false
    }
    const match = /^filter\[([^\]]*)\]/.exec(name)
    return match === null || !names.has(match[1])
  })
  return kept.length > 0 ? `${path}?${kept.join('&')}` : path
}

/**
 * The rows of a table page visit (an Inertia visit or a document request).
 * D48: never a 422: each invalid filter is dropped (as if blank) and its
 * message goes into `errors`, one string per key (D23), for this response
 * only. A query that is still refused without those filters falls back to
 * the bare page.
 */
function pageAnswer(table: MockTable, url: string): { data: JsonObject; errors?: Record<string, string> } {
  const answer = answerTable(selectionView(table), url)
  if (answer.status !== 422) {
    return { data: withSelectionMeta(table, answer.data) }
  }
  const errors = Object.fromEntries(Object.entries(answer.body.errors).map(([key, messages]) => [key, messages.join(' ')]))
  let retry = answerTable(selectionView(table), withoutInvalidFilters(url, Object.keys(errors)))
  if (retry.status === 422) {
    retry = answerTable(selectionView(table), pathOf(url))
  }
  return { data: retry.status === 200 ? withSelectionMeta(table, retry.data) : { rows: [], meta: {} }, errors }
}

/**
 * Props of a table page for `url`. A filter value the table rejects shows
 * the page without that filter and its message in `props.errors` (D48).
 */
export function tablePageProps(table: MockTable, url: string, locale: string, flash: MockFlash = {}): JsonObject {
  const xk =
    table.path === '/page/table'
      ? (readFixture<{ props: { xk: JsonObject } }>('page/valid/table.json').props.xk)
      : withNotify(sharedProps('app', locale), flash.notify)
  const { data, errors } = pageAnswer(table, url)
  return { schema: table.schema, xk, errors: errors ?? flash.errors ?? {}, data }
}

/**
 * An Inertia visit of a table page. A partial reload of `data` (the
 * renderer's search, sort, filter and page visits) answers `props: {data,
 * errors}` (D33: `errors` in every response, `{}` when empty; a table with
 * `partialErrors: false` leaves it out). A rejected filter value is never a
 * 422 here (D48): the page (or the partial props) comes back without that
 * filter and with its message in `errors`.
 */
export function handleTableVisit(
  url: string,
  headers: Readonly<Record<string, string | string[] | undefined>>,
  locale: string,
  flash: MockFlash = {},
): MockResponse | undefined {
  const table = findTable(url)
  if (!table) {
    return undefined
  }
  const only = typeof headers['x-inertia-partial-data'] === 'string' ? headers['x-inertia-partial-data'].split(',') : []
  const partial = headers['x-inertia-partial-component'] === PAGE_COMPONENT && only.length > 0
  let props: JsonObject
  if (partial) {
    const answer = pageAnswer(table, url)
    const bag = answer.errors ?? flash.errors ?? {}
    const errors = table.partialErrors === false && answer.errors === undefined ? {} : { errors: bag }
    props = { ...(only.includes('data') ? { data: answer.data } : {}), ...errors }
  } else {
    props = tablePageProps(table, url, locale, flash)
  }
  return {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Inertia': 'true', Vary: 'X-Inertia' },
    body: JSON.stringify(pageObject({ component: PAGE_COMPONENT, props }, url)),
  }
}

/** A refusal the user must read, on every 7th row (to show the D40 path). */
export const ACTION_REFUSAL = 'Demo refusal: this row cannot run the action.'

/**
 * `Location` of the 303 to an Inertia action visit (D40): `return` when it
 * is a local path (plus query) of the table page itself, otherwise the bare
 * page path. Never a `Referer`.
 */
export function actionReturn(table: MockTable, value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) {
    return table.path
  }
  return pathOf(value) === table.path ? value : table.path
}

/**
 * `POST {endpoint}/buttons/{key}` (D39) for the row and global `action`
 * commands of the table pages. Demo only: nothing changes. The body picks
 * the command: with `rowKey` the row command of that key (else the global
 * one), without it the global one (a key that only a row command has is a
 * 422 on `rowKey`); any other key than `rowKey` and `return` is ignored.
 * A `rowKey` that is not a key is 422, a row that does not exist or does
 * not list the command is 404 `{message}`, every 13th row is 403
 * `{message}`, every 7th a refusal the user must read (D40).
 *
 * Answers per client (D40): an Inertia visit gets a 303 to `return` (or the
 * bare page path) with an `xk.notify` toast, or with the refusal in
 * `props.errors` under the command key; a plain-JSON client (`X-Xitekit:
 * 1`, the widgets) gets a `buttonResponse` `{notify}` (no redirect: it
 * stays on its page) or a 422 with the refusal under the command key.
 */
export function handleTableButton(
  method: string,
  url: string,
  body: unknown,
  headers: Readonly<Record<string, string | string[] | undefined>>,
): MockResponse | undefined {
  if (method !== 'POST') {
    return undefined
  }
  const path = pathOf(url)
  const inertia = headers['x-inertia'] === 'true'
  const record = body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
  for (const table of tables) {
    const buttons = (table.schema.buttons ?? {}) as { row?: JsonObject[]; global?: JsonObject[] }
    const matches = (entry: JsonObject): boolean =>
      entry.kind === 'action' && `${String(table.schema.endpoint)}/buttons/${encodeURIComponent(String(entry.key))}` === path
    const row = (buttons.row ?? []).find(matches)
    const global = (buttons.global ?? []).find(matches)
    if (!row && !global) {
      continue
    }
    const hasRow = Object.prototype.hasOwnProperty.call(record, 'rowKey')
    const command = hasRow ? (row ?? global)! : global
    if (!command) {
      return json(422, { message: 'The given data was invalid.', errors: { rowKey: ['The row key is required.'] } })
    }
    const location = actionReturn(table, record.return)
    const key = String(command.key)
    const refuse = (message: string): MockResponse =>
      inertia
        ? seeOther(location, [flashCookie(ERRORS_COOKIE, { path: table.path, errors: { [key]: [message] } })])
        : json(422, { message, errors: { [key]: [message] } })
    let name = String(command.title)
    if (command === row) {
      const rowKey = record.rowKey
      if (!(typeof rowKey === 'string' || (typeof rowKey === 'number' && Number.isSafeInteger(rowKey)))) {
        return inertia
          ? seeOther(location, [flashCookie(ERRORS_COOKIE, { path: table.path, errors: { rowKey: ['The row key is invalid.'] } })])
          : json(422, { message: 'The given data was invalid.', errors: { rowKey: ['The row key is invalid.'] } })
      }
      const item = table.items.find((entry) => entry.key === rowKey)
      const listed = (item?.row.buttons as unknown[] | undefined)?.includes(command.key) === true
      if (!item || !listed) {
        return json(404, { message: 'Not Found' })
      }
      if (item.key % 13 === 0) {
        return json(403, { message: 'This action is unauthorized.' })
      }
      if (item.key % 7 === 0) {
        return refuse(ACTION_REFUSAL)
      }
      name = `“${(item.values.name as string | undefined) ?? String(item.key)}” (${String(command.title)})`
    }
    const toast: MockToast = { id: toastId(), type: 'info', message: `Demo only: ${name} was not changed.` }
    if (inertia) {
      return seeOther(location, [flashCookie(FLASH_COOKIE, [toast])])
    }
    return json(200, { notify: [toast] })
  }
  return undefined
}

/** The mock value of a revealed detail item (D54): the same for every masked item. */
export const DETAIL_REVEALED = '+1 555 010 4567'

/**
 * The record commands and reveal of the detail pages (D54). Demo only:
 * nothing changes.
 *
 * - `POST {endpoint}/buttons/{key}` of an `action`: an Inertia visit gets a
 *   303 to `return` when its path is the detail page's (else the page
 *   path) with an `xk.notify` toast; a plain-JSON client gets
 *   `buttonResponse` `{notify}`.
 * - `POST {endpoint}/reveal` `{key, column}`: `{value}` when `key` is the
 *   record's and `column` names a masked item, else 404 `{message}`.
 */
export function handleDetail(
  method: string,
  url: string,
  body: unknown,
  headers: Readonly<Record<string, string | string[] | undefined>>,
): MockResponse | undefined {
  if (method !== 'POST') {
    return undefined
  }
  const path = pathOf(url)
  const record = body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
  // Two fixtures show the same record: the page the visit came from (`return`) goes first.
  const back = typeof record.return === 'string' ? pathOf(record.return) : undefined
  const details = pageRoutes
    .filter((route) => (route.page.props.schema as JsonObject).kind === 'detail')
    .sort((a, b) => Number(b.path === back) - Number(a.path === back))
  for (const route of details) {
    const schema = route.page.props.schema as JsonObject
    const endpoint = String(schema.endpoint)
    if (path === `${endpoint}/reveal`) {
      // Items of the sections (D54), of the fields blocks and of the header meta (D77).
      const groups = [...((schema.sections as JsonObject[] | undefined) ?? []), ...((schema.blocks as JsonObject[] | undefined) ?? []).filter((block) => block.type === 'fields')]
      const items = [...groups.flatMap((group) => (group.items as JsonObject[] | undefined) ?? []), ...((schema.meta as JsonObject[] | undefined) ?? [])]
      const item = items.find((entry) => entry.name === record.column)
      const masked = (item?.value as JsonObject | undefined)?.masked === true
      return record.key === (schema.model as JsonObject).key && masked ? json(200, { value: DETAIL_REVEALED }) : json(404, { message: 'Not Found' })
    }
    const command = ((schema.buttons as JsonObject[] | undefined) ?? []).find(
      (entry) => entry.kind === 'action' && `${endpoint}/buttons/${encodeURIComponent(String(entry.key))}` === path,
    )
    if (!command) {
      continue
    }
    const toast: MockToast = { id: toastId(), type: 'info', message: `Demo only: ${String(command.title)} did not change the record.` }
    if (headers['x-inertia'] !== 'true') {
      return json(200, { notify: [toast] })
    }
    const value = record.return
    const location = typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && back === route.path ? value : route.path
    return seeOther(location, [flashCookie(FLASH_COOKIE, [toast])])
  }
  return undefined
}

/** Selection, bulk runs, reorder and reveal (`mock-bulk.ts`), export and views (`mock-export-views.ts`) of the table pages. */
function tableExtras(method: string, url: string, body: unknown): MockResponse | undefined {
  const exported = handleExportViews(tables, method, url, pathOf(url), body)
  if (exported !== undefined) {
    return { status: exported.status, headers: exported.headers, body: exported.body }
  }
  const answer = handleTableExtras([...tables, menu], method, pathOf(url), body)
  if (answer === undefined) {
    return undefined
  }
  return answer.body === undefined ? { status: answer.status } : json(answer.status, answer.body)
}

/** `GET {endpoint}/options/{name}` of the async filters of the table pages. */
export function handleTableOptions(method: string, url: string): MockResponse | undefined {
  if (method !== 'GET') {
    return undefined
  }
  const path = pathOf(url)
  for (const table of tables) {
    for (const [name, choices] of Object.entries(table.options ?? {})) {
      if (`${String(table.schema.endpoint)}/options/${encodeURIComponent(name)}` === path) {
        const answer = answerOptions(choices, url)
        return json(answer.status, answer.body)
      }
    }
  }
  return undefined
}

/**
 * `GET {endpoint}/options/{name}` of the `async_select` fields of the form
 * pages (the brands, unless `FORM_OPTIONS` has a list for the field).
 */
export function handleFormOptions(method: string, url: string): MockResponse | undefined {
  if (method !== 'GET') {
    return undefined
  }
  const path = pathOf(url)
  for (const route of routes) {
    if (route.schema.kind !== 'form') {
      continue
    }
    for (const field of (route.schema.fields as JsonObject[] | undefined) ?? []) {
      const source = field.source as JsonObject | undefined
      if (field.type === 'async_select' && typeof source?.options === 'string' && `${String(route.schema.endpoint)}/options/${encodeURIComponent(source.options)}` === path) {
        const answer = answerOptions(FORM_OPTIONS[source.options] ?? BRANDS, url)
        return json(answer.status, answer.body)
      }
    }
  }
  return undefined
}

/**
 * Feature gates of a lazy widget URL: the `features` of the dashboard
 * fixture widget with that URL (both lazy fixtures share one URL; the one
 * with `features` decides). A URL without features answers none.
 */
export function widgetGates(url: string): TableFeatureGates {
  const path = pathOf(url)
  const gates: TableFeatureGates = { search: false, sort: false, filters: false, pagination: false }
  for (const route of routes) {
    for (const widget of (route.schema.widgets as JsonObject[] | undefined) ?? []) {
      if (widget.url !== path || typeof widget.features !== 'object' || widget.features === null) {
        continue
      }
      const features = widget.features as Record<string, unknown>
      for (const key of Object.keys(gates) as (keyof TableFeatureGates)[]) {
        gates[key] ||= features[key] === true
      }
    }
  }
  return gates
}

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

function menuLink(id: string, title: string): JsonObject {
  return { type: 'item', id, title, href: `/admin/${id.replaceAll('.', '/')}` }
}

/**
 * XIT-390: groups inside groups (three levels) and a group whose icon no
 * collection has, so the menu shows its hierarchy and the icon fallback.
 */
function nestedMenu(): JsonObject[] {
  return [
    { type: 'divider', id: 'nested.divider' },
    {
      type: 'group',
      id: 'api',
      title: 'API',
      icon: 'i-lucide-key-round',
      children: [
        menuLink('api.clients', 'Clients'),
        menuLink('api.organizations', 'Organizations'),
        {
          type: 'group',
          id: 'api.vendors',
          title: 'Vendors',
          children: [
            menuLink('api.vendors.models', 'Model types'),
            menuLink('api.vendors.catalogs', 'Catalogs'),
            {
              type: 'group',
              id: 'api.vendors.decoders',
              title: 'Decoders',
              children: [menuLink('api.vendors.decoders.vin', 'VIN decodes'), menuLink('api.vendors.decoders.plates', 'Plates')],
            },
          ],
        },
        {
          type: 'group',
          id: 'api.integrations',
          title: 'Integrations',
          icon: 'i-lucide-puzzle',
          children: [menuLink('api.integrations.credentials', 'Credentials'), menuLink('api.integrations.proxies', 'Proxies')],
        },
      ],
    },
    {
      type: 'group',
      id: 'control',
      title: 'Control',
      icon: 'i-mdi-unknown-icon',
      children: [menuLink('control.admins', 'Admins'), menuLink('control.roles', 'Roles'), menuLink('control.permissions', 'Permissions')],
    },
  ]
}

/**
 * `props.xk` for a page. App pages start from shared-props/valid/full.json
 * (menu, layout with topbar, page chrome, notify, user); guest pages from
 * shared-props/valid/guest.json with layout/valid/guest.json; auth pages
 * (D18) from shared-props/valid/auth-page.json with layout/valid/auth.json.
 * The dictionary, locale and locale list are replaced with the vendored ones.
 */
export function sharedProps(kind: 'app' | 'guest' | 'auth', locale: string): JsonObject {
  const base =
    kind === 'app'
      ? readFixture('shared-props/valid/full.json')
      : kind === 'auth'
        ? { ...readFixture('shared-props/valid/auth-page.json'), layout: readFixture('layout/valid/auth.json') }
        : { ...readFixture('shared-props/valid/guest.json'), layout: readFixture('layout/valid/guest.json') }
  const resolved = resolveLocale(locale)
  return {
    ...base,
    ...(kind === 'app'
      ? {
          menu: [...(base.menu as JsonObject[]), ...nestedMenu()],
          palette: { search: true },
          // D86, D88, D89: server user menu, Kyiv time with a 24-hour clock, the app version.
          userMenu: [
            { type: 'item', id: 'profile', title: 'Profile', href: '/auth/profile', icon: 'i-lucide-user' },
            { type: 'item', id: 'api-keys', title: 'API keys', href: '/auth/api-keys', icon: 'i-lucide-key-round', badge: { text: '2' } },
            { type: 'divider', id: 'd1' },
            { type: 'item', id: 'help', title: 'Help', href: '/docs', icon: 'i-lucide-info' },
          ],
          datetime: { timeZone: 'Europe/Kyiv', hourCycle: 'h23' },
          layout: { ...(base.layout as JsonObject), brand: { ...((base.layout as JsonObject).brand as JsonObject), version: '0.7.0+4c1f18b' } },
        }
      : {}),
    i18n: dictionary(resolved),
    locale: resolved,
    locales: LOCALES,
  }
}

/** D85: the record pages of the playground share one tab bar. */
const RECORD_TABS = [
  { id: 'details', title: 'Details', href: DETAIL_ALL_PATH, icon: 'i-lucide-file' },
  { id: 'edit', title: 'Edit', href: ALL_FIELDS_PATH, icon: 'i-lucide-pencil' },
  { id: 'charts', title: 'Charts', href: CHARTS_PATH, icon: 'i-lucide-chart-line', badge: { text: '3', color: 'primary' } },
  { id: 'formats', title: 'Price history', href: FORMATS_PATH, icon: 'i-lucide-table' },
  { id: 'variants', title: 'Car models', href: VARIANTS_PATH, icon: 'i-lucide-car' },
]

export function lookupPage(url: string, locale: string = DEFAULT_LOCALE, flash: MockFlash = {}): MockPage | undefined {
  const page = lookupPageBase(url, locale, flash)
  const xk = page?.props.xk as JsonObject | undefined
  if (page && xk && RECORD_TABS.some((tab) => tab.href === pathOf(url))) {
    page.props = { ...page.props, xk: { ...xk, page: { ...((xk.page as JsonObject | undefined) ?? { breadcrumbs: [], back: null }), tabs: RECORD_TABS } } }
  }
  return page
}

/** `/admin` is the menu fixture's dashboard link; it shows the index page. */
const INDEX_PATHS = new Set(['/', '/admin'])

function lookupPageBase(url: string, locale: string = DEFAULT_LOCALE, flash: MockFlash = {}): MockPage | undefined {
  const path = pathOf(url)
  if (INDEX_PATHS.has(path)) {
    return {
      component: INDEX_COMPONENT,
      props: {
        routes: [
          ...routes.map((route) => ({
            path: route.path,
            fixture: route.fixture,
            kind: route.schema.kind,
            preset: route.schema.preset ?? null,
            title: route.schema.title ?? null,
          })),
          ...pageRoutes.map((route) => {
            const schema = route.page.props.schema as JsonObject
            return { path: route.path, fixture: route.fixture, kind: schema.kind, preset: schema.preset ?? null, title: schema.title ?? null }
          }),
          ...tables
            .filter((table) => !pageRoutes.some((route) => route.path === table.path))
            .map((table) => ({ path: table.path, fixture: table.fixture, kind: 'table', preset: null, title: (table.schema.title as string | undefined) ?? null })),
          { path: STATES_PATH, fixture: '(synthetic)', kind: 'dashboard', preset: null, title: 'Widget states' },
        ],
        xk: withNotify(sharedProps('app', locale), flash.notify),
      },
    }
  }
  const table = findTable(url)
  if (table) {
    return { component: PAGE_COMPONENT, props: tablePageProps(table, url, locale, flash) }
  }
  if (path === STATES_PATH) {
    return { component: PAGE_COMPONENT, props: { schema: statesDashboard(), xk: withNotify(sharedProps('app', locale), flash.notify), errors: {} } }
  }
  const pageRoute = pageRoutes.find((entry) => entry.path === path)
  if (pageRoute) {
    const props = pageRoute.page.props
    if (flash.errors === undefined && flash.notify === undefined) {
      return { component: PAGE_COMPONENT, props }
    }
    return { component: PAGE_COMPONENT, props: { ...props, xk: withNotify(props.xk as JsonObject, flash.notify), errors: flash.errors ?? props.errors } }
  }
  const route = routes.find((entry) => entry.path === path)
  if (!route) {
    return undefined
  }
  return {
    component: PAGE_COMPONENT,
    props: {
      schema: route.schema,
      xk: withNotify(sharedProps(isAuthSchema(route.schema) ? 'auth' : 'app', locale), flash.notify),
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

export function buildErrorPageObject(url: string, status: number, locale: string = DEFAULT_LOCALE, extra: JsonObject = {}): InertiaPageObject {
  return pageObject({ component: ERROR_COMPONENT, props: { status, ...extra, xk: sharedProps('guest', locale) } }, url)
}

/** `/mock/error/{status}`: every designed error page, with demo `retryAfter`, `message` and `reference` (synthetic). */
const ERROR_DEMO_PATH = /^\/mock\/error\/(0|[45]\d\d)$/
// Status 0 is the renderer's own offline page, never a server answer (D127): the demo only shows how it looks.
const ERROR_DEMO_EXTRA: Record<number, JsonObject> = {
  404: { message: 'The order may have been archived.' },
  429: { message: 'Too many requests.', retryAfter: 42 },
  500: { message: 'Something went wrong.', reference: 'req-01JF3A7Q9X' },
  503: { message: 'Down for maintenance.', retryAfter: 300 },
}

export function errorDemo(url: string, locale: string): { page: InertiaPageObject; status: number } | undefined {
  const match = ERROR_DEMO_PATH.exec(url.split('?')[0]!)
  if (!match) {
    return undefined
  }
  const status = Number(match[1])
  const extra = ERROR_DEMO_EXTRA[status] ?? (status === 0 ? {} : { message: 'Request failed.' })
  return { page: buildErrorPageObject(url, status, locale, extra), status: status === 0 ? 200 : status }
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
    // D23: one string per key; several messages are joined with a space.
    flash.errors = Object.fromEntries(
      Object.entries(errors.errors as Record<string, unknown>).map(([key, value]) => [
        key,
        (Array.isArray(value) ? value : [value]).filter((message) => typeof message === 'string').join(' '),
      ]),
    )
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

/**
 * D76 settings endpoints of the `profile.twofactor` fixtures: an empty
 * password or `wrong-password` fails re-authentication, the code `000000`
 * fails the confirm, anything else succeeds with the spec's answer fixtures.
 */
export function handleTwoFactor(method: string, url: string, body: unknown): MockResponse | undefined {
  const path = pathOf(url)
  if (method !== 'POST' || !path.startsWith('/_xk/profile/two-factor/')) {
    return undefined
  }
  const values = (body !== null && typeof body === 'object' ? (body as { values?: JsonObject }).values : undefined) ?? {}
  const action = path.slice('/_xk/profile/two-factor/'.length)
  const noStore = { 'Cache-Control': 'no-store' }
  if (action === 'confirm') {
    return values.code === '000000' || typeof values.code !== 'string' || values.code.trim() === ''
      ? json(422, { message: 'The given data was invalid.', errors: { code: ['The code is not valid.'] } }, noStore)
      : json(200, readFixture('auth/defs/twoFactorResponse/valid/recovery-codes.json'), noStore)
  }
  if (!['enable', 'recovery-codes', 'disable'].includes(action)) {
    return json(404, { message: 'Not found.' })
  }
  if (values.current_password === undefined || values.current_password === '' || values.current_password === MOCK_WRONG_PASSWORD) {
    return json(422, { message: 'The given data was invalid.', errors: { current_password: ['The password is incorrect.'] } }, noStore)
  }
  if (action === 'enable') {
    return json(200, readFixture('auth/defs/twoFactorResponse/valid/setup.json'), noStore)
  }
  return json(200, action === 'disable' ? { status: 'disabled' } : readFixture('auth/defs/twoFactorResponse/valid/recovery-codes.json'), noStore)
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

/** Where a successful save goes: the dashboard after an auth step, else `page.redirectAfterSave` or the form page. */
function successTarget(route: MockRoute): string {
  if (isAuthSchema(route.schema)) {
    return AUTH_SUCCESS_PATH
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
 *   a short-lived cookie and arrive as `props.errors` of that page's GET,
 *   one string per key (D23);
 * - success: 303 to the next page (the dashboard after an auth step, else
 *   `page.redirectAfterSave` or the form page) with an `xk.notify` toast.
 *
 * Tolerated fallback (`protocol: 'json'`), spec shapes only:
 * - 422 `validation-error`;
 * - auth presets: 200 with the auth `response` fixture (redirect);
 * - other forms: 200 with a `saveResponse` fixture.
 */
/** The page a shared save URL redirects back to. */
const SAVE_OWNERS: Record<string, string> = {
  '/_xk/form/admin.items.edit-form/12': '/form/with-model',
}

export function handleSave(
  method: string,
  url: string,
  body: unknown,
  locale: string,
  protocol: SaveProtocol = 'inertia',
  now: number = Date.now(),
): MockResponse | undefined {
  const path = pathOf(url)
  const matches = routes.filter((entry) => {
    const endpoint = entry.schema.endpoint
    if (typeof endpoint !== 'string') {
      return false
    }
    const model = entry.schema.model as { key?: unknown } | undefined
    const target = model?.key !== undefined ? `${endpoint}/${encodeURIComponent(String(model.key))}` : endpoint
    return target === path
  })
  // Several fixtures save to the same URL (`model-version*` reuse the record
  // of `with-model`); the save answers for the page that owns it.
  const owner = SAVE_OWNERS[path]
  const values = ((body as { values?: unknown } | null)?.values ?? {}) as JsonObject
  // Auth fixtures share endpoints (email and phone login, the two code pages):
  // the first form that has every submitted input answers.
  const route = matches.find((entry) => entry.path === owner) ?? submittedBy(matches, values) ?? matches[0]
  if (!route || (method !== 'POST' && method !== 'PUT')) {
    return undefined
  }
  const messages = dictionary(resolveLocale(locale))
  const phoneStep = phoneFlow(route, values, messages, protocol)
  if (phoneStep !== undefined) {
    return phoneStep
  }
  // D26: the login is rate limited per email. A throttled submit is refused
  // before the credentials are checked.
  const throttled = route.schema.preset === 'auth.login'
  const loginKey = typeof values.email === 'string' ? values.email.trim().toLowerCase() : ''
  const retryAfter = throttled ? loginRetryAfter(loginKey, now) : undefined
  if (retryAfter !== undefined) {
    const message = throttleMessage(retryAfter)
    if (protocol === 'inertia') {
      // The message under `email` (D27), no Retry-After on the redirect.
      return seeOther(route.path, [flashCookie(ERRORS_COOKIE, { path: route.path, errors: { email: [message] } })])
    }
    // A 429 is not a redirect: no Location (case-protocol/invalid/too-many-requests-with-location).
    return json(429, { message }, { 'Retry-After': String(retryAfter) })
  }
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
  if (throttled) {
    if (Object.keys(errors).length === 0 && values.password === MOCK_WRONG_PASSWORD) {
      // A failed login is reported under `email` (page/valid/auth-login-errors.json).
      errors.email = [messages['auth.failed']!]
      recordLoginFailure(loginKey, now)
    } else if (Object.keys(errors).length === 0) {
      loginAttempts.delete(loginKey)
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
    return json(200, { ...readFixture<JsonObject>('auth/defs/response/valid/redirect.json'), redirect: AUTH_SUCCESS_PATH })
  }
  return json(200, readFixture('form/defs/saveResponse/valid/updated.json'))
}

function submittedBy(matches: readonly MockRoute[], values: JsonObject): MockRoute | undefined {
  const inputs = (route: MockRoute) => {
    const names = new Set<string>()
    for (const field of route.schema.fields as MockField[]) {
      names.add(field.name)
      if (field.confirmation) {
        names.add(`${field.name}_confirmation`)
      }
    }
    return names
  }
  return matches.find((route) => Object.keys(values).every((name) => inputs(route).has(name)))
}

/** The mock's wrong one-time code (D109): every other code of the right shape passes. */
export const MOCK_WRONG_CODE = '000000'

/**
 * D109 phone flows over the fixtures, after the ordinary checks pass:
 * - a number form (sign-in by code, phone sign-up, reset request) always
 *   answers `auth.otp.sent` and goes to its code page;
 * - a code page refuses `MOCK_WRONG_CODE` with `auth.otp.invalid` under `code`;
 *   a reset by code ends at the phone login page, never signed in;
 * - a password login by phone fails under `phone`.
 * No code is ever sent or shown; the mock keeps no pending request.
 */
function phoneFlow(route: MockRoute, values: JsonObject, messages: Record<string, string>, protocol: SaveProtocol): MockResponse | undefined {
  const fields = route.schema.fields as MockField[]
  const names = new Set(fields.map((field) => field.name))
  const preset = route.schema.preset
  const phone =
    (preset === 'auth.login' || preset === 'auth.register' || preset === 'auth.forgot') &&
    fields.some((field) => field.name === 'phone' && (field as { type?: unknown }).type === 'phone') &&
    !names.has('email')
  const codePage = preset === 'auth.otp' || (preset === 'auth.reset' && fields.some((field) => (field as { autocomplete?: unknown }).autocomplete === 'one-time-code'))
  if (!phone && !codePage) {
    return undefined
  }
  const errors: Record<string, string[]> = {}
  for (const field of fields) {
    if (field.required && isEmpty(values[field.name])) {
      errors[field.name] = [messages['form.validation.required']!.replace('{attribute}', attributeName(field, messages))]
    }
    if (field.confirmation && values[field.name] !== values[`${field.name}_confirmation`]) {
      errors[field.name] = [messages['form.validation.confirmed']!.replace('{attribute}', attributeName(field, messages))]
    }
  }
  let next: string
  let message: string | undefined
  if (Object.keys(errors).length === 0 && codePage) {
    if (values.code === MOCK_WRONG_CODE) {
      errors.code = [messages['auth.otp.invalid']!]
    }
    next = preset === 'auth.reset' ? '/auth/login-phone' : AUTH_SUCCESS_PATH
    message = preset === 'auth.reset' ? messages['ui.state.saved'] : undefined
  } else if (Object.keys(errors).length === 0 && preset === 'auth.login' && names.has('password')) {
    if (values.password === MOCK_WRONG_PASSWORD) {
      errors.phone = [messages['auth.failed']!]
    }
    next = AUTH_SUCCESS_PATH
  } else {
    next = preset === 'auth.forgot' ? '/auth/reset-phone-code' : preset === 'auth.register' ? '/auth/otp-sign-up-password' : '/auth/otp'
    message = messages['auth.otp.sent']
  }
  if (protocol === 'json') {
    return Object.keys(errors).length > 0 ? json(422, { errors }) : json(200, { redirect: next, ...(message ? { message } : {}) })
  }
  if (Object.keys(errors).length > 0) {
    return seeOther(route.path, [flashCookie(ERRORS_COOKIE, { path: route.path, errors })])
  }
  return seeOther(next, message ? [flashCookie(FLASH_COOKIE, [{ id: toastId(), type: 'success', message } satisfies MockToast])] : [])
}

/**
 * D30: an Inertia `GET` visit (`X-Inertia: true`) whose `X-Inertia-Version`
 * is missing or is not the current asset version (`MOCK_VERSION`) answers
 * 409 with `X-Inertia-Location` (the requested URL) and no page; the client
 * then does a full page load of that URL. Only `GET` visits are checked; a
 * plain request (no `X-Inertia`) is never answered 409 here.
 */
export function assetVersionConflict(
  method: string,
  url: string,
  headers: Readonly<Record<string, string | string[] | undefined>>,
): MockResponse | undefined {
  if (method !== 'GET' || headers['x-inertia'] !== 'true' || headers['x-inertia-version'] === MOCK_VERSION) {
    return undefined
  }
  // The client loads this URL in full: only an app path of this host, never
  // `//host` or `/\host` from a crafted request line.
  const location = /^\/(?![/\\])/.test(url) ? url : '/'
  return { status: 409, headers: { 'X-Inertia-Location': location } }
}

/**
 * D24: a plain request under `/_xk/` (no `X-Inertia: true`) must carry
 * `X-Xitekit: 1`; otherwise 400, before routing. Header names are
 * case-insensitive (node lower-cases them).
 */
export function missingXitekitHeader(headers: Readonly<Record<string, string | string[] | undefined>>): boolean {
  return headers['x-inertia'] !== 'true' && headers['x-xitekit'] !== '1'
}

/**
 * `GET {url}` of a lazy widget of the dashboard and detail fixtures: the
 * `tableWidgetResponse` fixture for a table, a `statWidgetResponse` fixture
 * for a stat (D56); the fixed answers of the states dashboard; 404
 * `{message}` for any other dashboard widget URL.
 */
export function handleWidget(method: string, url: string): MockResponse | undefined {
  const path = pathOf(url)
  if (method !== 'GET') {
    return undefined
  }
  const state = STATE_WIDGETS[path]
  if (state) {
    const contentType = state.body?.startsWith('<') ? 'text/html; charset=utf-8' : 'application/json'
    return { status: state.status, headers: { 'Content-Type': contentType }, body: state.body }
  }
  const lazy = lazyWidgets().get(path)
  if (lazy?.type === 'stat') {
    return json(200, statAnswer(lazy.valueType))
  }
  if (lazy?.type === 'chart') {
    return json(200, liveChartAnswer())
  }
  if (lazy?.type === 'list') {
    return json(200, readFixture('dashboard/defs/listWidgetResponse/valid/items.json'))
  }
  if (lazy?.type === 'progress') {
    return json(200, readFixture('dashboard/defs/progressWidgetResponse/valid/answer.json'))
  }
  if (path === HISTORY_URL) {
    return json(200, historyPage(new URLSearchParams(url.split('?')[1] ?? '').get('cursor')))
  }
  if (path === MENU_WIDGET_URL) {
    const answer = answerTable(menu, url, widgetGates(url))
    return answer.status === 422 ? json(422, answer.body) : json(200, { table: menu.schema, data: answer.data })
  }
  if (lazy) {
    const fixture = readFixture<{ table: JsonObject }>('dashboard/defs/tableWidgetResponse/valid/recent-orders.json')
    const table: MockTable = { path, fixture: 'dashboard/defs/tableWidgetResponse/valid/recent-orders.json', schema: interactiveWidgetTable(fixture.table), items: orderItems() }
    const answer = answerTable(table, url, widgetGates(url))
    return answer.status === 422 ? json(422, answer.body) : json(200, { table: table.schema, data: answer.data })
  }
  if (path.startsWith('/_xk/dashboard/')) {
    return json(404, { message: 'Not Found' })
  }
  return undefined
}

/** Synthetic notifications of the inbox (playground only). Read marks live in memory until `resetNotifications`. */
const NOTIFICATIONS: readonly JsonObject[] = [
  { id: 'n-export', title: 'Export ready', message: 'Your export finished.', url: '/table/full', createdAt: '2026-12-04T11:58:00Z' },
  { id: 'n-import', title: 'Import failed', message: 'Row 12 has no name.', url: null, createdAt: '2026-12-04T10:15:00Z' },
  { id: 'n-welcome', title: 'Welcome', createdAt: '2026-12-01T09:00:00Z' },
]
const readNotifications = new Set<string>(['n-welcome'])

export function resetNotifications(): void {
  readNotifications.clear()
  readNotifications.add('n-welcome')
}

/**
 * The notifications inbox (§8.9): `GET /_xk/notifications?page=N` (two per
 * page), `POST /_xk/notifications/{id}/read` and `POST
 * /_xk/notifications/read-all` (204; an unknown id is 404).
 */
export function handleNotifications(method: string, url: string): MockResponse | undefined {
  const path = pathOf(url)
  if (method === 'GET' && path === '/_xk/notifications') {
    const page = Math.max(1, Number(new Map(parseQuery(url)).get('page')) || 1)
    const items = NOTIFICATIONS.slice((page - 1) * 2, page * 2).map((item) => ({ ...item, read: readNotifications.has(String(item.id)) }))
    const unreadCount = NOTIFICATIONS.filter((item) => !readNotifications.has(String(item.id))).length
    return json(200, { items, unreadCount, hasMore: page * 2 < NOTIFICATIONS.length })
  }
  if (method !== 'POST') {
    return undefined
  }
  if (path === '/_xk/notifications/read-all') {
    for (const item of NOTIFICATIONS) {
      readNotifications.add(String(item.id))
    }
    return { status: 204 }
  }
  const match = /^\/_xk\/notifications\/([^/]+)\/read$/.exec(path)
  if (match) {
    const id = decodeURIComponent(match[1]!)
    if (!NOTIFICATIONS.some((item) => item.id === id)) {
      return json(404, { message: 'Not Found' })
    }
    readNotifications.add(id)
    return { status: 204 }
  }
  return undefined
}

const MODAL_FORM_PATH = '/_xk/form/admin.items.edit-form'
const MODAL_SAVE_ENDPOINT = '/_xk/form/admin.items'

/**
 * The `edit` modal command of `/table/full` (D59): `GET
 * /_xk/form/admin.items.edit-form?key=N` answers a bare form for item N
 * (404 for an unknown key), `PUT /_xk/form/admin.items/N` saves its name
 * (422 when empty) and answers a `saveResponse`.
 */
const PALETTE_PRODUCTS = Array.from({ length: 64 }, (_, index) => {
  const number = 200 + index
  return { id: `products.${number}`, title: `Brake pad set BP-${number}`, subtitle: index % 2 === 0 ? 'Bolt · front axle' : 'Ferodo · rear axle', action: { url: ALL_FIELDS_PATH } }
})
const PALETTE_ORDERS = [
  { id: 'orders.1041', title: 'Order A-1041', subtitle: 'Brake pads ×4', action: { url: '/table/full' } },
  { id: 'orders.1042', title: 'Order A-1042', subtitle: 'Brake pads ×2', action: { url: '/table/full' } },
]

/**
 * Palette server search (D79): `GET /_xk/palette?q=` matches products and
 * orders by title; products come 50 at a time with a cursor.
 */
export function handlePalette(method: string, url: string): MockResponse | undefined {
  if (method !== 'GET' || pathOf(url) !== '/_xk/palette') {
    return undefined
  }
  const query = new Map(parseQuery(url))
  const term = (query.get('q') ?? '').toLowerCase()
  const products = PALETTE_PRODUCTS.filter((item) => item.title.toLowerCase().includes(term) || item.subtitle.toLowerCase().includes(term))
  const start = query.get('module') === 'products' ? Number(query.get('cursor')?.slice(1)) || 0 : 0
  const page = products.slice(start, start + 50)
  const productsModule = { id: 'products', title: 'Products', icon: 'i-lucide-package', items: page, cursor: start + 50 < products.length ? `p${start + 50}` : null }
  if (query.has('module')) {
    return json(200, { modules: query.get('module') === 'products' ? [productsModule] : [] })
  }
  const orders = PALETTE_ORDERS.filter((item) => item.title.toLowerCase().includes(term) || item.subtitle.toLowerCase().includes(term))
  return json(200, { modules: [productsModule, { id: 'orders', title: 'Orders', icon: 'i-lucide-shopping-cart', items: orders }] })
}

/** D81: `POST /_xk/form/mock.products.edit/generate/sku`. */
export function handleGenerate(method: string, url: string): MockResponse | undefined {
  return method === 'POST' && pathOf(url) === '/_xk/form/mock.products.edit/generate/sku' ? json(200, generatedSku()) : undefined
}

export function handleModalForm(method: string, url: string, body: unknown): MockResponse | undefined {
  const path = pathOf(url)
  const table = tables.find((entry) => entry.path === '/table/full')
  if (!table) {
    return undefined
  }
  const find = (key: string | undefined) => table.items.find((item) => String(item.key) === key)
  if (method === 'GET' && path === MODAL_FORM_PATH) {
    const item = find(new Map(parseQuery(url)).get('key'))
    if (!item) {
      return json(404, { message: 'Not Found' })
    }
    return json(200, {
      $v: 1,
      kind: 'form',
      id: 'admin.items.edit-form',
      mode: 'modal',
      title: 'Edit item',
      endpoint: MODAL_SAVE_ENDPOINT,
      model: { key: item.key, label: String(item.values.name), updatedAt: '2026-12-01T10:00:00Z' },
      fields: [{ type: 'text', name: 'name', label: 'Name', required: true }],
      values: { name: item.values.name },
    })
  }
  const match = method === 'PUT' ? new RegExp(`^${MODAL_SAVE_ENDPOINT.replace(/\./g, '\\.')}/([^/]+)$`).exec(path) : null
  if (!match) {
    return undefined
  }
  const item = find(decodeURIComponent(match[1]!))
  if (!item) {
    return json(404, { message: 'Not Found' })
  }
  const values = (body as { values?: { name?: unknown } } | null)?.values
  const name = typeof values?.name === 'string' ? values.name.trim() : ''
  if (name === '') {
    return json(422, { message: 'The given data was invalid.', errors: { name: ['The name field is required.'] } })
  }
  item.values.name = name
  ;(item.row.cells as JsonObject).name = { v: name }
  return json(200, { status: 'updated', message: 'Item saved', model: { key: item.key, label: name, updatedAt: '2026-12-01T10:00:01Z' } })
}

const CHILD_FORMS: Record<string, { form: string; handles: string[] }> = {
  '/_xk/form/mock.brands': { form: 'mock.brands.create-form', handles: [CHILD_PARENT_HANDLES.brand, 'mock.parent.nested-brand-0003'] },
  '/_xk/form/mock.models': { form: 'mock.models.create-form', handles: [CHILD_PARENT_HANDLES.model] },
}
let childKey = 900

/**
 * Child forms of `/mock/form-all` (D73): the load `GET
 * /_xk/form/{form}?fill[...]`, options and the save `POST {endpoint}` answer
 * only with the ref's own `X-Xitekit-Parent` handle (404 or a 422 without
 * it). A brand save answers a one-time API key (D74).
 */
export function handleChildForm(method: string, url: string, body: unknown, headers: IncomingMessage['headers']): MockResponse | undefined {
  const path = pathOf(url)
  const entry = Object.entries(CHILD_FORMS).find(([endpoint, child]) => path === `/_xk/form/${child.form}` || path === endpoint || path.startsWith(`${endpoint}/options/`))
  if (!entry) {
    return undefined
  }
  const [endpoint, child] = entry
  const handle = headers['x-xitekit-parent']
  const known = typeof handle === 'string' && child.handles.includes(handle)
  const noStore = { 'Cache-Control': 'no-store' }
  if (method === 'GET' && path === `/_xk/form/${child.form}`) {
    if (!known) {
      return json(404, { message: 'Not Found' }, noStore)
    }
    const fill = Object.fromEntries(parseQuery(url).flatMap(([key, value]) => (/^fill\[([a-z_]+)\]$/.exec(key) ? [[/^fill\[([a-z_]+)\]$/.exec(key)![1]!, value]] : [])))
    return json(200, childForm(child.form, fill, BRANDS), noStore)
  }
  if (method === 'GET' && path.startsWith(`${endpoint}/options/`)) {
    return known ? json(200, answerOptions(BRANDS, url), noStore) : json(404, { message: 'Not Found' }, noStore)
  }
  if (method === 'POST' && path === endpoint) {
    if (!known) {
      return json(422, { message: 'The given data was invalid.', errors: { name: ['This form can no longer be saved.'] } }, noStore)
    }
    const values = (body as { values?: { name?: unknown } } | null)?.values
    const name = typeof values?.name === 'string' ? values.name.trim() : ''
    if (name === '') {
      return json(422, { message: 'The given data was invalid.', errors: { name: ['The name field is required.'] } }, noStore)
    }
    childKey += 1
    if (child.form === 'mock.brands.create-form') {
      BRANDS.push({ value: childKey, label: name })
      return json(201, { status: 'created', message: 'Brand created', model: { key: childKey, label: name }, secret: { label: 'Brand API key', value: `bk_live_${childKey}x7Qm2VfZ9pLc4RtY8wN3` } }, noStore)
    }
    return json(201, { status: 'created', message: 'Model created', model: { key: childKey, label: name } }, noStore)
  }
  return undefined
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
      if (missingXitekitHeader(req.headers)) {
        req.resume()
        send(res, json(400, { message: 'Missing X-Xitekit header.' }))
        return
      }
      void readBody(req)
        .then((body) => {
          // A client without `X-Inertia: true` is a JSON client (D20, D22, D26).
          const protocol =
            req.headers['x-inertia'] === 'true'
              ? saveProtocol(url, { referer: req.headers.referer, 'x-xk-protocol': req.headers['x-xk-protocol'] })
              : 'json'
          const path = pathOf(url)
          const response =
            path === '/_xk/locale' && method === 'POST'
              ? handleLocale(body)
              : path === '/_xk/auth/logout'
                ? handleLogout(method)
                : (handleWidget(method, url) ??
                  handleTableOptions(method, url) ??
                  handleNotifications(method, url) ??
                  handlePalette(method, url) ??
                  handleGenerate(method, url) ??
                  handleModalForm(method, url, body) ??
                  handleChildForm(method, url, body, req.headers) ??
                  handleDependent(method, url, body) ??
                  handleTwoFactor(method, url, body) ??
                  handleFormOptions(method, url) ??
                  handleTableButton(method, url, body, req.headers) ??
                  handleDetail(method, url, body, req.headers) ??
                  tableExtras(method, url, body) ??
                  handleSave(method, url, body, locale, protocol))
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
    const conflict = assetVersionConflict(method, url, req.headers)
    if (conflict) {
      send(res, conflict)
      return
    }

    // What a save or a row command left for this GET (read once).
    const { flash, clear } = readFlash(url, req.headers.cookie)

    if (inertia) {
      const visit = handleTableVisit(url, req.headers, locale, flash)
      if (visit) {
        send(res, clear.length > 0 ? { ...visit, headers: { ...visit.headers, 'Set-Cookie': clear } } : visit)
        return
      }
    }

    const demo = errorDemo(url, locale)
    const page = demo?.page ?? buildPageObject(url, locale, flash)
    const status = demo?.status ?? (page ? 200 : 404)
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
