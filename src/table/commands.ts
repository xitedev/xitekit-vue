import { inlinePlainText } from '../security/inline'
import { commandIcon } from '../icons/defaults'
import { badgeColor, cssClass, isIconToken, type BadgeColor } from '../dashboard/cells'
import { computedTarget, isSafeKey, safeLocalHref } from '../security/href'
import { readFormRef, type FormRef } from '../form/modal'
import type { Row, Table } from '../spec'

/**
 * Table commands (`command.schema.json`, §2.3): what the renderer makes of
 * `table.buttons.global`, `table.buttons.row` and each row's `buttons` and
 * `links`. Pure functions; `useTableCommands` runs them.
 *
 * The server has already removed what the actor may not see (hidden = absent,
 * §6a) and lists in `rows[].buttons` the row commands visible for that row.
 * The renderer does not trust either: a command is rendered only when every
 * value it uses passes the contract checks, and a row command only for a row
 * that lists it and has a spec key. Every URL is checked after it is built:
 *
 * - a `link` navigates to the row's `links[key]` or the command `href`, a
 *   `localHref` only (`safeLocalHref`); a link with `confirm` asks first
 *   and navigates only after the confirm button;
 * - a row `action` posts `{rowKey}`, a global `action` `{}` (D39), to
 *   exactly `endpoint + "/buttons/" + encodeURIComponent(key)` (D25,
 *   `buttonTarget`), itself a `localHref`.
 *
 * - a `modal` command opens its form in a dialog (D59, `ModalCommandDialog`):
 *   on a row with `key` = the row key, in the toolbar without one.
 *
 * Bulk commands
 * (`table.actions`) are read by `protocol.ts` and run with the selection.
 * Keys are unique within each scope (D39): the same key may name a row and
 * a global command, and `can.<key>: false` hides both (D43).
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function own(record: JsonRecord, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined
}

/** `command.schema.json#/properties/key`. */
const COMMAND_KEY = /^[a-z][a-zA-Z0-9_-]*$/

export function isCommandKey(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && COMMAND_KEY.test(value)
}

/** `common.schema.json#/$defs/plainText`: at most 4000 characters. */
function plainText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length <= 4000 ? value : undefined
}

/** A `confirm` block (`common.schema.json#/$defs/confirm`), read. Texts are plain text. */
export interface CommandConfirm {
  title?: string
  /** The message; may be empty (the dialog then shows its title only). */
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger: boolean
  /** D87: the default confirmation of a one-click action (no `confirm` sent); texts come from `ui.confirm.run`. */
  implicit?: true
}

/** D87: the default confirmation of an `action` without a form and without `confirm`. */
export const IMPLICIT_CONFIRM: Readonly<CommandConfirm> = Object.freeze({ message: '', danger: false, implicit: true })

/**
 * Reads `confirm`. `undefined` when absent; `false` for `confirm: false`
 * (D87: no dialog); `null` when present but broken (the command is then not
 * rendered: an action or link the server wants confirmed never runs or
 * navigates unconfirmed).
 */
export function readConfirm(value: unknown): CommandConfirm | false | undefined | null {
  if (value === undefined || value === false) {
    return value
  }
  if (typeof value === 'string') {
    return plainText(value) === undefined ? null : { message: value, danger: false }
  }
  if (!isRecord(value)) {
    return null
  }
  const allowed = new Set(['title', 'message', 'confirmLabel', 'cancelLabel', 'danger'])
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    return null
  }
  const message = plainText(value.message)
  if (message === undefined) {
    return null
  }
  const out: CommandConfirm = { message, danger: value.danger === true }
  for (const key of ['title', 'confirmLabel', 'cancelLabel'] as const) {
    if (value[key] === undefined) {
      continue
    }
    const text = plainText(value[key])
    if (text === undefined) {
      return null
    }
    if (text !== '') {
      out[key] = text
    }
  }
  if (value.danger !== undefined && typeof value.danger !== 'boolean') {
    return null
  }
  return out
}

