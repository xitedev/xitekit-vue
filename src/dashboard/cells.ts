import { safeHref, safeLocalHref } from '../security/href'
import { isMasked } from '../security/masked'
import type { Cell, Column } from '../spec'
import { parsePhoneNumberFromString } from 'libphonenumber-js/max'
import { figureOptions, formatCellNumber, formatFigureWith, formatStatValue, isMoneyValue, isZeroFigure } from './format'
import { DATE_LETTERS, TIME_LETTERS, formatPattern } from './pattern'
import { dateLocale, datetimeView, formatInstant } from '../datetime'

/**
 * What a table cell shows (dashboard widgets and table pages). Every value
 * is plain text the template interpolates (escaped); there is no HTML
 * anywhere (§8.2). Links are display links that passed `safeHref`.
 */
export interface CellView {
  text: string
  /** D115 item 2: a column type or format the renderer does not know; shows `ui.state.unsupported` only. */
  unsupported?: boolean
  /** Render as a badge (badge columns). */
  badge: boolean
  /** Nuxt UI color of a badge; unknown color tokens are `neutral`. */
  color: BadgeColor
  /** A display link (`href`, `safeHref`); absent when unsafe or masked. */
  href?: string
  /** `v` is a mask string: nothing but the mask is shown. */
  masked: boolean
  /** Badge `hideText`: the text is for screen readers only. */
  srOnly?: boolean
  /** `link` column with `appearance: "button"`. */
  button?: boolean
  /** `link` column with `target: "_blank"`. */
  newTab?: boolean
  /** Many-relation items (`cell.items`), each with its own safe link. */
  items?: CellItem[]
  /** Many-relation items not listed (`cell.more`). */
  more?: number
  /** `media` column items with safe URLs. */
  media?: CellMedia[]
  /** `prefix` / `suffix` decorations (plain text). */
  prefix?: string
  suffix?: string
  /** `icon` decoration: an icon token of the spec pattern. */
  icon?: string
  iconEnd?: boolean
  /** `tooltip` decoration: the cell's plain-text `tooltip`. */
  tooltip?: string
  /** `copy` decoration: the text for the clipboard (`cell.copy`, else the shown text). */
  copy?: string
  /** `popover` decoration: the cell's plain-text `popover`. */
  popover?: CellPopover
  /** `quick_filter` decoration: `filter[name]=value` from the cell's `filter`. */
  filter?: CellFilter
  /** The cell's server `class` (`cssClass`), masked cells included. */
  className?: string
  /** Badge `paintOverText`, or `variant: "solid"`. Kept for callers of 0.6.0-alpha.11; read `variant`. */
  solid?: boolean
  /** D90: how a badge or the many-relation chips are drawn. */
  variant?: BadgeVariant
  /** D90: a badge's `cell.icon` (an icon token). */
  badgeIcon?: string
  /** D90: many-relation items drawn as chips (`display: "chips"`, the default); else comma-separated text. */
  chips?: boolean
  /** D90: a relation counter (`count: true`); `zero` when it is 0 (drawn muted). */
  counter?: boolean
  zero?: boolean
  /** D90: the "+N" of a many relation leads here (`cell.href`, a `localHref`). */
  moreHref?: string
  /** `format: uuid`: shown in a monospace face. */
  mono?: boolean
  /** Media `innerClass` (`cssClass`) on each picture or file link. */
  mediaClass?: string
}

export interface CellPopover {
  title?: string
  text: string
}

export interface CellFilter {
  name: string
  value: string
}

export interface CellItem {
  label: string
  href?: string
  color: BadgeColor
}

export interface CellMedia {
  /** `image` shows a picture, `file` a download link. */
  kind: 'image' | 'file'
  /** Link target (`url`). */
  url: string
  /** Picture source (`thumbnail`, else `url`). */
  src: string
  name: string
}

/** Texts a cell needs from the dictionary. */
export interface CellLabels {
  yes: string
  no: string
}

