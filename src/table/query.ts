import { isMasked } from '../security/masked'
import { computedTarget, isSafeKey, safeLocalHref, safeWidgetUrl } from '../security/href'
import type { Column, Table, TableWidgetFeatures } from '../spec'

/**
 * Table state on the wire (§3, §8.1, §8.14): what the client may ask for,
 * read from the table schema, and the query string it sends.
 *
 * The URL contract is Spatie style: `page`, `perPage`, `sort=-id,name`,
 * `search=`, `search[key]=`, `strict=1`, `filter[x]=v`, `filter[x][]=a`,
 * `filter[x][from]=..&filter[x][to]=..`. The client only ever sends keys the
 * schema offers to this actor: sort keys of visible, unmasked, sortable
 * columns that are in `sort.allowed`; the SearchSpec allowlist; the declared
 * filters. Hidden columns are absent from the schema, so they cannot be
 * named; masked columns are skipped even when the schema (against the
 * contract) marks them sortable, filterable or searchable. A key or value the
 * server echoes in `meta` that the schema does not offer is not sent back.
 *
 * Bracketed parameter names are built from names that match the spec `name`
 * (`[A-Za-z_][A-Za-z0-9_]*`) or `path` pattern only, so a name can never add
 * a `&`, `=`, `#` or another bracket. Values are `encodeURIComponent`-encoded.
 * The final URL is checked as a whole (`safeLocalHref`) before any request.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `common.schema.json#/$defs/name`. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
/** `common.schema.json#/$defs/path`. */
const PATH = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/
/** `table.schema.json#/$defs/sortExpression`. */
const SORT_EXPRESSION = /^-?[A-Za-z_][A-Za-z0-9_.]*(,-?[A-Za-z_][A-Za-z0-9_.]*)*$/

export function isName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 128 && NAME.test(value)
}

function isPath(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 255 && PATH.test(value)
}

/** Filter types of `filter.schema.json`. */
export const FILTER_TYPES = ['text', 'number', 'boolean', 'select', 'async_select', 'date', 'date_range', 'number_range'] as const
export type FilterType = (typeof FILTER_TYPES)[number]

/** Shape of a filter value: one string, a list, or a `{from, to}` range. */
export type FilterShape = 'scalar' | 'list' | 'range'

/** A choice of a `select` (or `boolean`) filter, value as it goes into the URL. */
export interface FilterChoice {
  value: string
  label: string
  /** `option.disabled`: shown, but cannot be picked. */
  disabled?: boolean
}

/** A filter the client offers: a declared, well-formed filter of an unmasked column. */
export interface FilterControl {
  name: string
  type: FilterType
  shape: FilterShape
  label: string
  placeholder?: string
  /** `select` choices (declared options); empty for other types. */
  choices: FilterChoice[]
  /** `async_select`: `options` name for `GET {endpoint}/options/{name}`. */
  source?: string
  /** Filters cleared when this one changes (declared filters only). */
  resetOnChange: string[]
  /**
   * The filter declares a `default`, which the server applies when the
   * request has no `filter[x]` parameter (D36): clearing it sends the blank
   * form (`blankPairs`).
   */
  hasDefault: boolean
  /** The `default` as client state, when it has one the client can read (D72 leaves it out of the page URL). */
  defaultInput?: FilterInput
}

/** One `search[key]=` input of the SearchSpec allowlist. */
export interface SearchFieldControl {
  key: string
  label: string
}

/** What a table lets the user change, after the feature gates. */
export interface TableControls {
  /** `search=` (SearchSpec `enabled`). */
  search: boolean
  searchPlaceholder?: string
  /** `search[key]=`: allowlist keys that are not masked columns. */
  searchFields: SearchFieldControl[]
  /** `strict=1` (`strictToggle`). */
  strict: boolean
  /** Sort key by column name: sortable, unmasked columns whose key is in `sort.allowed`. */
  sortKeys: Record<string, string>
  /** `sort.default`, or `''`. */
  sortDefault: string
  filters: FilterControl[]
  /** Page links and page size. */
  pagination: boolean
  /** Default page size (`pagination.perPage`), if the schema declares one. */
  perPage?: number
  /** Page sizes the user may pick (`perPageOptions`). */
  perPageOptions: number[]
  /** `pagination.mode: "simple"`: previous / next only. */
  simple: boolean
}

