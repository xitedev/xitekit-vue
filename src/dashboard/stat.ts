import { safeLocalHref } from '../security/href'
import { badgeColor, formatDateValue, type BadgeColor } from './cells'
import { formatDelta, formatStatValue, type FormattedDelta } from './format'

/**
 * What a stat shows (D14, D19, D55): a number or money figure with its
 * optional delta, or, with `valueType`, a text, a date, an instant, a
 * badge or a link. The server sends values, never display text: dates and
 * instants are formatted with the display locale (and, for an instant, the
 * browser's time zone), like date cells.
 *
 * - `empty`: `value: null` with a `valueType` (no value yet,
 *   `ui.dashboard.no_value`).
 * - `invalid`: anything that breaks the encoding of its kind, a `delta`
 *   next to a `valueType`, a `link` stat with a card `href`, an unknown
 *   `valueType`: a dash, nothing of the value reaches the DOM.
 */
export type StatDisplay =
  | { kind: 'figure'; text: string; delta?: FormattedDelta }
  | { kind: 'text'; text: string }
  | { kind: 'badge'; text: string; color: BadgeColor }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'empty' }
  | { kind: 'invalid' }
  /** D115 item 2: a `valueType` from a later spec: `ui.state.unsupported`, nothing of the value. */
  | { kind: 'unsupported' }

export const STAT_VALUE_TYPES = ['text', 'date', 'datetime', 'badge', 'link'] as const

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Plain text of at most `max` code points, not empty. */
function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length > 0 && Array.from(value).length <= max ? value : undefined
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
/** A UTC instant with second precision and `Z` (Q5, D55): no fraction, no offset. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

/** A real calendar date (`2026-02-30` is not). */
function isCalendarDate(value: string): boolean {
  const match = DATE.exec(value)
  if (!match) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isInstant(value: string): boolean {
  if (!INSTANT.test(value) || !isCalendarDate(value.slice(0, 10))) {
    return false
  }
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().replace('.000Z', 'Z') === value
}

/**
 * The display of a stat's value part (`valueType`, `value`, `delta`), the
 * same for an embedded stat and the answer of a lazy one. `hasCardHref`:
 * the widget carries a card `href` (not allowed on a `link` stat).
 */
export function statDisplay(
  part: { valueType?: unknown; value?: unknown; delta?: unknown },
  locale: string,
  hasCardHref = false,
): StatDisplay {
  const { valueType, value, delta } = part
  if (valueType === undefined) {
    const figure = formatStatValue(value, locale)
    if (figure === undefined) {
      return { kind: 'invalid' }
    }
    const formatted = formatDelta(delta, value, locale)
    return formatted === undefined ? { kind: 'figure', text: figure } : { kind: 'figure', text: figure, delta: formatted }
  }
  if (typeof valueType === 'string' && /^[a-z][a-z0-9_]*$/.test(valueType) && !(STAT_VALUE_TYPES as readonly string[]).includes(valueType)) {
    return { kind: 'unsupported' }
  }
  if (typeof valueType !== 'string' || !(STAT_VALUE_TYPES as readonly string[]).includes(valueType) || delta !== undefined) {
    return { kind: 'invalid' }
  }
  if (valueType === 'link' && hasCardHref) {
    return { kind: 'invalid' }
  }
  if (value === null) {
    return { kind: 'empty' }
  }
  switch (valueType) {
    case 'text': {
      const shown = text(value, 120)
      return shown === undefined ? { kind: 'invalid' } : { kind: 'text', text: shown }
    }
    case 'date':
    case 'datetime': {
      const ok = typeof value === 'string' && (valueType === 'date' ? isCalendarDate(value) : isInstant(value))
      const shown = ok ? formatDateValue(value, valueType, locale) : undefined
      return shown === undefined ? { kind: 'invalid' } : { kind: 'text', text: shown }
    }
    case 'badge': {
      if (!isRecord(value)) {
        return { kind: 'invalid' }
      }
      const shown = text(value.text, 32)
      const color = value.color
      if (shown === undefined || (color !== undefined && (typeof color !== 'string' || !/^[a-z][a-z0-9-]*$/.test(color) || color.length > 32))) {
        return { kind: 'invalid' }
      }
      return { kind: 'badge', text: shown, color: badgeColor(color) }
    }
    default: {
      if (!isRecord(value)) {
        return { kind: 'invalid' }
      }
      const shown = text(value.label, 4000)
      const href = safeLocalHref(value.href)
      return shown === undefined || href === undefined ? { kind: 'invalid' } : { kind: 'link', text: shown, href }
    }
  }
}