/** D90 `badgeVariant`. */
export type BadgeVariant = 'soft' | 'solid' | 'outline' | 'subtle' | 'dot'

const BADGE_VARIANTS: readonly string[] = ['soft', 'solid', 'outline', 'subtle', 'dot']

function badgeVariant(value: unknown): BadgeVariant | undefined {
  return typeof value === 'string' && BADGE_VARIANTS.includes(value) ? (value as BadgeVariant) : undefined
}

export type BadgeColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'

const COLORS: Record<string, BadgeColor> = {
  primary: 'primary',
  secondary: 'secondary',
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'error',
  danger: 'error',
  neutral: 'neutral',
  gray: 'neutral',
}

/** `common.schema.json#/$defs/icon`. */
const ICON = /^[a-z0-9]+([:-][a-z0-9]+)*$/

export function isIconToken(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 128 && ICON.test(value)
}

/** A spec color token as a Nuxt UI color; unknown tokens are `neutral`. */
export function badgeColor(value: unknown): BadgeColor {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(COLORS, value) ? COLORS[value]! : 'neutral'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function scalarText(value: unknown, locale: string, labels: CellLabels): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }
  if (typeof value === 'boolean') {
    return value ? labels.yes : labels.no
  }
  if (Array.isArray(value)) {
    return value.map((item) => scalarText(item, locale, labels)).filter((item) => item !== '').join(', ')
  }
  if (isMoneyValue(value)) {
    return formatStatValue(value, locale) ?? `${value.amount} ${value.currency}`
  }
  if (isRecord(value) && typeof value.number === 'string') {
    // Phone `{number, country}`: the server's display text is in `formatted`.
    return value.number
  }
  return ''
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
/** `common.schema.json#/$defs/cssClass`. */
const CSS_CLASS = /^[^<>"'`]*$/
/** `common.schema.json#/$defs/name`. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/

function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, options)
  } catch {
    return new Intl.DateTimeFormat('en', options)
  }
}

/**
 * A `date` (`YYYY-MM-DD`) or `datetime` (UTC instant, Q5) value in the
 * display locale. The server's `text` wins when it sends one. A CLDR
 * `formatOptions.pattern` is applied when it is one `formatPattern` supports,
 * else the locale's style is used. D88: an instant is shown in
 * `xk.datetime.timeZone` (else the browser's zone) with its `hourCycle`;
 * both kinds use its `dateStyle` (default `medium`); a pattern fixes the
 * layout and the hour cycle, only the zone still applies. D252: in
 * `xk.datetime.locale` when sent (also within a pattern). `undefined` for
 * any other value: the caller shows it as text.
 */
export function formatDateValue(value: unknown, format: 'date' | 'datetime', interfaceLocale: string, pattern?: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const locale = dateLocale(interfaceLocale)
  try {
    if (DATE.test(value)) {
      const date = new Date(`${value}T00:00:00Z`)
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return undefined
      }
      return formatPattern(date, pattern, locale, 'UTC', DATE_LETTERS) ?? formatInstant(date, false, locale, 'UTC')
    }
    if (INSTANT.test(value)) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) {
        return undefined
      }
      const view = datetimeView()
      return formatPattern(date, pattern, locale, view.timeZone, format === 'date' ? DATE_LETTERS : DATE_LETTERS + TIME_LETTERS) ?? formatInstant(date, format === 'datetime', locale, undefined, view)
    }
  } catch {
    return undefined
  }
  return undefined
}

