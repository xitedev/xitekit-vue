import { safeHref } from '../security/href'
import { isMasked } from '../security/masked'
import type { Cell, Column } from '../spec'
import { formatStatValue, isMoneyValue } from './format'

/**
 * What a read-only table cell shows. Every value is plain text the template
 * interpolates (escaped); there is no HTML anywhere (§8.2).
 */
export interface CellView {
  text: string
  /** Render as a badge (badge columns). */
  badge: boolean
  /** Nuxt UI color of a badge; unknown color tokens are `neutral`. */
  color: BadgeColor
  /** A display link (`href`, `safeHref`); absent when unsafe or masked. */
  href?: string
  /** `v` is a mask string: nothing but the mask is shown. */
  masked: boolean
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

function badgeColor(value: unknown): BadgeColor {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(COLORS, value) ? COLORS[value]! : 'neutral'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function scalarText(value: unknown, locale: string): string {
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
    return value ? '✓' : '✗'
  }
  if (Array.isArray(value)) {
    return value.map((item) => scalarText(item, locale)).filter((item) => item !== '').join(', ')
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

/**
 * Display of one cell of a read-only table widget:
 * - a masked cell (`masked` other than `false`/absent, `isMasked`) shows
 *   its mask string `v` and nothing
 *   else: no `text`, `formatted`, `href`, `tooltip` or anything a server
 *   might have added against the contract;
 * - otherwise `formatted`, else `text`, else `v` as text (money and arrays
 *   formatted, many-relation `items` as their labels);
 * - `href` only when it passes `safeHref`.
 */
export function cellView(column: Pick<Column, 'type'>, cell: Cell | undefined, locale: string): CellView {
  const badge = column.type === 'badge'
  if (!isRecord(cell)) {
    return { text: '', badge: false, color: 'neutral', masked: false }
  }
  if (isMasked(cell.masked)) {
    return {
      text: typeof cell.v === 'string' ? cell.v : '',
      badge,
      color: badgeColor(cell.color),
      masked: true,
    }
  }
  let text: string
  if (typeof cell.formatted === 'string') {
    text = cell.formatted
  } else if (typeof cell.text === 'string') {
    text = cell.text
  } else if (Array.isArray(cell.items)) {
    text = cell.items
      .map((item) => (isRecord(item) && typeof item.label === 'string' ? item.label : ''))
      .filter((label) => label !== '')
      .join(', ')
  } else {
    text = scalarText(cell.v, locale)
  }
  const view: CellView = { text, badge, color: badgeColor(cell.color), masked: false }
  const href = safeHref(cell.href)
  if (href !== undefined) {
    view.href = href
  }
  return view
}
