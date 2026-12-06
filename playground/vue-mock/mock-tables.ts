/**
 * Table data for the mock host: synthetic rows shaped like the spec
 * fixtures (`table-data/valid/full.json`, `page/valid/table.json`, the
 * `tableWidgetResponse` fixture) and a small query engine that answers the
 * §8.1 query string the way a backend would:
 *
 * - `page`, `perPage` (the table's size or one of `perPageOptions`), `sort`
 *   (keys of `sort.allowed`), `search` (every word somewhere in the search
 *   fields, case-insensitive), `search[key]` (allowlist), `strict=1` (with
 *   `strictToggle`: the term is a LIKE pattern, `%` and `_` wildcards),
 *   `filter[x]`, `filter[x][]`, `filter[x][from|to]` (declared filters);
 * - a value a filter cannot take is a 422 `{errors: {"filter.x": [...]}}`
 *   (Q7 keys, §8.1); an inverted range is `filter.x`;
 * - anything else is dropped and reported in `meta.ignored` (Q13 reasons:
 *   `masked`, `not_allowed`, `unknown`, `disabled`); the legacy `filter`
 *   string is `unknown` (S9); other query keys are left alone;
 * - a dashboard widget answers only the parameters its `features` enable,
 *   the others are `disabled` (D14).
 *
 * Everything here is synthetic: generated names, amounts and dates.
 */

export type JsonObject = Record<string, unknown>

type Scalar = string | number | boolean

export type MockItem = {
  key: number
  /** Raw values the engine sorts, searches and filters on, by sort key / field / filter name. */
  values: Record<string, Scalar>
  /** The wire row (`table-data.schema.json#/$defs/row`). */
  row: JsonObject
}

export type MockTable = {
  /** Page path (`/table/full`) or lazy widget URL. */
  path: string
  /** Fixture the schema comes from. */
  fixture: string
  schema: JsonObject
  items: MockItem[]
  /** Choices of async filters, by `source.options` name. */
  options?: Record<string, { value: number; label: string }[]>
  /**
   * `false`: partial reloads answer `data` without `errors`, like a server
   * that breaks D68 (`page/invalid/partial-data-without-errors.json`); the renderer still
   * tolerates it as D33 described.
   * Otherwise every answer carries `errors` (`{}` when empty, D33).
   */
  partialErrors?: false
}

export type TableFeatureGates = { search: boolean; sort: boolean; filters: boolean; pagination: boolean }

export const ALL_GATES: TableFeatureGates = { search: true, sort: true, filters: true, pagination: true }

export type TableAnswer = { status: 200; data: JsonObject } | { status: 422; body: { errors: Record<string, string[]> } }

type Ignored = { param: string; value?: string; reason: 'unknown' | 'masked' | 'not_allowed' | 'disabled' }

const ADJECTIVES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda']
const NOUNS = ['Widget', 'Gadget', 'Tool', 'Part', 'Kit', 'Set', 'Module']
export const BRANDS = [
  { value: 1, label: 'Acme' },
  { value: 2, label: 'Acme Parts' },
  { value: 3, label: 'Bolt' },
  { value: 4, label: 'Crest' },
  { value: 5, label: 'Dyna' },
  { value: 6, label: 'Echo Works' },
]
const STATUSES = [
  { v: 'draft', text: 'Draft', color: 'gray' },
  { v: 'published', text: 'Published', color: 'success' },
  { v: 'archived', text: 'Archived', color: 'warning' },
]
const ORDER_STATUSES = [
  { v: 'paid', text: 'Paid', color: 'success' },
  { v: 'pending', text: 'Pending', color: 'warning' },
  { v: 'refunded', text: 'Refunded', color: 'gray' },
]

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0')
}

function itemName(n: number): string {
  return `${ADJECTIVES[n % ADJECTIVES.length]} ${NOUNS[n % NOUNS.length]} ${n}`
}