function formattedValue(column: Partial<Column>, cell: Record<string, unknown>, locale: string, labels: CellLabels): string {
  const format = (column as { format?: unknown }).format ?? cell.format
  const v = cell.v
  if (format === 'number' || format === 'percent' || format === 'id') {
    return formatCellNumber(v, locale, format) ?? scalarText(v, locale, labels)
  }
  const pattern = (column as { formatOptions?: { pattern?: unknown } }).formatOptions?.pattern
  if (format === 'date' || format === 'datetime') {
    return formatDateValue(v, format, locale, pattern) ?? scalarText(v, locale, labels)
  }
  // A wall-clock `time` is shown as sent unless a pattern or `xk.datetime.hourCycle` (D88) says otherwise; never converted between zones.
  if (format === 'time' && typeof v === 'string' && TIME.test(v)) {
    const date = new Date(`1970-01-01T${v.length === 5 ? `${v}:00` : v}Z`)
    const view = datetimeView()
    const hourCycle = view.hourCycle
    const timeLocale = dateLocale(locale, view)
    const cycled = hourCycle ? dateFormat(timeLocale, { hour: hourCycle === 'h23' ? '2-digit' : 'numeric', minute: '2-digit', ...(v.length > 5 ? { second: '2-digit' } : {}), hourCycle, timeZone: 'UTC' }).format(date) : v
    return formatPattern(date, pattern, timeLocale, 'UTC', TIME_LETTERS) ?? cycled
  }
  return scalarText(v, locale, labels)
}

