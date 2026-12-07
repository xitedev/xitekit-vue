import { badgeColor, cellView, cssClass, isIconToken, type BadgeColor, type CellLabels } from '../dashboard/cells'
import { commandIcon } from '../icons/defaults'
import { formatMoney } from '../dashboard/format'
import { inlinePlainText } from '../security/inline'
import { computedTarget, isSafeKey } from '../security/href'
import { isMasked } from '../security/masked'
import type { Column, Field, Row, Table } from '../spec'
import { E164, NON_GEOGRAPHIC_E164, internationalNumber, type PhoneValue } from '../form/phone'
import { IMPLICIT_CONFIRM, isCommandKey, readConfirm, type CommandConfirm } from './commands'

/**
 * Selection, bulk runs, reorder and reveal (§3, §6a.5, §8.3, D25, D34):
 * the targets the renderer computes and the answers it accepts. Pure
 * functions; the composables next to this file make the calls.
 *
 * Every target is `endpoint + "/" + suffix` built by `computedTarget`, so it
 * is checked as a whole (`localHref`) after it is built; a bad endpoint, key
 * or run id builds nothing. Every answer is read against its schema and a
 * broken one is refused whole (never half-applied).
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOnly(value: JsonRecord, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key))
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

// ---- targets (D25) ----------------------------------------------------------

/** `POST {endpoint}/selection`. */
export function selectionTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'selection')
}

/** `POST {endpoint}/reveal`. */
export function revealTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'reveal')
}

/** `POST {endpoint}/reorder`. */
export function reorderTarget(endpoint: unknown): string | undefined {
  return computedTarget(endpoint, 'reorder')
}

/** `POST {endpoint}/actions/{key}` for a bulk command key. */
export function bulkTarget(endpoint: unknown, key: unknown): string | undefined {
  return isCommandKey(key) ? computedTarget(endpoint, 'actions', key) : undefined
}

/** `command.schema.json#/$defs/runStarted/properties/runId`. */
const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/

/** `GET {endpoint}/actions/runs/{runId}`. */
export function runTarget(endpoint: unknown, runId: unknown): string | undefined {
  return typeof runId === 'string' && RUN_ID.test(runId) ? computedTarget(endpoint, 'actions', 'runs', runId) : undefined
}

// ---- selection (selection.schema.json) ---------------------------------------

/** `common.schema.json#/$defs/lockedState`: returned to the server unchanged. */
export interface LockedState {
  token: string
  expiresAt?: string
}

const TOKEN = /^[A-Za-z0-9._~-]+$/

export function readLockedState(value: unknown): LockedState | undefined {
  if (!isRecord(value) || !hasOnly(value, ['token', 'expiresAt'])) {
    return undefined
  }
  const { token, expiresAt } = value
  if (typeof token !== 'string' || token.length < 16 || token.length > 1024 || !TOKEN.test(token)) {
    return undefined
  }
  if (expiresAt !== undefined && (typeof expiresAt !== 'string' || expiresAt.length > 64)) {
    return undefined
  }
  return expiresAt === undefined ? { token } : { token, expiresAt }
}

/** The server's selection: `meta.selection` and the answer of `POST {endpoint}/selection`. */
export interface SelectionState {
  count: number
  showSelected: boolean
  state?: LockedState
}

export function readSelection(value: unknown): SelectionState | undefined {
  if (!isRecord(value) || !hasOnly(value, ['count', 'showSelected', 'state'])) {
    return undefined
  }
  if (!count(value.count) || typeof value.showSelected !== 'boolean') {
    return undefined
  }
  const out: SelectionState = { count: value.count, showSelected: value.showSelected }
  if (value.state !== undefined) {
    const state = readLockedState(value.state)
    if (state === undefined) {
      return undefined
    }
    out.state = state
  }
  return out
}

export type SelectionRequest =
  | { op: 'add' | 'remove'; keys: (string | number)[] }
  | { op: 'all' | 'clear' | 'toggleShowSelected' }

