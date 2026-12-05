import type { JsonObject, MockItem, MockTable } from './mock-tables'

/**
 * Selection, bulk runs, reorder and reveal for the mock table pages (§3,
 * §6a.5, §8.3, D34), kept in memory per table id (one actor: the
 * playground). Synthetic data only. Each call is checked the way a backend
 * would: a body outside the request schema is 422, a key that is not a row
 * of the table is 404, and every 13th row is 403 (reveal, reorder), so the
 * renderer's error paths can be tried.
 *
 * - `POST {endpoint}/selection` `{op, keys?}` answers `{count, showSelected, state}`;
 *   `all` selects every row of the table (the mock keeps no filter state);
 *   `meta.selection` of every answer carries the same state, and
 *   `showSelected` narrows the rows to the selected ones.
 * - `POST {endpoint}/actions/{key}` `{fields, background?, state?}` needs a
 *   non-empty selection (else 422) and valid fields; it answers
 *   `202 {runId}`. `GET {endpoint}/actions/runs/{runId}` reports 5 more rows
 *   done per second; every 13th selected row counts as failed.
 * - `POST {endpoint}/reorder` `{op: "up" | "down", key}` or `{op: "order", keys}`
 *   swaps or reassigns `position` values and answers 204.
 * - `POST {endpoint}/reveal` `{key, column}` answers `{value}` for the
 *   `revealable` columns (a synthetic phone number).
 */

type Answer = { status: number; body?: unknown }

type Selection = { mode: 'keys' | 'all'; keys: Set<number>; showSelected: boolean }
type Run = { total: number; failed: number; startedAt: number }

const selections = new Map<string, Selection>()
const runs = new Map<string, Run>()
let runCounter = 0

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isKey(value: unknown): value is number | string {
  return (typeof value === 'number' && Number.isSafeInteger(value)) || (typeof value === 'string' && value.length >= 1 && value.length <= 191)
}

function invalid(field: string, message: string): Answer {
  return { status: 422, body: { message: 'The given data was invalid.', errors: { [field]: [message] } } }
}

function tableId(table: MockTable): string {
  return String(table.schema.id)
}

function selectionOf(table: MockTable): Selection {
  const id = tableId(table)
  let selection = selections.get(id)
  if (!selection) {
    selection = { mode: 'keys', keys: new Set(), showSelected: false }
    selections.set(id, selection)
  }
  return selection
}

function isSelected(selection: Selection, key: number): boolean {
  return selection.mode === 'all' ? !selection.keys.has(key) : selection.keys.has(key)
}

function selectedItems(table: MockTable): MockItem[] {
  const selection = selectionOf(table)
  return table.items.filter((item) => isSelected(selection, item.key))
}

/** `selection.schema.json` for the table, with a synthetic locked-state token. */
export function selectionState(table: MockTable): JsonObject {
  const selection = selectionOf(table)
  const count = selectedItems(table).length
  return { count, showSelected: selection.showSelected, state: { token: `mock-selection-${tableId(table).replace(/[^A-Za-z0-9._~-]/g, '-')}-${count}` } }
}

/** The table as a query sees it: only the selected rows while `showSelected` is on. */
export function selectionView(table: MockTable): MockTable {
  if (table.schema.selectable !== true || !selectionOf(table).showSelected) {
    return table
  }
  const selection = selectionOf(table)
  return { ...table, items: table.items.filter((item) => isSelected(selection, item.key)) }
}

/** `meta.selection` on the answer of a selectable table. */
export function withSelectionMeta(table: MockTable, data: JsonObject): JsonObject {
  if (table.schema.selectable !== true || !isRecord(data.meta)) {
    return data
  }
  return { ...data, meta: { ...data.meta, selection: selectionState(table) } }
}

function findItem(table: MockTable, key: unknown): MockItem | undefined {
  return table.items.find((item) => item.key === key)
}