/** A command the renderer can show, read from the schema. */
export interface TableCommand {
  key: string
  kind: 'link' | 'action' | 'modal'
  title: string
  icon?: string
  /** The command's `color` as a Nuxt UI color; absent when the command has none. */
  color?: BadgeColor
  /** `kind: "link"`: the command's own `href`, checked (`localHref`). */
  href?: string
  /** `kind: "link"`: `target: "_blank"` (opened with `noopener noreferrer`, outside Inertia). */
  newTab: boolean
  /** The confirmation to show before the request (`action`), the navigation (`link`) or the dialog (`modal`). */
  confirm?: CommandConfirm
  /** `kind: "modal"`: the form it opens (D59). */
  modal?: FormRef
  /** `description` as plain text (inline markup dropped), the button's tooltip. */
  description?: string
  /** Server `class` (`cssClass`) of the button. */
  className?: string
}

/** The properties of `command.schema.json` (`additionalProperties: false`). */
const COMMAND_PROPERTIES = new Set([
  'key',
  'scope',
  'kind',
  'title',
  'icon',
  'description',
  'color',
  'class',
  'href',
  'target',
  'modal',
  'confirm',
  'fields',
  'size',
  'backgroundOnly',
  'realtime',
])

/** Allowed on `scope: "bulk"` only (the schema's `else` branch sets them to `false`). */
const BULK_ONLY_PROPERTIES = ['fields', 'backgroundOnly', 'realtime'] as const