/** Controls switched on: every one for a table page; a dashboard widget opts in (`features`, D14). */
export type TableFeatures = Required<Pick<TableWidgetFeatures, 'search' | 'sort' | 'filters' | 'pagination'>>

export const ALL_FEATURES: TableFeatures = Object.freeze({ search: true, sort: true, filters: true, pagination: true })
export const NO_FEATURES: TableFeatures = Object.freeze({ search: false, sort: false, filters: false, pagination: false })

/** Widget `features` as gates: only a flag that is exactly `true` switches a control on. */
export function featureGates(features: unknown): TableFeatures {
  if (!isRecord(features)) {
    return NO_FEATURES
  }
  return {
    search: features.search === true,
    sort: features.sort === true,
    filters: features.filters === true,
    pagination: features.pagination === true,
  }
}

function eachColumn(columns: unknown, visit: (column: JsonRecord) => void, depth = 0): void {
  if (!Array.isArray(columns) || depth > 4) {
    return
  }
  for (const column of columns) {
    if (isRecord(column)) {
      visit(column)
      eachColumn(column.columns, visit, depth + 1)
    }
  }
}

/**
 * Names a masked column could be reached by: its `name`, its `sortable` path
 * and its `filterable` filter name. None of them is ever sent (§6a.3).
 */
export function maskedNames(table: Pick<Table, 'columns'>): Set<string> {
  const names = new Set<string>()
  eachColumn(table.columns, (column) => {
    if (!isMasked(column.masked)) {
      return
    }
    for (const value of [column.name, column.sortable, column.filterable]) {
      if (typeof value === 'string') {
        names.add(value)
      }
    }
  })
  return names
}

/** The sort key of a column: `name` for `sortable: true`, the path for a string. */
export function columnSortKey(column: Pick<Column, 'name' | 'sortable'>): string | undefined {
  if (column.sortable === true) {
    return isPath(column.name) ? column.name : undefined
  }
  return isPath(column.sortable) ? column.sortable : undefined
}

function pageSize(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 500 ? value : undefined
}

function choiceValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return String(value)
  }
  if (typeof value === 'boolean') {
    return value ? '1' : '0'
  }
  return undefined
}

function filterControl(filter: unknown, table: Table, masked: Set<string>, yesNo: [string, string]): FilterControl | undefined {
  if (!isRecord(filter) || !isName(filter.name) || masked.has(filter.name)) {
    return undefined
  }
  const type = filter.type
  if (typeof type !== 'string' || !(FILTER_TYPES as readonly string[]).includes(type)) {
    return undefined
  }
  const shape: FilterShape =
    type === 'date_range' || type === 'number_range' || filter.state === 'range'
      ? 'range'
      : filter.state === 'list' || filter.multiple === true
        ? 'list'
        : 'scalar'
  const choices: FilterChoice[] = []
  for (const option of Array.isArray(filter.options) ? filter.options : []) {
    const value = isRecord(option) ? choiceValue(option.value) : undefined
    if (value !== undefined && typeof option.label === 'string' && !choices.some((choice) => choice.value === value)) {
      choices.push(option.disabled === true ? { value, label: option.label, disabled: true } : { value, label: option.label })
    }
  }
  if (type === 'boolean' && choices.length === 0) {
    choices.push({ value: '1', label: yesNo[0] }, { value: '0', label: yesNo[1] })
  }
  const control: FilterControl = {
    name: filter.name,
    type: type as FilterType,
    shape: (type === 'boolean' || type === 'text' || type === 'date' || type === 'number') && shape === 'list' ? 'scalar' : shape,
    label: typeof filter.title === 'string' && filter.title !== '' ? filter.title : columnTitle(table, filter.name) ?? filter.name,
    choices,
    resetOnChange: Array.isArray(filter.resetOnChange) ? filter.resetOnChange.filter(isName) : [],
    hasDefault: filter.default !== undefined,
  }
  if (typeof filter.placeholder === 'string') {
    control.placeholder = filter.placeholder
  }
  if (filter.default !== undefined) {
    const input = filterInput(filter.default, control)
    if (input !== undefined) {
      control.defaultInput = input
    }
  }
  if (type === 'async_select') {
    const source = isRecord(filter.source) ? filter.source.options : undefined
    if (!isName(source)) {
      // An async select without a usable source cannot load choices.
      return undefined
    }
    control.source = source
  }
  if (type === 'select' && choices.length === 0) {
    return undefined
  }
  return control
}