function usd(cents: number): { v: { amount: string; currency: string }; format: 'money'; formatted: string } {
  const amount = `${Math.floor(cents / 100)}.${pad(cents % 100, 2)}`
  return { format: 'money', formatted: `$${Number(Math.floor(cents / 100)).toLocaleString('en-US')}.${pad(cents % 100, 2)}`, v: { amount, currency: 'USD' } }
}

function instant(n: number): { iso: string; text: string } {
  const date = new Date(Date.UTC(2026, 0, 1, 8, 11) + n * 86_400_000)
  const iso = date.toISOString().replace(/\.\d{3}Z$/, 'Z')
  const text = `${pad(date.getUTCDate(), 2)}.${pad(date.getUTCMonth() + 1, 2)}.${date.getUTCFullYear()} ${pad(date.getUTCHours(), 2)}:${pad(date.getUTCMinutes(), 2)}`
  return { iso, text }
}

/** Rows for `table/valid/full.json` (`admin.items`), shaped like `table-data/valid/full.json`. */
export function fullItems(count = 57): MockItem[] {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1
    const brand = BRANDS[n % BRANDS.length]!
    const cents = ((n * 1373) % 20000) + 99
    const created = instant(n * 3)
    const models = n % 9
    return {
      key: n,
      values: { id: n, name: itemName(n), brand_id: brand.value, models_count: models, price_amount: cents, createdAt: created.iso, active: n % 3 !== 0 },
      row: {
        key: n,
        cells: {
          id: { v: n, href: null },
          logo: { media: [{ id: n, url: `/media/${n}/logo.png`, thumbnail: `/media/${n}/thumb.png` }] },
          name: { v: itemName(n) },
          brand: { v: brand.label, id: brand.value, href: `/table/full?filter[brand_id]=${brand.value}`, filter: { name: 'brand_id', value: brand.value } },
          models: models === 0 ? { items: [] } : { items: [{ label: `M-${n}`, href: `/table/full?search=M-${n}`, color: 'gray' }], ...(models > 1 ? { more: models - 1 } : {}) },
          price: usd(cents),
          phone: { masked: true, v: `•••• •• ${pad((n * 37) % 10000, 4)}` },
          createdAt: { format: 'datetime', text: created.text, v: created.iso },
        },
        buttons: ['open', 'edit', 'archive'],
        links: { open: `/table/full?search=${encodeURIComponent(itemName(n))}` },
        selectable: true,
      },
    }
  })
}

/** Rows for the `page/valid/table.json` page (`items`). */
export function pageItems(count = 48): MockItem[] {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1
    const status = STATUSES[n % STATUSES.length]!
    const cents = ((n * 977) % 15000) + 25
    return {
      key: n,
      values: { id: n, name: itemName(n), status: status.v, cost: cents },
      row: { key: n, cells: { id: { v: n }, name: { v: itemName(n) }, status: { ...status }, cost: usd(cents) } },
    }
  })
}

/** Rows for `table/valid/minimal.json` (`admin.tags`). */
export function tagItems(count = 30): MockItem[] {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1
    const name = `tag-${pad(n, 2)}-${NOUNS[n % NOUNS.length]!.toLowerCase()}`
    return { key: n, values: { name }, row: { key: n, cells: { name: { v: name } } } }
  })
}

/** Rows of the reorder table: tag names, ordered by a `position` the reorder calls change. */
export function positionItems(count = 24): MockItem[] {
  return tagItems(count).map((item) => ({ ...item, values: { ...item.values, position: item.key * 10 } }))
}

/** Orders for a lazy dashboard widget, shaped like the `tableWidgetResponse` fixture. */
export function orderItems(count = 23): MockItem[] {
  return Array.from({ length: count }, (_, index) => {
    const n = 100 - index
    const status = ORDER_STATUSES[n % ORDER_STATUSES.length]!
    const cents = ((n * 4513) % 30000) + 500
    const number = `ORD-${pad(n, 4)}`
    return {
      key: n,
      values: { id: n, number, status: status.v, total: cents },
      row: { key: n, cells: { id: { v: n }, number: { v: number }, status: { ...status }, total: usd(cents) } },
    }
  })
}