/** At most 1000 keys per call (`selection.schema.json#/$defs/request`). */
export const MAX_SELECTION_KEYS = 1000

/** A selection request with spec keys only, or `undefined` (nothing to send). */
export function selectionRequest(op: SelectionRequest['op'], keys: readonly unknown[] = []): SelectionRequest | undefined {
  if (op !== 'add' && op !== 'remove') {
    return { op }
  }
  const safe = keys.filter(isSafeKey)
  if (safe.length === 0 || safe.length !== keys.length || safe.length > MAX_SELECTION_KEYS) {
    return undefined
  }
  return { op, keys: safe }
}

// ---- bulk commands (table.actions) -------------------------------------------

/** A bulk command the renderer can run (`scope: "bulk"`, `kind: "action"`). */
export interface BulkCommand {
  key: string
  title: string
  icon?: string
  color?: BadgeColor
  confirm?: CommandConfirm
  /** Parameters asked before the run (`fields`), as form fields. */
  fields: Field[]
  /** `backgroundOnly`: the run is always sent with `background: true`. */
  background: boolean
  /** D82: progress is also pushed on `private-xk.run.{runId}`. */
  realtime?: boolean
  /** Inline text (§8.2) shown above the fields. */
  description?: string
  /** `description` as plain text, for the button's `title`. */
  tooltip?: string
  /** Width of the fields dialog on a 12-column grid. */
  size?: number
  /** Server `class` (`cssClass`) of the command's button. */
  className?: string
}

const BULK_PROPERTIES = [
  'key',
  'scope',
  'kind',
  'title',
  'icon',
  'description',
  'color',
  'class',
  'confirm',
  'fields',
  'size',
  'backgroundOnly',
  'realtime',
] as const

