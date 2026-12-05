import { badgeColor, isIconToken, type BadgeColor } from '../dashboard/cells'
import { computedTarget, isSafeKey, safeLocalHref } from '../security/href'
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
 * - a row `action` posts `{rowKey}` to exactly
 *   `endpoint + "/buttons/" + encodeURIComponent(key)` (D25,
 *   `buttonTarget`), itself a `localHref`.
 *
 * Not rendered (deferred or undefined by the spec): `kind: "modal"` (B03),
 * a global `action` (the spec names no target for it), bulk commands
 * (`table.actions`, selection is not built yet).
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
}

/**
 * Reads `confirm`. `undefined` when absent; `null` when present but broken
 * (the command is then not rendered: an action or link the server wants
 * confirmed never runs or navigates unconfirmed).
 */
export function readConfirm(value: unknown): CommandConfirm | undefined | null {
  if (value === undefined) {
    return undefined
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
  kind: 'link' | 'action'
  title: string
  icon?: string
  /** The command's `color` as a Nuxt UI color; absent when the command has none. */
  color?: BadgeColor
  /** `kind: "link"`: the command's own `href`, checked (`localHref`). */
  href?: string
  /** `kind: "link"`: `target: "_blank"` (opened with `noopener noreferrer`, outside Inertia). */
  newTab: boolean
  /** The confirmation to show before the request (`action`) or the navigation (`link`). */
  confirm?: CommandConfirm
}

/**
 * One command of `buttons.global` or `buttons.row`, or `undefined` when it
 * is not rendered: not an object, a key outside the pattern, another scope,
 * `kind: "modal"` or an unknown kind, an empty or over-long title, a link
 * with a `target` other than `_self`/`_blank` or an `href` that is not a
 * `localHref`, or a broken `confirm` (on any kind: a command the server
 * wants confirmed never runs or navigates unconfirmed).
 */
export function readCommand(value: unknown, scope: 'global' | 'row'): TableCommand | undefined {
  if (!isRecord(value) || !isCommandKey(value.key) || value.scope !== scope) {
    return undefined
  }
  if (value.kind !== 'link' && value.kind !== 'action') {
    return undefined
  }
  const title = plainText(value.title)
  if (title === undefined || title.trim() === '') {
    return undefined
  }
  const command: TableCommand = { key: value.key, kind: value.kind, title, newTab: false }
  if (value.color !== undefined) {
    command.color = badgeColor(value.color)
  }
  if (isIconToken(value.icon)) {
    command.icon = value.icon
  }
  if (value.kind === 'link') {
    if (value.target !== undefined && value.target !== '_self' && value.target !== '_blank') {
      return undefined
    }
    command.newTab = value.target === '_blank'
    if (value.href !== undefined) {
      const href = safeLocalHref(value.href)
      if (href === undefined) {
        return undefined
      }
      command.href = href
    }
  }
  const confirm = readConfirm(value.confirm)
  if (confirm === null) {
    return undefined
  }
  if (confirm !== undefined) {
    command.confirm = confirm
  }
  return command
}

/** Commands of a table the renderer shows, by place. */
export interface TableCommands {
  /** Toolbar commands: links with a checked `href` only (a global `action` has no target yet). */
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
    // A duplicate key is ambiguous (which one does the server run?): the first wins.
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

/** The commands of `table.buttons` the renderer shows (`kind: "modal"` and global actions are left out). */
export function tableCommands(table: Pick<Table, 'buttons' | 'can'>): TableCommands {
  const buttons = isRecord(table.buttons) ? table.buttons : {}
  const can = isRecord(table.can) ? table.can : {}
  return {
    global: readList(buttons.global, 'global', can).filter((command) => command.kind === 'link' && command.href !== undefined),
    row: readList(buttons.row, 'row', can),
  }
}

/**
 * Target of a row `action` (D25): exactly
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

/** A link ready to render: the command, plus its checked destination. */
export interface LinkCommand {
  command: TableCommand
  kind: 'link'
  href: string
}

/** A row command ready to render: the command, plus where it goes for this row. */
export type RowCommand = LinkCommand | { command: TableCommand; kind: 'action'; target: string; rowKey: string | number }

/** A toolbar (global) link ready to render; `tableCommands` keeps only links with a checked `href`. */
export function globalLink(command: TableCommand): LinkCommand | undefined {
  return command.kind === 'link' && command.href !== undefined ? { command, kind: 'link', href: command.href } : undefined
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
  const out: RowCommand[] = []
  for (const command of commands) {
    if (!listed.has(command.key)) {
      continue
    }
    if (command.kind === 'link') {
      const own_ = own(links, command.key)
      const href = own_ !== undefined ? safeLocalHref(own_) : command.href
      if (href !== undefined) {
        out.push({ command, kind: 'link', href })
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
 * A plain-JSON row command answer (`command.schema.json#/$defs/buttonResponse`):
 * `{redirect?, notify?}` and nothing else. The tolerated fallback when a
 * backend answers the Inertia visit with JSON instead of a 303. `undefined`
 * when the body is anything else.
 */
export function readButtonResponse(value: unknown): { redirect?: unknown; notify: unknown[] } | undefined {
  if (!isRecord(value) || Object.keys(value).some((key) => key !== 'redirect' && key !== 'notify')) {
    return undefined
  }
  if (value.notify !== undefined && !Array.isArray(value.notify)) {
    return undefined
  }
  return { redirect: value.redirect, notify: Array.isArray(value.notify) ? value.notify : [] }
}