function handleSelection(table: MockTable, body: unknown): Answer {
  if (table.schema.selectable !== true) {
    return { status: 404, body: { message: 'Not Found' } }
  }
  if (!isRecord(body) || Object.keys(body).some((key) => key !== 'op' && key !== 'keys')) {
    return invalid('op', 'The request is invalid.')
  }
  const selection = selectionOf(table)
  const { op, keys } = body
  if (op === 'add' || op === 'remove') {
    if (!Array.isArray(keys) || keys.length === 0 || keys.length > 1000 || !keys.every(isKey)) {
      return invalid('keys', 'The keys are invalid.')
    }
    for (const key of keys) {
      // Keys outside the table are dropped, as §8.3.1 says.
      const item = findItem(table, key)
      if (!item) {
        continue
      }
      const listed = selection.mode === 'all' ? op === 'remove' : op === 'add'
      if (listed) {
        selection.keys.add(item.key)
      } else {
        selection.keys.delete(item.key)
      }
    }
  } else if (op === 'all' || op === 'clear' || op === 'toggleShowSelected') {
    if (keys !== undefined) {
      return invalid('keys', 'This operation takes no keys.')
    }
    if (op === 'all') {
      selection.mode = 'all'
      selection.keys.clear()
    } else if (op === 'clear') {
      selection.mode = 'keys'
      selection.keys.clear()
      selection.showSelected = false
    } else {
      selection.showSelected = !selection.showSelected
    }
  } else {
    return invalid('op', 'The operation is invalid.')
  }
  if (selectedItems(table).length === 0) {
    selection.mode = 'keys'
    selection.keys.clear()
  }
  return { status: 200, body: selectionState(table) }
}

function bulkCommand(table: MockTable, key: string): JsonObject | undefined {
  const actions = Array.isArray(table.schema.actions) ? (table.schema.actions as JsonObject[]) : []
  return actions.find((action) => action.key === key)
}

function handleRun(table: MockTable, key: string, body: unknown): Answer {
  const command = bulkCommand(table, key)
  if (!command || table.schema.selectable !== true) {
    return { status: 404, body: { message: 'Not Found' } }
  }
  if (!isRecord(body) || !isRecord(body.fields) || Object.keys(body).some((name) => !['fields', 'background', 'state'].includes(name))) {
    return invalid('fields', 'The request is invalid.')
  }
  const selected = selectedItems(table)
  if (selected.length === 0) {
    return invalid('selection', 'Select at least one row.')
  }
  for (const field of Array.isArray(command.fields) ? (command.fields as JsonObject[]) : []) {
    const value = body.fields[String(field.name)]
    if (field.required === true && (typeof value !== 'string' || value.trim() === '')) {
      return invalid(String(field.name), `${String(field.label ?? field.name)} is required.`)
    }
    if (typeof value === 'string' && value.length > 40) {
      return invalid(String(field.name), `${String(field.label ?? field.name)} is too long (at most 40 characters).`)
    }
  }
  runCounter += 1
  const runId = `run-${Date.now().toString(36)}-${runCounter}`
  runs.set(runId, { total: selected.length, failed: selected.filter((item) => item.key % 13 === 0).length, startedAt: Date.now() })
  return { status: 202, body: { runId } }
}

function handleRunProgress(runId: string): Answer {
  const run = runs.get(runId)
  if (!run) {
    return { status: 404, body: { message: 'Not Found' } }
  }
  const done = Math.min(run.total, Math.floor(((Date.now() - run.startedAt) / 1000) * 5))
  const finished = done >= run.total
  return { status: 200, body: { done, total: run.total, failed: finished ? run.failed : 0, finished } }
}

function ordered(table: MockTable): MockItem[] {
  return [...table.items].sort((a, b) => Number(a.values.position) - Number(b.values.position) || a.key - b.key)
}

function setPosition(item: MockItem, position: number): void {
  item.values.position = position
}