const COLOR = /^[a-z][a-z0-9-]*$/
const CSS_CLASS = /^[^<>"'`]*$/
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

function isFieldShape(value: unknown): value is Field {
  return isRecord(value) && typeof value.type === 'string' && typeof value.name === 'string' && NAME.test(value.name) && value.name.length <= 128
}

/**
 * One entry of `table.actions`, or `undefined` when it is not rendered:
 * anything but a valid `scope: "bulk"`, `kind: "action"` command (no `href`,
 * `target` or `modal` on a bulk command), a broken `confirm`, or `fields`
 * that are not a list of fields with unique names. Whether each field type
 * can be rendered is the caller's check (the registry).
 */
export function readBulkCommand(value: unknown): BulkCommand | undefined {
  if (!isRecord(value) || !hasOnly(value, BULK_PROPERTIES)) {
    return undefined
  }
  if (!isCommandKey(value.key) || value.scope !== 'bulk' || value.kind !== 'action') {
    return undefined
  }
  if (typeof value.title !== 'string' || value.title.length > 4000 || value.title.trim() === '') {
    return undefined
  }
  if (value.icon !== undefined && !isIconToken(value.icon)) {
    return undefined
  }
  if (value.color !== undefined && (typeof value.color !== 'string' || value.color.length > 32 || !COLOR.test(value.color))) {
    return undefined
  }
  if (value.class !== undefined && (typeof value.class !== 'string' || value.class.length > 512 || !CSS_CLASS.test(value.class))) {
    return undefined
  }
  if (value.description !== undefined && (typeof value.description !== 'string' || value.description.length > 4000)) {
    return undefined
  }
  if (value.size !== undefined && !(typeof value.size === 'number' && Number.isInteger(value.size) && value.size >= 1 && value.size <= 12)) {
    return undefined
  }
  for (const flag of ['backgroundOnly', 'realtime'] as const) {
    if (value[flag] !== undefined && typeof value[flag] !== 'boolean') {
      return undefined
    }
  }
  let fields: Field[] = []
  if (value.fields !== undefined) {
    if (!Array.isArray(value.fields) || !value.fields.every(isFieldShape)) {
      return undefined
    }
    const names = value.fields.map((field) => field.name)
    if (new Set(names).size !== names.length) {
      return undefined
    }
    fields = value.fields
  }
  const confirm = readConfirm(value.confirm)
  if (confirm === null) {
    return undefined
  }
  const command: BulkCommand = { key: value.key, title: value.title, fields, background: value.backgroundOnly === true }
  if (value.realtime === true) {
    command.realtime = true
  }
  const icon = typeof value.icon === 'string' ? value.icon : commandIcon(value.key)
  if (icon !== undefined) {
    command.icon = icon
  }
  if (typeof value.color === 'string') {
    command.color = badgeColor(value.color)
  }
  if (confirm) {
    command.confirm = confirm
  } else if (confirm === undefined && fields.length === 0) {
    // D87: a one-click bulk action asks first; one with fields is confirmed by its fields step.
    command.confirm = IMPLICIT_CONFIRM
  }
  if (typeof value.description === 'string' && value.description !== '') {
    command.description = value.description
    command.tooltip = inlinePlainText(value.description) || undefined
  }
  if (typeof value.size === 'number') {
    command.size = value.size
  }
  const className = cssClass(value.class)
  if (className !== undefined) {
    command.className = className
  }
  return command
}

/** The bulk commands of a table: valid ones, first of each key, minus `can[key] === false`. */
export function bulkCommands(table: Pick<Table, 'actions' | 'can'>): BulkCommand[] {
  const can = isRecord(table.can) ? table.can : {}
  const out: BulkCommand[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(table.actions) ? table.actions : []) {
    const command = readBulkCommand(item)
    if (!command || seen.has(command.key)) {
      continue
    }
    seen.add(command.key)
    if (Object.prototype.hasOwnProperty.call(can, command.key) && can[command.key] === false) {
      continue
    }
    out.push(command)
  }
  return out
}

/** `command.schema.json#/$defs/runProgress`. */
export interface RunProgress {
  done: number
  total: number
  failed: number
  finished: boolean
}

export function readRunProgress(value: unknown): RunProgress | undefined {
  if (!isRecord(value) || !hasOnly(value, ['done', 'total', 'failed', 'finished'])) {
    return undefined
  }
  if (!count(value.done) || !count(value.total) || !count(value.failed) || typeof value.finished !== 'boolean') {
    return undefined
  }
  return { done: value.done, total: value.total, failed: value.failed, finished: value.finished }
}

/** `command.schema.json#/$defs/runStarted`. */
export function readRunStarted(value: unknown): { runId: string; progress?: RunProgress } | undefined {
  if (!isRecord(value) || !hasOnly(value, ['runId', 'progress'])) {
    return undefined
  }
  if (typeof value.runId !== 'string' || !RUN_ID.test(value.runId)) {
    return undefined
  }
  if (value.progress === undefined) {
    return { runId: value.runId }
  }
  const progress = readRunProgress(value.progress)
  return progress === undefined ? undefined : { runId: value.runId, progress }
}

// ---- reorder (D34) -----------------------------------------------------------

export type ReorderRequest = { op: 'up' | 'down'; key: string | number } | { op: 'order'; keys: (string | number)[] }

/** At most 500 keys in an `order` request (D68). */
export const MAX_REORDER_KEYS = 500

/** A reorder request with spec keys only (`order`: 2 to 500 unique keys), or `undefined`. */
export function reorderRequest(op: 'up' | 'down' | 'order', keys: readonly unknown[]): ReorderRequest | undefined {
  if (!keys.every(isSafeKey)) {
    return undefined
  }
  const safe = keys as (string | number)[]
  if (op === 'order') {
    // D112 item 6: a row is named once by `String(key)`, so `1` and `"1"` are the same row.
    const unique = new Set(safe.map((key) => String(key)))
    return safe.length >= 2 && safe.length <= MAX_REORDER_KEYS && unique.size === safe.length ? { op, keys: [...safe] } : undefined
  }
  return safe.length === 1 ? { op, key: safe[0]! } : undefined
}

/** Rows moved from `from` to `to` (a copy; the input is not changed). */
export function moveRow<T>(rows: readonly T[], from: number, to: number): T[] {
  const out = [...rows]
  if (from < 0 || from >= out.length || to < 0 || to >= out.length || from === to) {
    return out
  }
  const [row] = out.splice(from, 1)
  out.splice(to, 0, row!)
  return out
}

// ---- reveal (§6a.5, reveal.schema.json) ----------------------------------------

/** Columns whose masked cells may be revealed: `masked` and `revealable: true`. */
export function isRevealable(column: Partial<Column>): boolean {
  const record = column as JsonRecord
  return isMasked(record.masked) && record.revealable === true
}

const AMOUNT = /^(?!-0(\.0+)?$)-?(0|[1-9][0-9]*)(\.[0-9]+)?$/

export type RevealedValue = string | number | boolean | null | { amount: string; currency: string } | PhoneValue

/**
 * The `value` of a reveal answer (`{value}` and nothing else): a scalar, a
 * money or a phone wire value. `undefined` for anything else, so a broken
 * answer never shows.
 */
export function readRevealResponse(body: unknown): { value: RevealedValue } | undefined {
  if (!isRecord(body) || !hasOnly(body, ['value']) || !Object.prototype.hasOwnProperty.call(body, 'value')) {
    return undefined
  }
  const value = body.value
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return { value }
  }
  // D68: a revealed number is a safe integer; a fraction is a decimal string.
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) ? { value } : undefined
  }
  if (!isRecord(value)) {
    return undefined
  }
  if (hasOnly(value, ['amount', 'currency']) && typeof value.amount === 'string' && value.amount.length <= 40 && AMOUNT.test(value.amount) && typeof value.currency === 'string' && /^[A-Z]{3}$/.test(value.currency)) {
    return { value: { amount: value.amount, currency: value.currency } }
  }
  if (hasOnly(value, ['number', 'country']) && typeof value.number === 'string') {
    if (typeof value.country === 'string' && /^[A-Z]{2}$/.test(value.country) && E164.test(value.number)) {
      return { value: { number: value.number, country: value.country } }
    }
    // D114: a non-geographic number an opted-in field stored.
    if (value.country === null && NON_GEOGRAPHIC_E164.test(value.number)) {
      return { value: { number: value.number, country: null } }
    }
  }
  return undefined
}