const E164 = /^\+[1-9][0-9]{6,14}$/
const NON_GEOGRAPHIC = /^\+(?:800|808|870|878|881|882|883|888|979)/
// No `%`: mail clients decode it, which would let a value smuggle in headers or recipients.
const EMAIL_LOCAL = /^[A-Za-z0-9_+-]+(\.[A-Za-z0-9_+-]+)*$/
const EMAIL_DOMAIN = /^([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/

/** A phone value (`{number, country}` or a bare string) parsed as a possible E.164 number. */
function parsedPhone(value: unknown) {
  const number = isRecord(value) ? value.number : value
  if (typeof number !== 'string' || !E164.test(number)) {
    return undefined
  }
  // D114: `country: null` only with a non-geographic calling code, a region only without one.
  if (isRecord(value) && 'country' in value && (value.country === null) !== NON_GEOGRAPHIC.test(number)) {
    return undefined
  }
  try {
    const parsed = parsePhoneNumberFromString(number)
    return parsed?.isPossible() ? parsed : undefined
  } catch {
    return undefined
  }
}

function plainEmail(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 254) {
    return false
  }
  const at = value.indexOf('@')
  const local = value.slice(0, at)
  return at > 0 && local.length <= 64 && EMAIL_LOCAL.test(local) && EMAIL_DOMAIN.test(value.slice(at + 1))
}

/**
 * `formatOptions.asLink` (column.schema.json): a `tel:` link for a `phone`
 * value that is a possible E.164 number, a `mailto:` link for one plain
 * address. Built from `v` after a strict check, never from server text;
 * anything else stays plain text.
 */
export function contactHref(format: unknown, value: unknown): string | undefined {
  if (format === 'phone') {
    const phone = parsedPhone(value)
    return phone === undefined ? undefined : `tel:${phone.number}`
  }
  if (format === 'email' && plainEmail(value)) {
    return `mailto:${value}`
  }
  return undefined
}

/** A phone value shown internationally (`+380 67 123 4567`); `undefined` when it does not parse. */
function phoneText(value: unknown): string | undefined {
  return parsedPhone(value)?.formatInternational()
}

/** A media URL a picture or download may point at: an app path or `http(s)`, never `mailto:`/`tel:`/`?`/`#`. */
export function mediaUrl(value: unknown): string | undefined {
  const href = safeHref(value)
  return href !== undefined && (/^\/(?![/\\])/.test(href) || /^https?:\/\//i.test(href)) ? href : undefined
}

function mediaItems(column: Partial<Column>, cell: Record<string, unknown>): CellMedia[] {
  const display = (column as { display?: unknown }).display
  const kind: CellMedia['kind'] = display === 'file' ? 'file' : 'image'
  const count = (column as { count?: unknown }).count
  const limit = display === 'gallery' ? (typeof count === 'number' && Number.isInteger(count) && count >= 1 ? Math.min(count, 12) : 4) : display === 'file' ? 12 : 1
  const out: CellMedia[] = []
  for (const item of Array.isArray(cell.media) ? cell.media : []) {
    if (out.length >= limit || !isRecord(item)) {
      continue
    }
    const url = mediaUrl(item.url)
    if (url === undefined) {
      continue
    }
    out.push({ kind, url, src: mediaUrl(item.thumbnail) ?? url, name: typeof item.name === 'string' ? item.name : '' })
  }
  return out
}

/** Many-relation items, at most `limit` of them; links only when they are a `localHref` (D90). */
function relationItems(cell: Record<string, unknown>, limit = Infinity): CellItem[] {
  const out: CellItem[] = []
  for (const item of Array.isArray(cell.items) ? cell.items : []) {
    if (out.length >= limit) {
      break
    }
    if (!isRecord(item) || typeof item.label !== 'string' || item.label === '') {
      continue
    }
    const entry: CellItem = { label: item.label, color: badgeColor(item.color) }
    const href = safeLocalHref(item.href)
    if (href !== undefined) {
      entry.href = href
    }
    out.push(entry)
  }
  return out
}

function applyDecorations(view: CellView, column: Partial<Column>, cell: Record<string, unknown>): void {
  const decorations = (column as { decorations?: unknown }).decorations
  for (const decoration of Array.isArray(decorations) ? decorations : []) {
    if (!isRecord(decoration)) {
      continue
    }
    switch (decoration.kind) {
      case 'prefix':
        if (typeof decoration.text === 'string' && decoration.text !== '') {
          view.prefix = decoration.text
        }
        break
      case 'suffix':
        if (typeof decoration.text === 'string' && decoration.text !== '') {
          view.suffix = decoration.text
        }
        break
      case 'icon':
        if (isIconToken(decoration.icon)) {
          view.icon = decoration.icon
          view.iconEnd = decoration.position === 'end'
        }
        break
      case 'tooltip':
        if (typeof cell.tooltip === 'string' && cell.tooltip !== '') {
          view.tooltip = cell.tooltip
        }
        break
      case 'copy': {
        const text = typeof cell.copy === 'string' ? cell.copy : view.text
        if (text !== '') {
          view.copy = text
        }
        break
      }
      case 'popover':
        view.popover = popoverOf(cell.popover)
        break
      case 'quick_filter':
        view.filter = filterOf(decoration.filter, cell.filter)
        break
      default:
        // `link`: the cell `href` is used with or without it.
        break
    }
  }
}

function popoverOf(value: unknown): CellPopover | undefined {
  if (typeof value === 'string') {
    return value === '' ? undefined : { text: value }
  }
  if (!isRecord(value) || typeof value.text !== 'string' || value.text === '') {
    return undefined
  }
  return typeof value.title === 'string' && value.title !== '' ? { title: value.title, text: value.text } : { text: value.text }
}

/** The cell's `filter`, when it names the decoration's filter and has a usable value. */
function filterOf(name: unknown, value: unknown): CellFilter | undefined {
  if (typeof name !== 'string' || !NAME.test(name) || !isRecord(value) || value.name !== name) {
    return undefined
  }
  const v = value.value
  if (typeof v === 'string' && v !== '') {
    return { name, value: v }
  }
  return typeof v === 'number' && Number.isSafeInteger(v) ? { name, value: String(v) } : undefined
}

type RelationKind = 'single' | 'many' | 'count'

/** D90: `count: true` wins over `many`; a relation without either is a single one. */
function relationKind(column: Partial<Column>): RelationKind | undefined {
  if (column.type !== 'relation') {
    return undefined
  }
  const flags = column as { count?: unknown; many?: unknown }
  return flags.count === true ? 'count' : flags.many === true ? 'many' : 'single'
}

/** A many relation's `limit` (a server cuts the list; a renderer never shows more). */
function relationLimit(column: Partial<Column>): number {
  const limit = (column as { limit?: unknown }).limit
  return typeof limit === 'number' && Number.isSafeInteger(limit) && limit >= 1 ? limit : Infinity
}

/** A server `class` (`cssClass`): no markup or quote characters, at most 512 characters. */
export function cssClass(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' && value.length <= 512 && CSS_CLASS.test(value) ? value.trim() : undefined
}

/**
 * Display of one cell:
 * - a masked cell (`masked` other than `false`/absent, `isMasked`) shows its
 *   mask string `v` and nothing else (a cell of a masked column that is not
 *   flagged masked shows nothing at all): no
 *   `text`, `formatted`, `href`, `tooltip`, items, media, decoration or
 *   anything a server might have added against the contract;
 * - otherwise `formatted`, else `text`, else `v` formatted by the column
 *   `format` (number, percent, id, date, datetime, money, boolean) or as
 *   text; many-relation `items` as labels, each with its own safe link;
 * - `href` (and item and media URLs) only when they pass `safeHref`.
 */
const KNOWN_COLUMN_TYPES: ReadonlySet<unknown> = new Set(['text', 'badge', 'relation', 'media', 'link', 'stack', 'actions', 'checkbox', 'drag_handle', 'component'])
const KNOWN_FORMATS: ReadonlySet<unknown> = new Set(['plain', 'id', 'number', 'percent', 'money', 'phone', 'email', 'uuid', 'date', 'datetime', 'time', 'boolean', 'enum'])

const UNSUPPORTED: CellView = Object.freeze({ text: '', badge: false, color: 'neutral', masked: false, unsupported: true }) as CellView

export function cellView(
  column: Partial<Column> & Pick<Column, 'type'>,
  cell: Cell | undefined,
  locale: string,
  labels: CellLabels = { yes: '✓', no: '✗' },
): CellView {
  const badge = column.type === 'badge'
  // D115 item 2: a column type or format from a later spec shows the placeholder, nothing of the cell (a mask still wins below).
  if (!KNOWN_COLUMN_TYPES.has(column.type) && !(isRecord(cell) && isMasked(cell.masked))) {
    return UNSUPPORTED
  }
  if (!isRecord(cell)) {
    return { text: '', badge: false, color: 'neutral', masked: false }
  }
  // A masked column's cells arrive masked (`{v: mask, masked: true}`, §6a.3).
  // A cell of a masked column without the flag breaks the contract and may
  // carry the raw value: nothing of it is shown.
  const cellMasked = isMasked(cell.masked)
  if (cellMasked || isMasked((column as { masked?: unknown }).masked)) {
    const masked: CellView = {
      text: cellMasked && typeof cell.v === 'string' ? cell.v : '',
      badge,
      color: badgeColor(cell.color),
      masked: true,
    }
    const className = cssClass(cell.class)
    if (className !== undefined) {
      masked.className = className
    }
    return masked
  }
  const effectiveFormat = (column as { format?: unknown }).format ?? cell.format
  if (effectiveFormat !== undefined && !KNOWN_FORMATS.has(effectiveFormat)) {
    return UNSUPPORTED
  }
  const relation = relationKind(column)
  const items = relation === 'single' || relation === 'count' ? [] : relationItems(cell, relationLimit(column))
  const format = (column as { format?: unknown }).format ?? cell.format
  const rawOptions = (column as { formatOptions?: unknown }).formatOptions
  const options = figureOptions(rawOptions)
  const figure = format === 'number' || format === 'percent' || format === 'money'
  // With figure options the client formats `v` itself (column.schema.json allows it for these formats).
  const reformatted =
    figure && (options.precision !== undefined || options.showSign || options.hideSymbol) ? formatFigureWith(cell.v, format, locale, options) : undefined
  if (figure && options.hideZero && (reformatted?.zero ?? isZeroFigure(cell.v))) {
    // A hidden zero is an empty cell: no link, prefix, suffix or copy button either.
    const empty: CellView = { text: '', badge, color: badgeColor(cell.color), masked: false }
    const className = cssClass(cell.class)
    if (className !== undefined) {
      empty.className = className
    }
    return empty
  }
  let text: string
  if (relation === 'count') {
    // D90: a counter shows the number `v` (a safe integer), whatever text came with it.
    text = typeof cell.v === 'number' && Number.isSafeInteger(cell.v) && cell.v >= 0 ? (formatCellNumber(cell.v, locale, 'number') ?? String(cell.v)) : ''
  } else if (reformatted !== undefined) {
    text = reformatted.text
  } else if (typeof cell.formatted === 'string') {
    text = cell.formatted
  } else if (typeof cell.text === 'string') {
    text = cell.text
  } else if (items.length > 0) {
    text = items.map((item) => item.label).join(', ')
  } else if (format === 'phone') {
    text = phoneText(cell.v) ?? formattedValue(column, cell, locale, labels)
  } else {
    text = formattedValue(column, cell, locale, labels)
  }
  const view: CellView = { text, badge, color: badgeColor(cell.color), masked: false }
  const asLink = column.type === 'text' && isRecord(rawOptions) && rawOptions.asLink === true
  // D90: every relation link is a `localHref`; a many relation links only its "+N".
  const href =
    relation === undefined
      ? (safeHref(cell.href) ?? (asLink && text !== '' ? safeHref(contactHref(format, cell.v)) : undefined))
      : relation === 'many'
        ? undefined
        : relation === 'count' && text === ''
          ? undefined
          : safeLocalHref(cell.href)
  if (href !== undefined) {
    view.href = href
  }
  if (relation === 'count') {
    view.counter = true
    if (cell.v === 0) {
      view.zero = true
    }
  }
  if (format === 'uuid') {
    view.mono = true
  }
  if (items.length > 0 && typeof cell.formatted !== 'string' && typeof cell.text !== 'string') {
    view.items = items
  }
  if (relation !== 'single' && relation !== 'count' && typeof cell.more === 'number' && Number.isSafeInteger(cell.more) && cell.more > 0) {
    view.more = cell.more
    const moreHref = relation === 'many' ? safeLocalHref(cell.href) : undefined
    if (moreHref !== undefined) {
      view.moreHref = moreHref
    }
  }
  if (relation === 'many' && view.items !== undefined) {
    if ((column as { display?: unknown }).display !== 'text') {
      view.chips = true
    }
    view.variant = badgeVariant((column as { variant?: unknown }).variant) ?? 'soft'
  }
  if (column.type === 'media') {
    view.media = mediaItems(column, cell)
    const mediaClass = cssClass((column as { innerClass?: unknown }).innerClass)
    if (mediaClass !== undefined) {
      view.mediaClass = mediaClass
    }
  }
  if (column.type === 'link') {
    if ((column as { appearance?: unknown }).appearance === 'button') {
      view.button = true
    }
    if ((column as { target?: unknown }).target === '_blank') {
      view.newTab = true
    }
    if (view.text === '' && view.href !== undefined) {
      view.text = view.href
    }
  }
  if (badge && (column as { hideText?: unknown }).hideText === true) {
    view.srOnly = true
  }
  if (badge) {
    view.variant = badgeVariant((column as { variant?: unknown }).variant) ?? ((column as { paintOverText?: unknown }).paintOverText === true ? 'solid' : 'soft')
    if (view.variant === 'solid') {
      view.solid = true
    }
    if (isIconToken(cell.icon)) {
      view.badgeIcon = cell.icon
    }
  }
  applyDecorations(view, column, cell)
  // An empty cell (`{v: null}`) gets nothing drawn around a blank: no prefix, suffix, icon, copy button or filter.
  if (view.text === '' && view.items === undefined && (view.media === undefined || view.media.length === 0) && view.more === undefined) {
    delete view.prefix
    delete view.suffix
    delete view.icon
    delete view.iconEnd
    delete view.copy
    delete view.filter
  }
  // Many-relation chips are never quick filters (D90 item 5).
  if (relation === 'many') {
    delete view.filter
  }
  const className = cssClass(cell.class)
  if (className !== undefined) {
    view.className = className
  }
  return view
}
