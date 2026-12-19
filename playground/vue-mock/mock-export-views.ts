import { answerTable, parseQuery, type JsonObject, type MockTable } from './mock-tables'

/**
 * Table export (D245) and saved views (D246) of `/table/full` (any table
 * whose schema carries `export` / `views`):
 *
 * - `GET {endpoint}/export?format=csv|xlsx&<table query>` answers every row
 *   the data call would list (`page`/`perPage` ignored) as a CSV with BOM,
 *   CRLF and the `'` formula guard; `xlsx` is a placeholder body with the
 *   XLSX media type (demo only). More rows than `maxRows` is the `422`
 *   under `export`; every 5th export answers `429` with `Retry-After`.
 * - `GET`/`POST {endpoint}/views`, `GET`/`PUT`/`DELETE {endpoint}/views/{id}`:
 *   one in-memory store for the playground user, the `422`s of D246 item 4,
 *   the bare `404` for an unknown id, `page` and unknown keys dropped into
 *   `meta.ignored`. The table schema's `views.defaultState` follows the
 *   default view.
 *
 * Every answer carries `Cache-Control: no-store`.
 */

type Answer = { status: number; body?: string; headers?: Record<string, string> }
type View = { id: string; name: string; default: boolean; state: [string, string][] }

const NO_STORE = { 'Cache-Control': 'no-store' }
const views = new Map<string, View[]>()
let exportCount = 0
let viewCounter = 0