function columnTitle(table: Pick<Table, 'columns'>, name: string): string | undefined {
  let title: string | undefined
  eachColumn(table.columns, (column) => {
    if (title === undefined && column.name === name && typeof column.title === 'string' && column.title !== '') {
      title = column.title
    }
  })
  return title
}

/**
 * The controls a table offers: every one the schema declares, minus masked
 * columns, minus what `features` switches off. `yesNo` labels a `boolean`
 * filter without declared options.
 */
export function tableControls(table: Table, features: TableFeatures = ALL_FEATURES, yesNo: [string, string] = ['Yes', 'No']): TableControls {
  const masked = maskedNames(table)
  const search = isRecord(table.search) && table.search.enabled === true && features.search ? table.search : undefined
  const searchFields: SearchFieldControl[] = []
  for (const key of Array.isArray(search?.allowlist) ? search.allowlist : []) {
    if (isPath(key) && !masked.has(key) && !searchFields.some((field) => field.key === key)) {
      searchFields.push({ key, label: columnTitle(table, key) ?? key })
    }
  }

  const sortKeys: Record<string, string> = {}
  const allowed = new Set(isRecord(table.sort) && Array.isArray(table.sort.allowed) ? table.sort.allowed.filter(isPath) : [])
  if (features.sort) {
    for (const column of Array.isArray(table.columns) ? table.columns : []) {
      if (!isRecord(column) || !isName(column.name) || isMasked(column.masked)) {
        continue
      }
      const key = columnSortKey(column)
      if (key !== undefined && allowed.has(key) && !masked.has(key)) {
        sortKeys[column.name] = key
      }
    }
  }
  const sortDefault = isRecord(table.sort) && typeof table.sort.default === 'string' && SORT_EXPRESSION.test(table.sort.default) ? table.sort.default : ''

  const filters: FilterControl[] = []
  if (features.filters) {
    for (const filter of Array.isArray(table.filters) ? (table.filters as unknown[]) : []) {
      const control = filterControl(filter, table, masked, yesNo)
      if (control && !filters.some((existing) => existing.name === control.name)) {
        filters.push(control)
      }
    }
  }
  const declared = new Set(filters.map((filter) => filter.name))
  for (const filter of filters) {
    filter.resetOnChange = filter.resetOnChange.filter((name) => declared.has(name) && name !== filter.name)
  }

  const pagination = isRecord(table.pagination) ? table.pagination : undefined
  const perPage = pageSize(pagination?.perPage)
  const perPageOptions = [...new Set((Array.isArray(pagination?.perPageOptions) ? pagination.perPageOptions : []).map(pageSize))].filter(
    (size): size is number => size !== undefined,
  )
  const controls: TableControls = {
    search: search !== undefined,
    searchFields,
    strict: search?.strictToggle === true,
    sortKeys,
    sortDefault,
    filters,
    pagination: features.pagination,
    perPageOptions: features.pagination ? perPageOptions : [],
    simple: pagination?.mode === 'simple',
  }
  if (perPage !== undefined) {
    controls.perPage = perPage
  }
  if (search && typeof search.placeholder === 'string' && search.placeholder !== '') {
    controls.searchPlaceholder = search.placeholder
  }
  return controls
}

