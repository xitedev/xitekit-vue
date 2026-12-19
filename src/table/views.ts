import { computedTarget } from '../security/href'
import type { Table } from '../spec'
import { queryFromMeta, queryPairs, type TableControls, type TableQuery } from './query'

/**
 * Saved table views (D246): targets, the answers the renderer accepts, and
 * the step from a view's `state` to a table query. Pure functions;
 * `TableViewsMenu.vue` makes the calls.
 *
 * A view is a bookmark the server keeps: it is applied as an ordinary query
 * (the owner's usual request), never by id. Views live on the server only:
 * nothing here is written to web storage, and names
 * are shown as escaped text.
 */

export type ViewPair = [string, string]

export interface SavedView {
  id: string
  name: string
  default: boolean
  state: ViewPair[]
}

/** What the renderer reads of `table.views`. */
export interface ViewsControl {
  max: number
  /** The reduced state of the actor's default view, when there is one. */
  defaultState?: ViewPair[]
}

const VIEW_ID = /^[A-Za-z0-9_-]{16,64}$/
// `table.schema.json#/$defs/viewState` key pattern, verbatim.
const STATE_KEY = /^(filter\[[^[\]]+\](\[[^[\]]*\])?|search(\[[^[\]]+\])?|strict|sort|perPage)$/
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/
const MAX_PAIRS = 100
const MAX_STATE_BYTES = 4096
const MAX_NAME = 60
const DEFAULT_MAX = 20

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function utf8Bytes(value: string): number {
  return new TextEncoder().encode(value).length
}

/** A `viewState` as the schema allows it, or `undefined` (the whole state is refused). */
export function readViewState(value: unknown): ViewPair[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_PAIRS) {
    return undefined
  }
  const pairs: ViewPair[] = []
  let bytes = 0
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 2) {
      return undefined
    }
    const [key, pairValue] = entry as unknown[]
    if (typeof key !== 'string' || typeof pairValue !== 'string' || !STATE_KEY.test(key) || CONTROL.test(pairValue) || [...pairValue].length > 1000) {
      return undefined
    }
    bytes += utf8Bytes(key) + utf8Bytes(pairValue)
    pairs.push([key, pairValue])
  }
  return bytes > MAX_STATE_BYTES ? undefined : pairs
}

function isViewName(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && [...value].length <= MAX_NAME && !CONTROL.test(value)
}

export function isViewId(value: unknown): value is string {
  return typeof value === 'string' && VIEW_ID.test(value)
}

/** One `view` answer, or `undefined` when it breaks the schema. */
export function readView(value: unknown): SavedView | undefined {
  if (!isRecord(value) || Object.keys(value).some((key) => !['id', 'name', 'default', 'state'].includes(key))) {
    return undefined
  }
  const state = readViewState(value.state)
  if (!isViewId(value.id) || !isViewName(value.name) || typeof value.default !== 'boolean' || state === undefined) {
    return undefined
  }
  return { id: value.id, name: value.name, default: value.default, state }
}

/** A `viewList` answer (broken entries refuse the whole list). */
export function readViewList(value: unknown): SavedView[] | undefined {
  if (!isRecord(value) || !Array.isArray(value.items) || value.items.length > 50) {
    return undefined
  }
  const views: SavedView[] = []
  for (const item of value.items) {
    const view = readView(item)
    if (view === undefined) {
      return undefined
    }
    views.push(view)
  }
  return views
}

/** A `viewSaveResponse`: the view, and `meta` for the D44 notice of dropped pairs. */
export function readViewSaveResponse(value: unknown): { view: SavedView; meta?: unknown } | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const view = readView(value.view)
  return view === undefined ? undefined : { view, meta: value.meta }
}

/** The table's views control, or `undefined` when `views` is absent or broken (no menu at all). */
export function readViews(table: Pick<Table, 'views'>): ViewsControl | undefined {
  const value: unknown = table.views
  if (!isRecord(value)) {
    return undefined
  }
  const max = typeof value.max === 'number' && Number.isSafeInteger(value.max) && value.max >= 1 && value.max <= 50 ? value.max : DEFAULT_MAX
  const control: ViewsControl = { max }
  if (value.defaultState !== undefined) {
    const state = readViewState(value.defaultState)
    if (state !== undefined && state.length > 0) {
      control.defaultState = state
    }
  }
  return control
}