function json(status: number, body?: unknown): Answer {
  return body === undefined ? { status, headers: NO_STORE } : { status, headers: { 'Content-Type': 'application/json', ...NO_STORE }, body: JSON.stringify(body) }
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function listOf(table: MockTable): View[] {
  const id = String(table.schema.id)
  let list = views.get(id)
  if (!list) {
    list = []
    views.set(id, list)
  }
  return list
}

/** Gives the schema a live `views.defaultState` (a getter, so every page visit serializes the current default). */
export function withLiveViews(table: MockTable): MockTable {
  const declared = table.schema.views
  if (!isRecord(declared)) {
    return table
  }
  Object.defineProperty(table.schema, 'views', {
    enumerable: true,
    configurable: true,
    get: () => {
      const view = listOf(table).find((entry) => entry.default)
      return view && view.state.length > 0 ? { ...declared, defaultState: view.state } : { ...declared }
    },
  })
  return table
}

// ---- export ---------------------------------------------------------------

const EXCLUDED = new Set(['checkbox', 'actions', 'drag_handle', 'component', 'media'])

function guard(text: string, numeric: boolean): string {
  if (numeric && /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(text)) {
    return text
  }
  return /^[\t\r\n]/.test(text) || /^\s*[=+\-@＝＋－＠]/.test(text) ? `'${text}` : text
}

function field(text: string, delimiter: string): string {
  return text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function cellText(cell: unknown): string {
  if (!isRecord(cell)) {
    return ''
  }
  if (typeof cell.formatted === 'string') {
    return cell.formatted
  }
  const value = cell.v
  if (Array.isArray(value)) {
    return value.map((item) => (isRecord(item) ? String(item.label ?? '') : String(item))).join(', ')
  }
  if (isRecord(value)) {
    return String(value.label ?? value.amount ?? '')
  }
  return value === null || value === undefined ? '' : String(value)
}

function handleExport(table: MockTable, url: string): Answer {
  const declared = table.schema.export
  if (!isRecord(declared)) {
    return json(404, { message: 'Not Found' })
  }
  const query = parseQuery(url)
  const format = query.find(([key]) => key === 'format')?.[1]
  if (format !== 'csv' && format !== 'xlsx') {
    return json(400, { message: 'Bad Request' })
  }
  exportCount += 1
  if (exportCount % 5 === 0) {
    return { ...json(429, { message: 'Too many exports. Try again in 30 seconds.' }), headers: { 'Content-Type': 'application/json', 'Retry-After': '30', ...NO_STORE } }
  }
  const rest = query.filter(([key]) => key !== 'format' && key !== 'page' && key !== 'perPage' && key !== 'selection')
  const rows: JsonObject[] = []
  for (let page = 1; page < 1000; page += 1) {
    const search = new URLSearchParams([...rest, ['page', String(page)]]).toString()
    const answer = answerTable(table, `${table.path}?${search}`)
    if (answer.status === 422) {
      return json(422, answer.body)
    }
    const pageRows = (answer.data.rows as JsonObject[] | undefined) ?? []
    rows.push(...pageRows)
    const meta = answer.data.meta as JsonObject
    if (pageRows.length === 0 || typeof meta.total !== 'number' || rows.length >= meta.total) {
      break
    }
  }
  const maxRows = typeof declared.maxRows === 'number' ? declared.maxRows : 10000
  if (rows.length > maxRows) {
    return json(422, { message: 'The given data was invalid.', errors: { export: [`The export has more than ${maxRows} rows. Narrow it with filters or search.`] } })
  }
  const date = new Date().toISOString().slice(0, 10)
  const name = `${String(declared.filename ?? table.schema.id)}-${date}.${format}`
  const disposition = `attachment; filename="${name.replace(/[^ -~]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`
  if (format === 'xlsx') {
    return { status: 200, headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': disposition, 'X-Content-Type-Options': 'nosniff', ...NO_STORE }, body: 'Demo only: the playground writes no XLSX.' }
  }
  const delimiter = declared.delimiter === ';' ? ';' : ','
  const columns = ((table.schema.columns as JsonObject[] | undefined) ?? []).filter((column) => !EXCLUDED.has(String(column.type)))
  const lines = [columns.map((column) => field(guard(String(column.title ?? column.name), false), delimiter)).join(delimiter)]
  for (const row of rows) {
    const cells = (row.cells as JsonObject | undefined) ?? {}
    lines.push(columns.map((column) => field(guard(cellText(cells[String(column.name)]), column.type === 'number'), delimiter)).join(delimiter))
  }
  return {
    status: 200,
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': disposition, 'X-Content-Type-Options': 'nosniff', ...NO_STORE },
    body: `\uFEFF${lines.join('\r\n')}\r\n`,
  }
}

// ---- views ----------------------------------------------------------------

const STATE_KEY = /^(filter\[[^[\]]+\](\[[^[\]]*\])?|search(\[[^[\]]+\])?|strict|sort|perPage)$/
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/

function invalid(field: string, message: string): Answer {
  return json(422, { message: 'The given data was invalid.', errors: { [field]: [message] } })
}

function checkName(list: View[], value: unknown, own?: View): string | Answer {
  const name = typeof value === 'string' ? value.trim() : ''
  if (name === '' || [...name].length > 60 || CONTROL.test(name)) {
    return invalid('name', 'Enter a name of 1 to 60 characters.')
  }
  if (list.some((view) => view !== own && view.name === name)) {
    return invalid('name', 'You already have a view with this name.')
  }
  return name
}

function checkState(value: unknown): { state: [string, string][]; ignored: JsonObject[] } | Answer {
  if (!Array.isArray(value) || value.length > 100 || !value.every((pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && typeof pair[1] === 'string')) {
    return invalid('state', 'This view holds too much or an invalid value.')
  }
  const pairs = value as [string, string][]
  if (new TextEncoder().encode(pairs.flat().join('')).length > 4096 || pairs.some(([key, text]) => CONTROL.test(key) || CONTROL.test(text))) {
    return invalid('state', 'This view holds too much or an invalid value.')
  }
  const state: [string, string][] = []
  const ignored: JsonObject[] = []
  for (const [key, text] of pairs) {
    if (key === 'page') {
      ignored.push({ param: key, value: text, reason: 'not_allowed' })
    } else if (STATE_KEY.test(key)) {
      state.push([key, text])
    } else {
      ignored.push({ param: key, reason: 'unknown' })
    }
  }
  return { state, ignored }
}

function saved(view: View, ignored: JsonObject[], status: number): Answer {
  return json(status, { view, ...(ignored.length > 0 ? { meta: { ignored } } : {}) })
}

function handleViews(table: MockTable, method: string, id: string | undefined, body: unknown): Answer {
  const declared = table.schema.views
  if (!isRecord(declared)) {
    return json(404, { message: 'Not Found' })
  }
  const list = listOf(table)
  const max = typeof declared.max === 'number' ? declared.max : 20
  if (id === undefined) {
    if (method === 'GET') {
      return json(200, { items: list })
    }
    if (method !== 'POST') {
      return json(405, { message: 'Method Not Allowed' })
    }
    if (!isRecord(body)) {
      return invalid('name', 'Enter a name of 1 to 60 characters.')
    }
    const name = checkName(list, body.name)
    if (typeof name !== 'string') {
      return name
    }
    if (list.length >= max) {
      return invalid('name', `You can keep at most ${max} views of this table.`)
    }
    const checked = checkState(body.state)
    if (!('state' in checked)) {
      return checked
    }
    viewCounter += 1
    const view: View = { id: `mockview${String(viewCounter).padStart(8, '0')}x${Date.now().toString(36)}`, name, default: body.default === true, state: checked.state }
    if (view.default) {
      list.forEach((entry) => (entry.default = false))
    }
    list.push(view)
    return saved(view, checked.ignored, 201)
  }
  const view = list.find((entry) => entry.id === id)
  if (!view) {
    return json(404, { message: 'Not Found' })
  }
  switch (method) {
    case 'GET':
      return json(200, view)
    case 'DELETE':
      list.splice(list.indexOf(view), 1)
      return json(204)
    case 'PUT': {
      if (!isRecord(body) || Object.keys(body).length === 0) {
        return invalid('name', 'Enter a name of 1 to 60 characters.')
      }
      let ignored: JsonObject[] = []
      const next = { ...view }
      if (body.name !== undefined) {
        const name = checkName(list, body.name, view)
        if (typeof name !== 'string') {
          return name
        }
        next.name = name
      }
      if (body.state !== undefined) {
        const checked = checkState(body.state)
        if (!('state' in checked)) {
          return checked
        }
        next.state = checked.state
        ignored = checked.ignored
      }
      if (typeof body.default === 'boolean') {
        if (body.default) {
          list.forEach((entry) => (entry.default = false))
        }
        next.default = body.default
      }
      Object.assign(view, next)
      return saved(view, ignored, 200)
    }
    default:
      return json(405, { message: 'Method Not Allowed' })
  }
}

/** The export and views calls of the table pages, or `undefined` when `url` is none of them. */
export function handleExportViews(tables: readonly MockTable[], method: string, url: string, path: string, body: unknown): Answer | undefined {
  for (const table of tables) {
    const endpoint = String(table.schema.endpoint)
    if (!path.startsWith(`${endpoint}/`)) {
      continue
    }
    const rest = path.slice(endpoint.length + 1)
    if (rest === 'export') {
      return method === 'GET' ? handleExport(table, url) : json(405, { message: 'Method Not Allowed' })
    }
    if (rest === 'views') {
      return handleViews(table, method, undefined, body)
    }
    const match = /^views\/([^/]+)$/.exec(rest)
    if (match) {
      return handleViews(table, method, decodeURIComponent(match[1]!), body)
    }
  }
  return undefined
}

/** Clears every view and the export counter (tests). */
export function resetExportViews(): void {
  views.clear()
  exportCount = 0
}