/** The value of one filter in the client state. */
export type FilterInput = string | string[] | { from: string; to: string }

/**
 * Table state the client asks for. Strings throughout: that is what goes
 * into the URL. `sort: ''` and an absent `perPage` mean "the table default"
 * (the parameter is not sent).
 */
export interface TableQuery {
  page: number
  perPage?: number
  sort: string
  search: string
  fields: Record<string, string>
  strict: boolean
  filters: Record<string, FilterInput>
  /**
   * Filters with a `default` that have no value (the user cleared them, or
   * the server dropped them): their blank form is sent on every request, or
   * the server would apply the default again (D36, D37).
   */
  cleared: string[]
}

export function emptyQuery(): TableQuery {
  return { page: 1, sort: '', search: '', fields: {}, strict: false, filters: {}, cleared: [] }
}

/**
 * The blank form of a filter (D37), by its shape: `filter[x]=` (scalar),
 * `filter[x][]=` (list), `filter[x][from]=&filter[x][to]=` (range).
 */
export function blankPairs(control: Pick<FilterControl, 'name' | 'shape'>): [string, string][] {
  const name = `filter[${control.name}]`
  switch (control.shape) {
    case 'list':
      return [[`${name}[]`, '']]
    case 'range':
      return [
        [`${name}[from]`, ''],
        [`${name}[to]`, ''],
      ]
    default:
      return [[name, '']]
  }
}

function scalarString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value
  }
  // D68: filter numbers are safe integers; a fraction travels as a string.
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return String(value)
  }
  if (typeof value === 'boolean') {
    return value ? '1' : '0'
  }
  return undefined
}

function filterInput(value: unknown, control: FilterControl): FilterInput | undefined {
  if (control.shape === 'range') {
    if (!isRecord(value)) {
      return undefined
    }
    const from = scalarString(value.from) ?? ''
    const to = scalarString(value.to) ?? ''
    return from === '' && to === '' ? undefined : { from, to }
  }
  if (control.shape === 'list') {
    const items = (Array.isArray(value) ? value : [value]).map(scalarString).filter((item): item is string => item !== undefined && item !== '')
    return items.length > 0 ? items : undefined
  }
  const scalar = scalarString(value)
  return scalar === undefined || scalar === '' ? undefined : scalar
}

/**
 * The state the server applied (`data.meta`, the effective state after it
 * cleaned the query), as client state. Only what the controls offer is kept:
 * a filter, search key or page size the schema does not offer is dropped.
 * A sort equal to `sort.default` is the default (`''`). Applied filters are
 * typed (D38: `true`/`false`, option values with their type); `"1"`/`"0"`
 * are read too (D53). A filter with a `default` that `meta.filters` does
 * not report has no value on the server (cleared, or an invalid value
 * dropped, D48): it goes into `cleared`, so its blank form keeps being sent
 * (D36).
 */
export function queryFromMeta(meta: unknown, controls: TableControls): TableQuery {
  const query = emptyQuery()
  if (!isRecord(meta)) {
    return query
  }
  if (controls.pagination && typeof meta.page === 'number' && Number.isSafeInteger(meta.page) && meta.page >= 1) {
    query.page = meta.page
  }
  const perPage = pageSize(meta.perPage)
  if (controls.pagination && perPage !== undefined && perPage !== controls.perPage && controls.perPageOptions.includes(perPage)) {
    query.perPage = perPage
  }
  if (Object.keys(controls.sortKeys).length > 0 && typeof meta.sort === 'string' && meta.sort !== controls.sortDefault) {
    query.sort = sanitizeSort(meta.sort, controls)
  }
  const search = isRecord(meta.search) ? meta.search : undefined
  if (controls.search && search) {
    if (typeof search.term === 'string') {
      query.search = search.term
    }
    if (isRecord(search.fields)) {
      for (const field of controls.searchFields) {
        const value = search.fields[field.key]
        if (typeof value === 'string' && value !== '') {
          query.fields[field.key] = value
        }
      }
    }
    query.strict = controls.strict && search.strict === true
  }
  const applied = isRecord(meta.filters) ? meta.filters : {}
  for (const control of controls.filters) {
    const input = Object.prototype.hasOwnProperty.call(applied, control.name) ? filterInput(applied[control.name], control) : undefined
    if (input !== undefined) {
      query.filters[control.name] = input
    } else if (control.hasDefault) {
      query.cleared.push(control.name)
    }
  }
  return query
}