/** `common.schema.json#/$defs/color`. */
const COLOR = /^[a-z][a-z0-9-]*$/
/** `common.schema.json#/$defs/cssClass`. */
const CSS_CLASS = /^[^<>"'`]*$/

/**
 * The optional properties of a row or global command, each checked against
 * its schema definition (`undefined` = absent, always fine). `href` and
 * `confirm` are read by `readCommand` itself.
 */
const OPTIONAL_CHECKS: Record<string, (value: unknown) => boolean> = {
  icon: isIconToken,
  description: (value) => typeof value === 'string' && value.length <= 4000,
  color: (value) => typeof value === 'string' && value.length <= 32 && COLOR.test(value),
  class: (value) => typeof value === 'string' && value.length <= 512 && CSS_CLASS.test(value),
  target: (value) => value === '_self' || value === '_blank',
  modal: (value) => readFormRef(value) !== undefined,
  size: (value) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12,
}

/**
 * One command of `buttons.global` or `buttons.row`, or `undefined` when it
 * is not rendered. A command is rendered only when it is valid against
 * `command.schema.json` for its scope; anything else is dropped whole:
 *
 * - not an object, or a key the schema does not define
 *   (`additionalProperties: false`; for example an old-style
 *   `action: {method, confirm}` or `global` flag: a confirmation nested
 *   there would otherwise be skipped);
 * - `fields`, `backgroundOnly` or `realtime` (bulk only);
 * - a key outside the pattern, another scope, an empty or over-long title,
 *   or a value of `icon`, `description`, `color`, `class`, `target`,
 *   `modal`, `size` or `href` that breaks its definition (on any kind;
 *   `href` must be a `localHref`);
 * - a global `link` without `href`;
 * - a broken `confirm` (on any kind: a command the server wants confirmed
 *   never runs or navigates unconfirmed).
 *
 * A `modal` command (D59) carries its `formRef`. A valid color token the
 * renderer does not know is neutral; `description` becomes the button's
 * tooltip (plain text), `class` its class; `size` (the width of a bulk
 * fields dialog) is unused here; `href` and `target` on an action are unused.
 */
export function readCommand(value: unknown, scope: 'global' | 'row'): TableCommand | undefined {
  if (!isRecord(value) || Object.keys(value).some((key) => !COMMAND_PROPERTIES.has(key))) {
    return undefined
  }
  if (BULK_ONLY_PROPERTIES.some((key) => value[key] !== undefined)) {
    return undefined
  }
  if (!isCommandKey(value.key) || value.scope !== scope) {
    return undefined
  }
  if (value.kind !== 'link' && value.kind !== 'action' && value.kind !== 'modal') {
    return undefined
  }
  // The schema: a `modal` command needs its form.
  if (value.kind === 'modal' && value.modal === undefined) {
    return undefined
  }
  for (const [key, check] of Object.entries(OPTIONAL_CHECKS)) {
    if (value[key] !== undefined && !check(value[key])) {
      return undefined
    }
  }
  const href = value.href === undefined ? undefined : safeLocalHref(value.href)
  if (value.href !== undefined && href === undefined) {
    return undefined
  }
  // The schema: a global link needs its `href` (a row link may take it from `rows[].links`).
  if (scope === 'global' && value.kind === 'link' && href === undefined) {
    return undefined
  }
  const title = plainText(value.title)
  if (title === undefined || title.trim() === '') {
    return undefined
  }
  const command: TableCommand = { key: value.key, kind: value.kind, title, newTab: false }
  if (value.kind === 'modal') {
    command.modal = readFormRef(value.modal)
    // D95 item 2: one table-level ref cannot name a per-row owner.
    if (scope === 'row' && command.modal?.keyless === true) {
      return undefined
    }
  }
  if (value.color !== undefined) {
    command.color = badgeColor(value.color)
  }
  const icon = typeof value.icon === 'string' ? value.icon : commandIcon(value.key)
  if (icon !== undefined) {
    command.icon = icon
  }
  // `href` and `target` only steer a link; on an action they are checked above and unused.
  if (value.kind === 'link') {
    command.newTab = value.target === '_blank'
    if (href !== undefined) {
      command.href = href
    }
  }
  const confirm = readConfirm(value.confirm)
  if (confirm === null) {
    return undefined
  }
  if (confirm) {
    command.confirm = confirm
  } else if (confirm === undefined && value.kind === 'action') {
    command.confirm = IMPLICIT_CONFIRM
  }
  if (typeof value.description === 'string' && value.description !== '') {
    command.description = inlinePlainText(value.description) || undefined
  }
  const className = cssClass(value.class)
  if (className !== undefined) {
    command.className = className
  }
  return command
}

/** Commands of a table the renderer shows, by place. */
export interface TableCommands {
  /** Toolbar commands: links with a checked `href`, and actions (D39). */
  global: TableCommand[]
  /** Row commands (links and actions), in schema order; each row lists the ones it shows. */
  row: TableCommand[]
}

function readList(value: unknown, scope: 'global' | 'row', can: JsonRecord): TableCommand[] {
  if (!Array.isArray(value)) {
    return []
  }
  const out: TableCommand[] = []
  const seen = new Set<string>()
  for (const item of value) {
    const command = readCommand(item, scope)
    if (!command) {
      continue
    }
    // Keys are unique within a scope (D39); a duplicate is ambiguous (which one does the server run?): the first wins.
    if (seen.has(command.key)) {
      continue
    }
    seen.add(command.key)
    // `can.*` are UI hints (§6a.7): a command whose key the table's `can`
    // sets to `false` is not shown. The server still decides every call.
    if (own(can, command.key) === false) {
      continue
    }
    out.push(command)
  }
  return out
}

/** The commands of `table.buttons` the renderer shows. */
export function tableCommands(table: Pick<Table, 'buttons' | 'can'>): TableCommands {
  const buttons = isRecord(table.buttons) ? table.buttons : {}
  const can = isRecord(table.can) ? table.can : {}
  return {
    global: readList(buttons.global, 'global', can).filter((command) => command.kind !== 'link' || command.href !== undefined),
    row: readList(buttons.row, 'row', can),
  }
}

/**
 * The commands of a detail page (D54): `scope: "global"` links and actions
 * and modals of its flat `buttons` list (a modal edits `model.key`, D59). `can` is
 * not used on a detail page: a command the actor may not run is absent.
 */
/**
 * D100: a dashboard's `buttons`: global `link` and `modal` commands only,
 * at most 50. Any other kind is left out before keys are compared, so a
 * dropped `action` never hides a valid command with its key.
 */
export function dashboardCommands(buttons: unknown): TableCommand[] {
  if (!Array.isArray(buttons)) {
    return []
  }
  const allowed = buttons.slice(0, 50).filter((item) => isRecord(item) && (item.kind === 'link' || item.kind === 'modal'))
  return detailCommands(allowed)
}

export function detailCommands(buttons: unknown): TableCommand[] {
  return readList(buttons, 'global', {}).filter((command) => command.kind !== 'link' || command.href !== undefined)
}

/**
 * Target of a row or global `action` (D25, D39): exactly
 * `endpoint + "/buttons/" + encodeURIComponent(key)`, the whole URL a
 * `localHref`. `undefined` for a bad endpoint or key, or a result that is
 * not a `localHref` (too long).
 */
export function buttonTarget(endpoint: unknown, key: unknown): string | undefined {
  if (!isCommandKey(key)) {
    return undefined
  }
  return computedTarget(endpoint, 'buttons', key)
}

/** `common.schema.json#/$defs/rowConfirm` text: plain text with a non-space character. */
function rowText(value: unknown): string | undefined {
  const text = plainText(value)
  return text !== undefined && /\S/.test(text) ? text : undefined
}

const ROW_CONFIRM_KEYS = new Set(['title', 'message', 'confirmLabel', 'cancelLabel', 'danger'])

/** D96: one `rows[].confirms` entry, or `null` when it breaks `rowConfirm` (the command is then dropped for the row). */
export function readRowConfirm(value: unknown): Omit<CommandConfirm, 'danger' | 'implicit'> & { danger?: boolean } | null {
  if (typeof value === 'string') {
    const message = rowText(value)
    return message === undefined ? null : { message }
  }
  if (!isRecord(value) || Object.keys(value).some((key) => !ROW_CONFIRM_KEYS.has(key))) {
    return null
  }
  const message = rowText(value.message)
  if (message === undefined || (value.danger !== undefined && typeof value.danger !== 'boolean')) {
    return null
  }
  const out: Omit<CommandConfirm, 'danger' | 'implicit'> & { danger?: boolean } = { message }
  for (const key of ['title', 'confirmLabel', 'cancelLabel'] as const) {
    if (value[key] !== undefined) {
      const text = rowText(value[key])
      if (text === undefined) {
        return null
      }
      out[key] = text
    }
  }
  if (value.danger === true) {
    out.danger = true
  }
  return out
}

/**
 * D96: the row's `confirms`, by command key (an entry `null` when it is
 * malformed), or `'invalid'` when the whole value breaks its schema (not an
 * object, more than 50 entries, a key outside the command key pattern).
 */
export function readRowConfirms(value: unknown): Map<string, ReturnType<typeof readRowConfirm>> | 'invalid' {
  const out = new Map<string, ReturnType<typeof readRowConfirm>>()
  if (value === undefined) {
    return out
  }
  if (!isRecord(value)) {
    return 'invalid'
  }
  const entries = Object.entries(value)
  if (entries.length > 50 || entries.some(([key]) => !isCommandKey(key))) {
    return 'invalid'
  }
  for (const [key, entry] of entries) {
    out.set(key, readRowConfirm(entry))
  }
  return out
}

/** In a malformed `confirms` object, whether the command's own entry is malformed too (dropped as it would be in a valid one). */
function ownEntryBroken(confirms: unknown, key: string): boolean {
  return isRecord(confirms) && Object.hasOwn(confirms, key) && readRowConfirm(confirms[key]) === null
}

/**
 * D96 item 2: the row's wording over the command's confirmation. Never adds
 * or removes one; labels and title left out come from the command's own
 * (or D87's default, whose texts the dialog fills); `danger` from either.
 */
function rowWorded(confirm: CommandConfirm, entry: NonNullable<ReturnType<typeof readRowConfirm>>): CommandConfirm {
  const out: CommandConfirm = { message: entry.message, danger: confirm.danger || entry.danger === true }
  for (const key of ['title', 'confirmLabel', 'cancelLabel'] as const) {
    const text = entry[key] ?? confirm[key]
    if (text !== undefined) {
      out[key] = text
    }
  }
  return out
}

/** A link ready to render: the command, plus its checked destination. */
export interface LinkCommand {
  command: TableCommand
  kind: 'link'
  href: string
}

/**
 * An action ready to run: the command, its checked `buttons/{key}` target,
 * and the row it runs on (`rowKey`), absent for a global action (D39).
 */
export interface ActionCommand {
  command: TableCommand
  kind: 'action'
  target: string
  rowKey?: string | number
}

/** A modal command ready to open (D59): the command, and the row it edits (absent in the toolbar, which creates). */
export interface ModalCommand {
  command: TableCommand & { modal: FormRef }
  kind: 'modal'
  rowKey?: string | number
}

/** A row or toolbar command ready to render: the command, plus where it goes. */
export type RowCommand = LinkCommand | ActionCommand | ModalCommand

function modalCommand(command: TableCommand, rowKey?: string | number): ModalCommand | undefined {
  if (command.modal === undefined) {
    return undefined
  }
  const out: ModalCommand = { command: command as TableCommand & { modal: FormRef }, kind: 'modal' }
  if (rowKey !== undefined) {
    out.rowKey = rowKey
  }
  return out
}

/** A toolbar (global) link ready to render; `tableCommands` keeps only links with a checked `href`. */
export function globalLink(command: TableCommand): LinkCommand | undefined {
  return command.kind === 'link' && command.href !== undefined ? { command, kind: 'link', href: command.href } : undefined
}

/**
 * The toolbar commands ready to render, in schema order: links with their
 * checked `href`, and global actions with their `buttons/{key}` target and
 * no `rowKey` (D39). A command whose target cannot be built is dropped.
 */
export function globalCommands(endpoint: unknown, commands: readonly TableCommand[]): RowCommand[] {
  const out: RowCommand[] = []
  for (const command of commands) {
    if (command.kind === 'link') {
      const link = globalLink(command)
      if (link) {
        out.push(link)
      }
      continue
    }
    if (command.kind === 'modal') {
      const modal = modalCommand(command)
      if (modal) {
        out.push(modal)
      }
      continue
    }
    const target = buttonTarget(endpoint, command.key)
    if (target !== undefined) {
      out.push({ command, kind: 'action', target })
    }
  }
  return out
}

/**
 * The commands one row shows, in schema order: those listed in the row's
 * `buttons` (a row without `buttons` shows none), each with a checked
 * destination. A row whose key is not a spec key gets no command at all, so
 * no URL or request body is built from it.
 *
 * - `link`: the row's `links[key]` if present (it must be a `localHref`; a
 *   refused row link drops the command, it does not fall back), else the
 *   command `href`; neither drops it.
 * - `action`: `buttonTarget(endpoint, key)` with `{rowKey: row.key}`.
 */
export function rowCommands(endpoint: unknown, commands: readonly TableCommand[], row: Row | unknown): RowCommand[] {
  if (!isRecord(row) || !isSafeKey(row.key) || !Array.isArray(row.buttons) || commands.length === 0) {
    return []
  }
  const rowKey = row.key
  const listed = new Set(row.buttons.filter(isCommandKey))
  const links = isRecord(row.links) ? row.links : {}
  const confirms = readRowConfirms(row.confirms)
  const out: RowCommand[] = []
  for (const listedCommand of commands) {
    if (!listed.has(listedCommand.key)) {
      continue
    }
    // D96 item 3, fail closed: a malformed `confirms` drops every confirmed command of the row, a malformed entry its command.
    if (confirms === 'invalid' ? listedCommand.confirm !== undefined || ownEntryBroken(row.confirms, listedCommand.key) : confirms.get(listedCommand.key) === null) {
      continue
    }
    const entry = confirms === 'invalid' ? undefined : confirms.get(listedCommand.key)
    const command = entry && listedCommand.confirm !== undefined ? { ...listedCommand, confirm: rowWorded(listedCommand.confirm, entry) } : listedCommand
    if (command.kind === 'link') {
      const own_ = own(links, command.key)
      const href = own_ !== undefined ? safeLocalHref(own_) : command.href
      if (href !== undefined) {
        out.push({ command, kind: 'link', href })
      }
      continue
    }
    if (command.kind === 'modal') {
      const modal = modalCommand(command, rowKey)
      if (modal) {
        out.push(modal)
      }
      continue
    }
    const target = buttonTarget(endpoint, command.key)
    if (target !== undefined) {
      out.push({ command, kind: 'action', target, rowKey })
    }
  }
  return out
}

/**
 * A plain-JSON command answer (`command.schema.json#/$defs/buttonResponse`):
 * `{redirect?, notify?}`, other members ignored (D115). The answer to a
 * widget action (D40), and the tolerated fallback when a backend answers the
 * Inertia visit of a page table with JSON instead of a 303. `undefined` for
 * anything else, an Inertia page object included.
 */
export function readButtonResponse(value: unknown): { redirect?: unknown; notify: unknown[] } | undefined {
  if (!isRecord(value) || 'component' in value || 'props' in value) {
    return undefined
  }
  if (value.notify !== undefined && !Array.isArray(value.notify)) {
    return undefined
  }
  return { redirect: value.redirect, notify: Array.isArray(value.notify) ? value.notify : [] }
}