/** `GET`/`POST {endpoint}/views`. */
export function viewsTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'views')
}

/** `GET`/`PUT`/`DELETE {endpoint}/views/{id}` for an opaque view id. */
export function viewTarget(endpoint: unknown, id: unknown): string | undefined {
  return isViewId(id) ? computedTarget(endpoint, 'views', id) : undefined
}

/**
 * The pairs a save sends: the table's current query (what the controls
 * offer, so a masked or hidden column never appears), without `page`. The
 * server keeps only what is valid and lists the rest in `meta.ignored`.
 */
export function viewStateOf(query: TableQuery, controls: TableControls): ViewPair[] {
  return queryPairs(query, controls).filter(([key]) => key !== 'page')
}

/** A name as the server compares it: Unicode White_Space trimmed at both ends. */
export function trimName(name: string): string {
  return name.replace(/^[\p{White_Space}]+|[\p{White_Space}]+$/gu, '')
}

/** Whether a typed name can be sent (1 to 60 code points after the trim, no control character). */
export function isSendableName(name: string): boolean {
  const trimmed = trimName(name)
  return trimmed !== '' && [...trimmed].length <= MAX_NAME && !CONTROL.test(trimmed)
}

function setFilter(filters: Record<string, unknown>, key: string, value: string): void {
  const match = /^filter\[([^[\]]+)\](?:\[([^[\]]*)\])?$/.exec(key)
  if (!match) {
    return
  }
  const name = match[1]!
  const part = match[2]
  if (part === undefined) {
    filters[name] = value
  } else if (part === '') {
    const list = Array.isArray(filters[name]) ? (filters[name] as string[]) : []
    filters[name] = [...list, value]
  } else if (part === 'from' || part === 'to') {
    const range = isRecord(filters[name]) ? (filters[name] as Record<string, string>) : {}
    filters[name] = { from: range.from ?? '', to: range.to ?? '', [part]: value }
  }
}

/**
 * The table query a view state stands for, on page 1: read as the server's
 * applied `meta` would be, so only what the controls offer is kept (the
 * server already reduced the state; anything else could not be sent anyway).
 * A filter with a `default` that the state does not name keeps its default
 * (the server applies it), and one the state sends blank is `cleared`.
 */
export function queryFromViewState(state: readonly ViewPair[], controls: TableControls): TableQuery {
  const meta: Record<string, unknown> = { page: 1 }
  // No prototype: a state key such as `filter[__proto__][]` stays an ordinary own key.
  const fields: Record<string, string> = Object.create(null) as Record<string, string>
  const filters: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  let term: string | undefined
  let strict = false
  for (const [key, value] of state) {
    if (key === 'perPage') {
      const size = Number(value)
      if (/^[1-9][0-9]{0,5}$/.test(value)) {
        meta.perPage = size
      }
    } else if (key === 'sort') {
      meta.sort = value
    } else if (key === 'search') {
      term = value
    } else if (key === 'strict') {
      strict = value === '1' || value === 'true'
    } else if (key.startsWith('search[')) {
      const field = /^search\[([^[\]]+)\]$/.exec(key)?.[1]
      if (field !== undefined) {
        fields[field] = value
      }
    } else {
      setFilter(filters, key, value)
    }
  }
  meta.search = { term: term ?? '', fields, strict }
  meta.filters = filters
  const query = queryFromMeta(meta, controls)
  const named = new Set(state.map(([key]) => /^filter\[([^[\]]+)\]/.exec(key)?.[1]).filter((name): name is string => name !== undefined))
  for (const control of controls.filters) {
    if (control.defaultInput !== undefined && !named.has(control.name)) {
      query.filters[control.name] = control.defaultInput
      query.cleared = query.cleared.filter((name) => name !== control.name)
    }
  }
  return query
}