/** The keys of a sort expression the controls allow, in order, each once; `''` when none. */
export function sanitizeSort(sort: string, controls: Pick<TableControls, 'sortKeys'>): string {
  if (!SORT_EXPRESSION.test(sort)) {
    return ''
  }
  const allowed = new Set(Object.values(controls.sortKeys))
  const seen = new Set<string>()
  const keys: string[] = []
  for (const part of sort.split(',')) {
    const key = part.startsWith('-') ? part.slice(1) : part
    if (allowed.has(key) && !seen.has(key)) {
      seen.add(key)
      keys.push(part)
    }
  }
  return keys.join(',')
}

/** Whether a search or filter narrows the rows (for "no results" vs "empty"). */
export function isNarrowed(query: TableQuery): boolean {
  return (
    query.search.trim() !== '' ||
    Object.values(query.fields).some((value) => value.trim() !== '') ||
    Object.keys(query.filters).length > 0
  )
}

function isBlankInput(value: FilterInput): boolean {
  if (typeof value === 'string') {
    return value === ''
  }
  if (Array.isArray(value)) {
    return value.every((item) => item === '')
  }
  return value.from === '' && value.to === ''
}

function choiceAllowed(control: FilterControl, value: string): boolean {
  return control.type !== 'select' && control.type !== 'boolean' ? true : control.choices.some((choice) => choice.value === value)
}

/**
 * Query parameters for a state, in the order of §8.1: `page`, `perPage`,
 * `sort`, `search`, `search[key]`, `strict`, `filter[...]`. Only what the
 * controls offer is emitted; defaults are left out (`page=1`, the default
 * page size and sort, empty values).
 */
export function queryPairs(query: TableQuery, controls: TableControls): [string, string][] {
  const pairs: [string, string][] = []
  if (controls.pagination && Number.isSafeInteger(query.page) && query.page > 1) {
    pairs.push(['page', String(query.page)])
  }
  if (
    controls.pagination &&
    query.perPage !== undefined &&
    query.perPage !== controls.perPage &&
    controls.perPageOptions.includes(query.perPage)
  ) {
    pairs.push(['perPage', String(query.perPage)])
  }
  const sort = sanitizeSort(query.sort, controls)
  if (sort !== '' && sort !== controls.sortDefault) {
    pairs.push(['sort', sort])
  }
  if (controls.search) {
    if (query.search.trim() !== '') {
      pairs.push(['search', query.search])
    }
    for (const field of controls.searchFields) {
      const value = query.fields[field.key]
      if (typeof value === 'string' && value.trim() !== '') {
        pairs.push([`search[${field.key}]`, value])
      }
    }
    if (controls.strict && query.strict) {
      pairs.push(['strict', '1'])
    }
  }
  const cleared = new Set(query.cleared)
  for (const control of controls.filters) {
    const value = query.filters[control.name]
    if (value === undefined || isBlankInput(value)) {
      // D36: without a parameter the server would apply the default again.
      if (control.hasDefault && cleared.has(control.name)) {
        pairs.push(...blankPairs(control))
      }
      continue
    }
    const name = `filter[${control.name}]`
    if (control.shape === 'range') {
      if (isRecord(value) && !Array.isArray(value)) {
        if (typeof value.from === 'string' && value.from !== '') {
          pairs.push([`${name}[from]`, value.from])
        }
        if (typeof value.to === 'string' && value.to !== '') {
          pairs.push([`${name}[to]`, value.to])
        }
      }
    } else if (control.shape === 'list') {
      const items = Array.isArray(value) ? value : []
      for (const item of new Set(items)) {
        if (typeof item === 'string' && item !== '' && choiceAllowed(control, item)) {
          pairs.push([`${name}[]`, item])
        }
      }
    } else if (typeof value === 'string' && value !== '' && choiceAllowed(control, value)) {
      pairs.push([name, value])
    }
  }
  return pairs
}

