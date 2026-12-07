import { isSafeKey } from '../security/href'
import type {
  Column,
  Dashboard,
  DashboardWidget,
  Row,
  Table,
  TableData,
  TableWidgetFeatures,
} from '../spec'

/**
 * Dashboard page model (`kind: "dashboard"`, D14): grid sizing and the
 * shape checks the renderer applies before it renders a widget. The server
 * has validated the payload; the renderer does not trust that and never
 * renders, fetches or builds a URL from a value that breaks the contract.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `common.schema.json#/$defs/identifier`. */
const IDENTIFIER = /^[a-z0-9][a-z0-9_.-]*$/

export function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 191 && IDENTIFIER.test(value)
}

export function isDashboardSchema(value: unknown): value is Dashboard {
  return isRecord(value) && value.kind === 'dashboard' && Array.isArray(value.widgets)
}

/** Number of grid columns: `grid.cols` (1–12), 12 without `grid`. */
export function gridCols(dashboard: Pick<Dashboard, 'grid'>): number {
  const cols = dashboard.grid?.cols
  return typeof cols === 'number' && Number.isInteger(cols) && cols >= 1 && cols <= 12 ? cols : 12
}

/**
 * Columns a widget covers, measured in `cols`: its `span`, clamped to
 * `1..cols`. Without `span` (D62, D119): a stat, list or progress covers `ceil(cols / 4)` (3 of 12,
 * 2 of 5 to 8, 1 of 1 to 4), any other widget the full row.
 */
export function widgetSpan(widget: { type?: unknown; span?: unknown }, cols: number): number {
  const span = widget.span
  if (typeof span === 'number' && Number.isInteger(span) && span >= 1) {
    return Math.min(span, cols)
  }
  return Math.max(1, widget.type === 'stat' || widget.type === 'list' || widget.type === 'progress' ? Math.ceil(cols / 4) : cols)
}

// Tailwind needs literal class names. Narrow screens get one column; from
// `lg` up the page grid has `cols` columns.
const GRID_COLS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
  7: 'lg:grid-cols-7',
  8: 'lg:grid-cols-8',
  9: 'lg:grid-cols-9',
  10: 'lg:grid-cols-10',
  11: 'lg:grid-cols-11',
  12: 'lg:grid-cols-12',
}

const COL_SPANS: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  8: 'lg:col-span-8',
  9: 'lg:col-span-9',
  10: 'lg:col-span-10',
  11: 'lg:col-span-11',
  12: 'lg:col-span-12',
}

export function gridClass(cols: number): string {
  return GRID_COLS[cols] ?? GRID_COLS[12]!
}

export function spanClass(span: number): string {
  return COL_SPANS[span] ?? COL_SPANS[12]!
}

/**
 * Column types that need interaction: `actions` (only a top-level column of
 * the table view, shown when a row command can be shown), `checkbox` and
 * `drag_handle` (selection and reorder, added by the table view itself).
 */
const INTERACTIVE_COLUMNS = new Set(['actions', 'checkbox', 'drag_handle'])

function isColumn(value: unknown): value is Column {
  return isRecord(value) && typeof value.name === 'string' && value.name.length > 0 && typeof value.type === 'string'
}

/** Columns without interaction: every column except actions, checkboxes and drag handles. */
export function readonlyColumns(table: Table): Column[] {
  return table.columns.filter((column) => !INTERACTIVE_COLUMNS.has(column.type))
}

/**
 * A table schema the renderer can show: `kind: "table"`, an identifier
 * `id`, a string `endpoint`, and at least one column with a name and type,
 * cell names unique (D112 item 9).
 */
export function isTableSchema(value: unknown): value is Table {
  return (
    isRecord(value) &&
    value.kind === 'table' &&
    isIdentifier(value.id) &&
    typeof value.endpoint === 'string' &&
    Array.isArray(value.columns) &&
    value.columns.length > 0 &&
    value.columns.every(isColumn) &&
    uniqueCellNames(value.columns as Column[])
  )
}

/**
 * D112 item 9: a table's cell names (its columns, with the children of a
 * stack in place of the stack) are unique; with a repeat the renderer
 * cannot tell which cell a value belongs to, so the table is not shown.
 */
export function uniqueCellNames(columns: readonly Column[]): boolean {
  const seen = new Set<string>()
  for (const column of columns) {
    const children = (column as { columns?: unknown }).columns
    const names = column.type === 'stack' && Array.isArray(children)
      ? children.map((child) => (isRecord(child) ? child.name : undefined))
      : [column.name]
    for (const name of names) {
      if (typeof name === 'string') {
        if (seen.has(name)) {
          return false
        }
        seen.add(name)
      }
    }
  }
  return true
}