/** Identity of one cell for the reveal state: the row key with its type, and the column. */
export function revealId(rowKey: string | number, column: string): string {
  return JSON.stringify([typeof rowKey, String(rowKey), column])
}

/** Selection identity of a row key (a number and its string are different keys). */
export function keyId(key: string | number): string {
  return `${typeof key}:${String(key)}`
}

/** Whether a row may be selected: a spec key, and `selectable` not `false`. */
export function isSelectableRow(row: Row | unknown): row is Row {
  return isRecord(row) && isSafeKey(row.key) && row.selectable !== false
}

/**
 * Display text of a revealed value: money in the locale's currency format
 * (formatted from the amount string, else `amount currency`), a phone in
 * international form, any other value formatted by the column `format` like an
 * unmasked cell (plain text, rendered escaped).
 */
export function revealedText(column: Partial<Column>, value: RevealedValue, locale: string, labels: CellLabels): string {
  if (isRecord(value)) {
    if ('amount' in value) {
      const { amount, currency } = value as { amount: string; currency: string }
      try {
        // The amount string goes to Intl as a string: no binary float (D68).
        return formatMoney(amount, currency, locale)
      } catch {
        // An unknown currency or locale: the plain form below.
      }
      return `${amount} ${currency}`
    }
    return internationalNumber(value as PhoneValue)
  }
  const format = (column as JsonRecord).format
  const plain = { type: 'text', name: typeof column.name === 'string' ? column.name : 'value', format } as unknown as Column
  return cellView(plain, { v: value } as never, locale, labels).text
}