/**
 * `name=value&...`: values percent-encoded with `encodeURIComponent`; names
 * keep their brackets literal (`filter[status]`, as in §8.1) and everything
 * else percent-encoded: a name read from the page URL (D72) can hold `&`,
 * `=`, `#` or `%`, and must never add a parameter of its own.
 * `undefined` when a value cannot be encoded (a lone UTF-16 surrogate): the
 * request is refused.
 */
export function encodePairs(pairs: readonly (readonly [string, string])[]): string | undefined {
  try {
    return pairs.map(([name, value]) => `${encodeURIComponent(name).replace(/%5B/gi, '[').replace(/%5D/gi, ']')}=${encodeURIComponent(value)}`).join('&')
  } catch {
    // A lone UTF-16 surrogate cannot be encoded (URIError): refuse the
    // request rather than throw out of a control handler.
    return undefined
  }
}

const TABLE_PARAMS = new Set(['page', 'perPage', 'sort', 'search', 'strict', 'filter'])

/** A query parameter that belongs to the table (`page`, `filter[x]`, ...), by its raw name. */
function isTableParam(rawName: string): boolean {
  let name: string
  try {
    name = decodeURIComponent(rawName.replace(/\+/g, ' '))
  } catch {
    // Undecodable: drop it rather than send it on.
    return true
  }
  const base = name.split('[')[0] ?? name
  return TABLE_PARAMS.has(base)
}

/** Whether a page URL's query holds any table parameter (`page`, `sort`, `filter[x]`, ...). */
export function hasTableParams(pageUrl: unknown): boolean {
  if (typeof pageUrl !== 'string') {
    return false
  }
  const search = (pageUrl.split('#')[0] ?? '').split(/\?(.*)/s)[1] ?? ''
  return search.split('&').some((part) => part !== '' && isTableParam(part.split('=')[0] ?? ''))
}

/**
 * The URL of a table page visit: the current page path, the page's own
 * non-table query parameters (kept as they are), then the table parameters.
 * Returns `undefined`, and nothing is requested, unless the whole URL is a
 * `localHref` (same-origin path; no `//`, `/\`, scheme, backslash,
 * whitespace, control character or encoded separator in the path).
 */
export function tableVisitTarget(pageUrl: unknown, pairs: readonly (readonly [string, string])[]): string | undefined {
  if (typeof pageUrl !== 'string') {
    return undefined
  }
  const withoutFragment = pageUrl.split('#')[0] ?? ''
  const [path = '', search = ''] = withoutFragment.split(/\?(.*)/s)
  if (safeLocalHref(path) === undefined) {
    return undefined
  }
  const kept = search
    .split('&')
    .filter((part) => part !== '' && !isTableParam(part.split('=')[0] ?? ''))
  const encoded = encodePairs(pairs)
  if (encoded === undefined) {
    return undefined
  }
  const query = [...kept, encoded].filter((part) => part !== '').join('&')
  return safeLocalHref(query === '' ? path : `${path}?${query}`)
}

/**
 * URL of a lazy widget load with table parameters (`features`, D14): the
 * widget `url` (a spec `widgetUrl`, checked first) plus the query, then the
 * whole URL checked as a `localHref`.
 */