/**
 * A row the renderer may show. Its `key` must be a spec key the client may
 * put into a URL (`isSafeKey`: a safe integer, or a string that is not `.`
 * or `..` and has no `/` or `\`); a row with any other key makes the data
 * invalid, so no URL is ever built from it later (row links, commands).
 */
export function isRow(value: unknown): value is Row {
  return (
    isRecord(value) &&
    isSafeKey(value.key) &&
    isRecord(value.cells) &&
    Object.values(value.cells).every((cell) => cell === undefined || isRecord(cell))
  )
}

/** Table data the renderer can show: `rows` (each `isRow`) and a `meta` object. */
export function isTableData(value: unknown): value is TableData {
  return isRecord(value) && Array.isArray(value.rows) && value.rows.every(isRow) && isRecord(value.meta)
}

/**
 * The body of a lazy widget `GET` (`dashboard.schema.json#/$defs/tableWidgetResponse`):
 * exactly `{table, data}`, both valid. Anything else (an HTML login page,
 * an Inertia page object, extra keys, a bad row key) is not rendered.
 */
export function isTableWidgetResponse(value: unknown): value is { table: Table; data: TableData } {
  return (
    isRecord(value) &&
    isTableSchema(value.table) &&
    isTableData(value.data)
  )
}

/** What the renderer makes of one widget of `widgets`. */
export type WidgetView =
  | { type: 'stat'; widget: Extract<DashboardWidget, { type: 'stat' }> }
  | { type: 'table'; source: 'embedded'; table: Table; data: TableData; features: TableWidgetFeatures }
  | { type: 'table'; source: 'lazy'; url: unknown; features: TableWidgetFeatures }
  /** A table widget that breaks the contract: shown as an error, nothing is fetched. */
  | { type: 'table'; source: 'invalid' }
  /** A chart (D78); `ChartWidget` checks it and shows its error state when it breaks the contract. */
  | { type: 'chart'; widget: unknown }
  /** A list or progress widget (D119); the component checks it and fails closed. */
  | { type: 'list'; widget: Record<string, unknown> }
  | { type: 'progress'; widget: Record<string, unknown> }
  /** A widget type the renderer does not know: the D115 placeholder. */
  | { type: 'unknown'; widgetType: string }

/** Ids a history widget may not have: the page query's own names (D112 item 8). */
export const HISTORY_RESERVED_IDS: ReadonlySet<string> = new Set(['filter', 'search', 'sort', 'page', 'strict'])

function features(value: unknown): TableWidgetFeatures {
  if (!isRecord(value)) {
    return {}
  }
  const out: TableWidgetFeatures = {}
  for (const flag of ['pagination', 'sort', 'filters', 'search', 'selection', 'history', 'reorder'] as const) {
    if (value[flag] === true) {
      out[flag] = true
    }
  }
  return out
}

/**
 * Classifies a widget. A table widget has exactly one source: `table` with
 * `data` (embedded), or `url` (lazy). Both, neither, or `table` without
 * `data` are invalid. A lazy `url` is checked by the loader, before any
 * request.
 */
export function widgetView(widget: unknown): WidgetView {
  if (!isRecord(widget)) {
    return { type: 'unknown', widgetType: '' }
  }
  if (widget.type === 'stat') {
    return { type: 'stat', widget: widget as Extract<DashboardWidget, { type: 'stat' }> }
  }
  if (widget.type === 'table') {
    const hasUrl = 'url' in widget
    const hasTable = 'table' in widget || 'data' in widget
    if (hasUrl && !hasTable) {
      const flags = features(widget.features)
      // D112 item 8: a history widget named like the page query's own keys would collide with them.
      if (flags.history === true && typeof widget.id === 'string' && HISTORY_RESERVED_IDS.has(widget.id)) {
        return { type: 'table', source: 'invalid' }
      }
      return { type: 'table', source: 'lazy', url: widget.url, features: flags }
    }
    if (!hasUrl && isTableSchema(widget.table) && isTableData(widget.data)) {
      // `history` (D72) and `reorder` (D92) are for lazy widgets only: an embedded widget never touches the page URL and has no `url` to re-request.
      const embedded = features(widget.features)
      delete embedded.history
      delete embedded.reorder
      return { type: 'table', source: 'embedded', table: widget.table, data: widget.data, features: embedded }
    }
    return { type: 'table', source: 'invalid' }
  }
  if (widget.type === 'chart') {
    return { type: 'chart', widget }
  }
  if (widget.type === 'list') {
    return { type: 'list', widget }
  }
  if (widget.type === 'progress') {
    return { type: 'progress', widget }
  }
  return { type: 'unknown', widgetType: typeof widget.type === 'string' ? widget.type : '' }
}
