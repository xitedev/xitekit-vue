import { safeLocalHref } from '../security/href'
import { isIconToken } from './cells'
import { DECIMAL_PATTERN, TONE_COLORS } from './format'
import { statDisplay, type StatDisplay } from './stat'

/**
 * List and progress widgets (D119). Readers ignore keys they do not know
 * (D115) and fail closed on anything that breaks a known key's rules.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length > 0 && Array.from(value).length <= max ? value : undefined
}

export const MAX_LIST_ITEMS = 50

export interface ListItemView {
  label: string
  description?: string
  icon?: string
  href?: string
  /** The value under the stat rules (D19, D55); `invalid` shows a dash. */
  value?: StatDisplay
}

/**
 * The rows of a list, or `undefined` when the list itself breaks the
 * contract (not an array, more than 50 rows, a row without its label). A
 * row value that breaks its encoding, or a row that carries `masked`
 * (values are never masked, D119 item 4), shows a dash.
 */
export function readListItems(value: unknown, locale: string): ListItemView[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_LIST_ITEMS) {
    return undefined
  }
  const items: ListItemView[] = []
  for (const raw of value) {
    if (!isRecord(raw)) {
      return undefined
    }
    const label = text(raw.label, 200)
    if (label === undefined) {
      return undefined
    }
    const item: ListItemView = { label }
    const description = text(raw.description, 500)
    if (description !== undefined) {
      item.description = description
    }
    if (isIconToken(raw.icon)) {
      item.icon = raw.icon
    }
    const href = raw.valueType === 'link' ? undefined : safeLocalHref(raw.href)
    if (href !== undefined) {
      item.href = href
    }
    if ('masked' in raw) {
      item.value = { kind: 'invalid' }
    } else if ('value' in raw) {
      item.value = statDisplay({ valueType: raw.valueType, value: raw.value }, locale, raw.href !== undefined)
    } else if (raw.valueType !== undefined) {
      item.value = { kind: 'invalid' }
    }
    items.push(item)
  }
  return items
}

/** `progressNumber`: a non-negative safe integer or a canonical decimal string (D68). */
function progressNumber(value: unknown): string | undefined {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? String(value) : undefined
  }
  return typeof value === 'string' && value.length <= 40 && DECIMAL_PATTERN.test(value) && !value.startsWith('-') ? value : undefined
}

/** A non-negative decimal string as an integer scaled by `10^scale`. */
function scaled(value: string, scale: number): bigint {
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole! + fraction.padEnd(scale, '0'))
}

export type ProgressTone = keyof typeof TONE_COLORS

export interface ProgressView {
  /** For `aria-valuenow` and `aria-valuemax`. */
  value: number
  max: number
  /** `floor(100 × value / max)`, exact. */
  percent: number
  valueText?: string
  tone?: ProgressTone
}

/**
 * A bar's reading (`{value, max, valueText?, tone?}`), or `undefined` when
 * it breaks D119 item 2 (`max` 0, `value` over `max`, a negative or
 * fractional number). An unknown tone is absent (D115).
 */
export function readProgress(part: JsonRecord): ProgressView | undefined {
  const value = progressNumber(part.value)
  const max = progressNumber(part.max)
  if (value === undefined || max === undefined) {
    return undefined
  }
  const scale = Math.max(value.split('.')[1]?.length ?? 0, max.split('.')[1]?.length ?? 0)
  const v = scaled(value, scale)
  const m = scaled(max, scale)
  if (m <= 0n || v > m) {
    return undefined
  }
  const view: ProgressView = { value: Number(value), max: Number(max), percent: Number((100n * v) / m) }
  if ('valueText' in part) {
    const shown = text(part.valueText, 64)
    if (shown === undefined) {
      return undefined
    }
    view.valueText = shown
  }
  if (typeof part.tone === 'string' && part.tone in TONE_COLORS) {
    view.tone = part.tone as ProgressTone
  }
  return view
}

/** Body of a lazy list (`{items}`), unknown keys ignored. */
export function readListResponse(body: unknown): { items: unknown } | undefined {
  return isRecord(body) && Array.isArray(body.items) ? { items: body.items } : undefined
}

/** Body of a lazy progress widget, unknown keys ignored; checked by `readProgress`. */
export function readProgressResponse(body: unknown): JsonRecord | undefined {
  if (!isRecord(body) || readProgress(body) === undefined) {
    return undefined
  }
  const { value, max, valueText, tone } = body
  return { value, max, ...(valueText !== undefined ? { valueText } : {}), ...(tone !== undefined ? { tone } : {}) }
}