export function widgetQueryTarget(url: unknown, pairs: readonly (readonly [string, string])[]): string | undefined {
  const base = safeWidgetUrl(url)
  if (base === undefined) {
    return undefined
  }
  return withQuery(base, pairs)
}

/** `base?query`, checked as a whole; `base` alone without pairs; `undefined` when refused. */
export function withQuery(base: string, pairs: readonly (readonly [string, string])[]): string | undefined {
  if (pairs.length === 0) {
    return base
  }
  const encoded = encodePairs(pairs)
  return encoded === undefined ? undefined : safeLocalHref(`${base}?${encoded}`)
}

/** At most `max` Unicode code points of `value` (JSON Schema `maxLength` counts code points). */
export function codePoints(value: string, max: number): string {
  return Array.from(value).slice(0, max).join('')
}

/** Request of `GET {endpoint}/options/{name}` (`options.schema.json#/$defs/request`). */
export interface OptionsRequest {
  search?: string
  limit?: number
  cursor?: string
  /** D94: the edit form's `model.key`, for a form field only (a filter has no record). A key outside the spec pattern builds no URL. */
  key?: string | number
  /** Form values the options depend on (`dependsOn`), sent as `values[name]=…` (strings, safe integers, booleans as `1`/`0`, lists as `values[name][]=…`, `null` as empty). */
  values?: Readonly<Record<string, unknown>>
}

/**
 * Values as bracketed query parameters (D58): `prefix[name]=v` for a scalar,
 * `prefix[name][]=v` per item of a list; strings as they are, safe integers
 * in decimal, booleans `1`/`0`, `null` and `undefined` empty. Objects (and
 * any other value) are not sent, nor are names outside the spec pattern.
 * Used for `values` of options requests and `fill` of modal loads (D59).
 */
export function bracketPairs(prefix: string, values: Readonly<Record<string, unknown>> | undefined): [string, string][] {
  const out: [string, string][] = []
  const scalar = (value: unknown): string | undefined =>
    typeof value === 'string' ? value : typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : typeof value === 'boolean' ? (value ? '1' : '0') : value === null || value === undefined ? '' : undefined
  for (const [name, value] of Object.entries(values ?? {})) {
    if (!isName(name)) {
      continue
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        const text = scalar(item)
        if (text !== undefined) {
          out.push([`${prefix}[${name}][]`, text])
        }
      }
      continue
    }
    const text = scalar(value)
    if (text !== undefined) {
      out.push([`${prefix}[${name}]`, text])
    }
  }
  return out
}

/**
 * Target of an async filter's options (D25): exactly
 * `endpoint + "/options/" + encodeURIComponent(name)`, then `?search=&limit=&cursor=`,
 * the whole URL a `localHref`. `undefined` (nothing requested) for a bad
 * endpoint or name, or a result that is not a `localHref`.
 */
export function optionsTarget(endpoint: unknown, name: unknown, request: OptionsRequest = {}): string | undefined {
  if (!isName(name)) {
    return undefined
  }
  const base = computedTarget(endpoint, 'options', name)
  // D94: a call without the record's key would ask about another record set: nothing is sent.
  if (base === undefined || (request.key !== undefined && !isSafeKey(request.key))) {
    return undefined
  }
  const pairs: [string, string][] = []
  if (typeof request.search === 'string' && request.search !== '') {
    pairs.push(['search', codePoints(request.search, 255)])
  }
  if (typeof request.limit === 'number' && Number.isInteger(request.limit) && request.limit >= 1 && request.limit <= 100) {
    pairs.push(['limit', String(request.limit)])
  }
  if (typeof request.cursor === 'string' && request.cursor !== '' && request.cursor.length <= 512) {
    pairs.push(['cursor', request.cursor])
  }
  if (isSafeKey(request.key)) {
    pairs.push(['key', String(request.key)])
  }
  pairs.push(...bracketPairs('values', request.values))
  return withQuery(base, pairs)
}