/**
 * The widget table with controls to try `features` against: the fixture
 * table plus a search, sortable `id` and `number`, a status filter and a
 * page size of 5 (synthetic additions).
 */
export function interactiveWidgetTable(table: JsonObject): JsonObject {
  const columns = (table.columns as JsonObject[]).map((column) =>
    column.name === 'id' || column.name === 'number' ? { ...column, sortable: true } : column,
  )
  return {
    ...table,
    columns,
    search: { enabled: true, fields: ['number'], allowlist: ['number'], placeholder: 'Order number' },
    sort: { allowed: ['id', 'number'], default: '-id' },
    filters: [
      {
        type: 'select',
        name: 'status',
        title: 'Status',
        options: ORDER_STATUSES.map((status) => ({ value: status.v, label: status.text })),
      },
    ],
    pagination: { perPage: 5, perPageOptions: [5, 10] },
  }
}

// ---------------------------------------------------------------------------
// Query engine
// ---------------------------------------------------------------------------

/** `name=value` pairs of a URL's query, decoded (`+` is a space); undecodable pairs are skipped. */
export function parseQuery(url: string): [string, string][] {
  const query = url.split('#')[0]?.split(/\?(.*)/s)[1] ?? ''
  const pairs: [string, string][] = []
  for (const part of query.split('&')) {
    if (part === '') {
      continue
    }
    const [rawName = '', ...rest] = part.split('=')
    try {
      pairs.push([decodeURIComponent(rawName.replace(/\+/g, ' ')), decodeURIComponent(rest.join('=').replace(/\+/g, ' '))])
    } catch {
      // Not decodable: not a parameter the mock understands.
    }
  }
  return pairs
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function columns(schema: JsonObject): JsonObject[] {
  return Array.isArray(schema.columns) ? (schema.columns as JsonObject[]) : []
}

function maskedNames(schema: JsonObject): Set<string> {
  const names = new Set<string>()
  for (const column of columns(schema)) {
    if (column.masked === true) {
      for (const value of [column.name, column.sortable, column.filterable]) {
        if (typeof value === 'string') {
          names.add(value)
        }
      }
    }
  }
  return names
}

/** Q13 reason for a key that is not accepted: masked column, another visible column, or unknown. */
function dropReason(schema: JsonObject, key: string): Ignored['reason'] {
  if (maskedNames(schema).has(key)) {
    return 'masked'
  }
  return columns(schema).some((column) => column.name === key) ? 'not_allowed' : 'unknown'
}

function positiveInt(value: string): number | undefined {
  return /^[1-9][0-9]{0,15}$/.test(value) && Number(value) <= Number.MAX_SAFE_INTEGER ? Number(value) : undefined
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const NUMBER = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/

function validDate(value: string): boolean {
  if (!DATE.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

type FilterSpec = { type: string; name: string; title?: string; options?: { value: Scalar; label: string }[]; strategy?: string; source?: { options: string } }

type FilterState = { scalar?: string; list?: string[]; from?: string; to?: string }

function filterLabel(filter: FilterSpec): string {
  return filter.title ?? filter.name
}

/** A value the filter accepts, typed as the meta echoes it; `undefined` when invalid. */
function filterValue(table: MockTable, filter: FilterSpec, value: string): Scalar | undefined {
  switch (filter.type) {
    case 'number':
    case 'number_range':
      return NUMBER.test(value) ? Number(value) : undefined
    case 'date':
    case 'date_range':
      return validDate(value) ? value : undefined
    case 'boolean':
      return value === '1' ? true : value === '0' ? false : undefined
    case 'select': {
      const option = (filter.options ?? []).find((entry) => String(entry.value) === value || (typeof entry.value === 'boolean' && (entry.value ? '1' : '0') === value))
      return option?.value
    }
    case 'async_select': {
      const choices = table.options?.[filter.source?.options ?? ''] ?? []
      const choice = choices.find((entry) => String(entry.value) === value)
      return choice?.value
    }
    default:
      return value.length <= 255 ? value : undefined
  }
}

function like(pattern: string): RegExp {
  const source = pattern
    .split('')
    .map((char) => (char === '%' ? '.*' : char === '_' ? '.' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('')
  return new RegExp(`^${source}$`, 'iu')
}

function contains(haystack: Scalar | undefined, needle: string): boolean {
  return String(haystack ?? '').toLowerCase().includes(needle.toLowerCase())
}

function compare(a: Scalar | undefined, b: Scalar | undefined): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }
  return String(a ?? '').localeCompare(String(b ?? ''), 'en')
}

/**
 * Answers a table query for `table`: the page of rows and the effective
 * `meta`, or a 422 for a filter value the filter cannot take.
 */
export function answerTable(table: MockTable, url: string, gates: TableFeatureGates = ALL_GATES): TableAnswer {
  const schema = table.schema
  const pagination = isRecord(schema.pagination) ? schema.pagination : {}
  const defaultSize = typeof pagination.perPage === 'number' ? pagination.perPage : 25
  const sizes = new Set([defaultSize, ...(Array.isArray(pagination.perPageOptions) ? (pagination.perPageOptions as number[]) : [])])
  const sortSpec = isRecord(schema.sort) ? schema.sort : {}
  const allowed = new Set(Array.isArray(sortSpec.allowed) ? (sortSpec.allowed as string[]) : [])
  const defaultSort = typeof sortSpec.default === 'string' ? sortSpec.default : ''
  const search = isRecord(schema.search) && schema.search.enabled === true ? schema.search : undefined
  const searchFields = Array.isArray(search?.fields) ? (search.fields as string[]) : []
  const allowlist = new Set(Array.isArray(search?.allowlist) ? (search.allowlist as string[]) : [])
  const filters = new Map((Array.isArray(schema.filters) ? (schema.filters as FilterSpec[]) : []).map((filter) => [filter.name, filter]))

  let page = 1
  let perPage = defaultSize
  let sort = defaultSort
  let term = ''
  let strict = false
  const fields: Record<string, string> = {}
  const states = new Map<string, FilterState>()
  const ignored: Ignored[] = []
  const errors: Record<string, string[]> = {}
  /** Filters named by any `filter[x]` parameter, blank ones included: their `default` does not apply (D36). */
  const present = new Set<string>()

  for (const [param, value] of parseQuery(url)) {
    const bracket = /^(search|filter)\[([^\]]*)\](.*)$/.exec(param)
    if (param === 'page' || param === 'perPage') {
      // D42: without `perPageOptions` the table offers no size, so any `perPage` is `disabled`.
      if (!gates.pagination || (param === 'perPage' && !Array.isArray(pagination.perPageOptions))) {
        ignored.push({ param, value, reason: 'disabled' })
      } else if (param === 'page') {
        page = positiveInt(value) ?? 1
      } else if (positiveInt(value) !== undefined && sizes.has(Number(value))) {
        perPage = Number(value)
      } else {
        ignored.push({ param, value, reason: 'not_allowed' })
      }
    } else if (param === 'sort') {
      if (!gates.sort) {
        ignored.push({ param, value, reason: 'disabled' })
        continue
      }
      const keys: string[] = []
      for (const part of value.split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')) {
        const key = part.replace(/^-/, '')
        if (!allowed.has(key) || maskedNames(schema).has(key)) {
          ignored.push({ param: 'sort', value: part, reason: dropReason(schema, key) })
        } else if (!keys.some((entry) => entry.replace(/^-/, '') === key)) {
          keys.push(part)
        }
      }
      sort = keys.length > 0 ? keys.join(',') : defaultSort
    } else if (param === 'search') {
      if (!search || !gates.search) {
        ignored.push({ param, value, reason: 'disabled' })
      } else {
        term = value.trim()
      }
    } else if (param === 'strict') {
      if (!search || !gates.search || search.strictToggle !== true) {
        ignored.push({ param, value, reason: 'disabled' })
      } else {
        strict = value === '1'
      }
    } else if (param === 'filter') {
      ignored.push({ param, value, reason: 'unknown' })
    } else if (bracket?.[1] === 'search') {
      const key = bracket[2]!
      if (!search || !gates.search) {
        ignored.push({ param, reason: 'disabled' })
      } else if (bracket[3] !== '' || !allowlist.has(key) || maskedNames(schema).has(key)) {
        ignored.push({ param, reason: maskedNames(schema).has(key) ? 'masked' : allowlist.has(key) ? 'unknown' : dropReason(schema, key) })
      } else {
        fields[key] = value.trim()
      }
    } else if (bracket?.[1] === 'filter') {
      const name = bracket[2]!
      const filter = filters.get(name)
      if (!gates.filters) {
        ignored.push({ param, reason: 'disabled' })
        continue
      }
      if (!filter || maskedNames(schema).has(name)) {
        ignored.push({ param, reason: maskedNames(schema).has(name) ? 'masked' : 'unknown' })
        continue
      }
      present.add(name)
      // D37: a blank value (empty or whitespace) is no value, whatever the shape.
      if (/^\s*$/u.test(value)) {
        continue
      }
      const state = states.get(name) ?? {}
      const range = filter.type === 'date_range' || filter.type === 'number_range'
      const suffix = bracket[3]
      if (range && (suffix === '[from]' || suffix === '[to]')) {
        const bound = suffix === '[from]' ? 'from' : 'to'
        if (filterValue(table, filter, value) === undefined) {
          errors[`filter.${name}.${bound}`] = [`${filterLabel(filter)}: invalid value.`]
        } else {
          state[bound] = value
        }
      } else if (!range && suffix === '[]') {
        if (filterValue(table, filter, value) === undefined) {
          errors[`filter.${name}`] = [`${filterLabel(filter)}: invalid value.`]
        } else {
          state.list = [...(state.list ?? []), value]
        }
      } else if (!range && suffix === '') {
        if (filterValue(table, filter, value) === undefined) {
          errors[`filter.${name}`] = [`${filterLabel(filter)}: invalid value.`]
        } else {
          state.scalar = value
        }
      } else {
        errors[`filter.${name}`] = [`${filterLabel(filter)}: invalid value.`]
      }
      states.set(name, state)
    }
  }

  // D36: a filter without any parameter gets its `default`, as if the client had sent it.
  if (gates.filters) {
    for (const [name, filter] of filters) {
      const value = (filter as { default?: unknown }).default
      if (present.has(name) || value === undefined || maskedNames(schema).has(name)) {
        continue
      }
      const text = (item: unknown): string => (typeof item === 'boolean' ? (item ? '1' : '0') : String(item))
      if (Array.isArray(value)) {
        states.set(name, { list: value.map(text) })
      } else if (isRecord(value)) {
        states.set(name, {
          ...(value.from !== undefined ? { from: text(value.from) } : {}),
          ...(value.to !== undefined ? { to: text(value.to) } : {}),
        })
      } else {
        states.set(name, { scalar: text(value) })
      }
    }
  }

  for (const [name, state] of states) {
    const filter = filters.get(name)!
    if (state.from !== undefined && state.to !== undefined && compare(filterValue(table, filter, state.from), filterValue(table, filter, state.to)) > 0) {
      errors[`filter.${name}`] = [`${filterLabel(filter)}: invalid value.`]
    }
  }
  if (Object.keys(errors).length > 0) {
    return { status: 422, body: { errors } }
  }

  let items = table.items.filter((item) => {
    for (const [name, state] of states) {
      const filter = filters.get(name)!
      const raw = item.values[name]
      if (state.scalar !== undefined && compare(raw, filterValue(table, filter, state.scalar)) !== 0) {
        if (!(filter.type === 'text' && filter.strategy === 'prefix' && String(raw ?? '').toLowerCase().startsWith(state.scalar.toLowerCase()))) {
          return false
        }
      }
      if (state.list !== undefined && !state.list.some((value) => compare(raw, filterValue(table, filter, value)) === 0)) {
        return false
      }
      if (state.from !== undefined && compare(raw, filterValue(table, filter, state.from)) < 0) {
        return false
      }
      if (state.to !== undefined && compare(raw, filterValue(table, filter, state.to)) > 0) {
        return false
      }
    }
    if (term !== '') {
      if (strict) {
        const pattern = like(term)
        if (!searchFields.some((field) => pattern.test(String(item.values[field] ?? '')))) {
          return false
        }
      } else if (!term.split(/\s+/u).every((word) => searchFields.some((field) => contains(item.values[field], word)))) {
        return false
      }
    }
    for (const [key, value] of Object.entries(fields)) {
      if (value !== '' && !value.split(/\s+/u).every((word) => contains(item.values[key], word))) {
        return false
      }
    }
    return true
  })

  const keys = sort === '' ? [] : sort.split(',')
  items = [...items].sort((a, b) => {
    for (const part of keys) {
      const key = part.replace(/^-/, '')
      const order = compare(a.values[key], b.values[key])
      if (order !== 0) {
        return part.startsWith('-') ? -order : order
      }
    }
    return a.key - b.key
  })

  const total = items.length
  const lastPage = Math.max(1, Math.ceil(total / perPage))
  const rows = items.slice((page - 1) * perPage, page * perPage).map((item) => item.row)
  const metaFilters: JsonObject = {}
  for (const [name, state] of states) {
    const filter = filters.get(name)!
    if (state.scalar !== undefined) {
      metaFilters[name] = filterValue(table, filter, state.scalar)
    } else if (state.list !== undefined) {
      metaFilters[name] = state.list.map((value) => filterValue(table, filter, value))
    } else if (state.from !== undefined || state.to !== undefined) {
      metaFilters[name] = {
        ...(state.from !== undefined ? { from: filterValue(table, filter, state.from) } : {}),
        ...(state.to !== undefined ? { to: filterValue(table, filter, state.to) } : {}),
      }
    }
  }
  return {
    status: 200,
    data: {
      rows,
      meta: { page, perPage, total, lastPage, sort, search: { term, fields, strict }, filters: metaFilters, ignored },
    },
  }
}

/**
 * `GET {endpoint}/options/{name}?search=&limit=&cursor=` (`options.schema.json`):
 * the choices of an async filter, filtered by `search`, `limit` per page
 * (1–100, 25 by default), an opaque `cursor` for the next page.
 */
export function answerOptions(choices: { value: number; label: string; depth?: number }[], url: string): { status: 200; body: JsonObject } {
  // D42: lenient and bounded, never a 422 for its own parameters.
  const params = new Map(parseQuery(url))
  const limitParam = params.get('limit')
  const asked = limitParam === undefined ? undefined : /^[0-9]{1,9}$/.test(limitParam) ? Number(limitParam) : undefined
  const limit = asked === undefined || asked < 1 ? 20 : Math.min(asked, 100)
  const cursor = params.get('cursor')
  const offset = cursor !== undefined && /^o[0-9]{1,6}$/.test(cursor) ? Number(cursor.slice(1)) : 0
  const search = (params.get('search') ?? '').trim().toLowerCase()
  const matching = choices.filter((choice) => search === '' || choice.label.toLowerCase().includes(search))
  const items = matching.slice(offset, offset + limit)
  const hasMore = offset + limit < matching.length
  return { status: 200, body: { items, hasMore, cursor: hasMore ? `o${offset + limit}` : null } }
}