function handleReorder(table: MockTable, body: unknown): Answer {
  if (table.schema.sortableRows !== true) {
    return { status: 404, body: { message: 'Not Found' } }
  }
  if (!isRecord(body)) {
    return invalid('op', 'The request is invalid.')
  }
  if ((body.op === 'up' || body.op === 'down') && Object.keys(body).every((key) => key === 'op' || key === 'key')) {
    const item = findItem(table, body.key)
    if (!item) {
      return { status: 404, body: { message: 'Not Found' } }
    }
    if (item.key % 13 === 0) {
      return { status: 403, body: { message: 'This action is unauthorized.' } }
    }
    const list = ordered(table)
    const index = list.indexOf(item)
    const other = list[body.op === 'up' ? index - 1 : index + 1]
    if (other) {
      const position = Number(item.values.position)
      setPosition(item, Number(other.values.position))
      setPosition(other, position)
    }
    return { status: 204 }
  }
  if (body.op === 'order' && Object.keys(body).every((key) => key === 'op' || key === 'keys')) {
    const keys = body.keys
    if (!Array.isArray(keys) || keys.length < 2 || new Set(keys).size !== keys.length || !keys.every(isKey)) {
      return invalid('keys', 'The keys are invalid.')
    }
    const items = keys.map((key) => findItem(table, key))
    if (items.some((item) => item === undefined)) {
      return { status: 404, body: { message: 'Not Found' } }
    }
    if (items.some((item) => item!.key % 13 === 0)) {
      return { status: 403, body: { message: 'This action is unauthorized.' } }
    }
    const positions = items.map((item) => Number(item!.values.position)).sort((a, b) => a - b)
    items.forEach((item, index) => setPosition(item!, positions[index]!))
    return { status: 204 }
  }
  return invalid('op', 'The request is invalid.')
}

/** The raw value behind a masked phone cell: synthetic, ending in the digits of its mask. */
export function rawPhone(item: MockItem): string {
  const mask = (item.row.cells as Record<string, { v?: unknown }> | undefined)?.phone?.v
  const tail = typeof mask === 'string' ? mask.replace(/\D/g, '').slice(-4).padStart(4, '0') : '0000'
  return `+380501${String(item.key % 1000).padStart(3, '0')}${tail}`.slice(0, 16)
}

function handleReveal(table: MockTable, body: unknown): Answer {
  if (!isRecord(body) || Object.keys(body).some((key) => key !== 'key' && key !== 'column') || !isKey(body.key) || typeof body.column !== 'string') {
    return invalid('key', 'The request is invalid.')
  }
  const column = (table.schema.columns as JsonObject[]).find((entry) => entry.name === body.column)
  const item = findItem(table, body.key)
  if (!column || column.revealable !== true || !item) {
    return { status: 404, body: { message: 'Not Found' } }
  }
  if (item.key % 13 === 0) {
    return { status: 403, body: { message: 'This action is unauthorized.' } }
  }
  return { status: 200, body: { value: { number: rawPhone(item), country: 'UA' } } }
}

/**
 * The selection, bulk, reorder and reveal calls of the table pages, or
 * `undefined` when `path` is none of them.
 */
export function handleTableExtras(tables: readonly MockTable[], method: string, path: string, body: unknown): Answer | undefined {
  for (const table of tables) {
    const endpoint = String(table.schema.endpoint)
    if (!path.startsWith(`${endpoint}/`)) {
      continue
    }
    const rest = path.slice(endpoint.length + 1)
    const run = /^actions\/runs\/([A-Za-z0-9_-]{1,64})$/.exec(rest)
    if (run) {
      return method === 'GET' ? handleRunProgress(run[1]!) : { status: 405, body: { message: 'Method Not Allowed' } }
    }
    if (method !== 'POST') {
      continue
    }
    const action = /^actions\/([a-z][a-zA-Z0-9_-]*)$/.exec(rest)
    if (action) {
      return handleRun(table, action[1]!, body)
    }
    switch (rest) {
      case 'selection':
        return handleSelection(table, body)
      case 'reorder':
        return handleReorder(table, body)
      case 'reveal':
        return handleReveal(table, body)
      default:
    }
  }
  return undefined
}

/** Clears every selection and run (tests). */
export function resetTableExtras(): void {
  selections.clear()
  runs.clear()
}
