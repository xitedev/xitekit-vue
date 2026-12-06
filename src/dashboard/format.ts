import type { StatValue, Tone } from '../spec'

/**
 * Number rules of the wire (D19) and their display. The server sends values,
 * never display text; the client formats them with the display locale
 * through `Intl.NumberFormat`. Decimal strings are formatted as strings
 * (Intl.NumberFormat v3 string input), so no figure goes through a float.
 */

/** `common.schema.json#/$defs/decimal`: canonical non-integral decimal string. */
export const DECIMAL_PATTERN = /^-?(0|[1-9][0-9]*)\.[0-9]*[1-9]$/

/** `money.schema.json#/$defs/amount`: a decimal amount string. */
const AMOUNT_PATTERN = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/
const CURRENCY_PATTERN = /^[A-Z]{3}$/

export interface MoneyValue {
  amount: string
  currency: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isDecimalString(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 40 && DECIMAL_PATTERN.test(value)
}

export function isMoneyValue(value: unknown): value is MoneyValue {
  return (
    isRecord(value) &&
    Object.keys(value).every((key) => key === 'amount' || key === 'currency') &&
    typeof value.amount === 'string' &&
    value.amount.length <= 40 &&
    AMOUNT_PATTERN.test(value.amount) &&
    typeof value.currency === 'string' &&
    CURRENCY_PATTERN.test(value.currency)
  )
}

/** A stat value in one of its three encodings (D19). */
export function isStatValue(value: unknown): value is StatValue {
  return (typeof value === 'number' && Number.isSafeInteger(value)) || isDecimalString(value) || isMoneyValue(value)
}

function fractionDigits(decimal: string): number {
  const dot = decimal.indexOf('.')
  return dot < 0 ? 0 : Math.min(decimal.length - dot - 1, 100)
}

/**
 * `Intl.NumberFormat` for `locale`, retried with `en` when Intl rejects the
 * locale. Anything else that throws (an unknown currency) throws again and
 * the caller shows no figure.
 */
export function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options)
  } catch {
    return new Intl.NumberFormat('en', options)
  }
}

// TypeScript's lib types `format` as number | bigint; Intl.NumberFormat v3
// also takes a numeric string and keeps every digit of it.
export function formatString(format: Intl.NumberFormat, value: string): string {
  return (format.format as unknown as (value: string) => string)(value)
}

/** Formats a number or decimal string, keeping the digits the server sent. */
function formatNumber(value: number | string, locale: string, options: Intl.NumberFormatOptions = {}): string {
  if (typeof value === 'number') {
    return numberFormat(locale, options).format(value)
  }
  const digits = fractionDigits(value)
  return formatString(numberFormat(locale, { ...options, minimumFractionDigits: digits, maximumFractionDigits: digits }), value)
}

/** Money as currency with the CLDR display scale and HALF_UP rounding. */
export function formatMoney(amount: string, currency: string, locale: string): string {
  // `roundingMode` (Intl.NumberFormat v3) is missing from TypeScript's lib types.
  const options = { style: 'currency', currency, roundingMode: 'halfExpand' } as Intl.NumberFormatOptions
  return formatString(numberFormat(locale, options), amount)
}

/**
 * Display text of a stat value, or `undefined` when the value is not one of
 * the D19 encodings (a fractional JSON number, `"128"`, `1e21`, ...) or Intl
 * cannot format it (an unknown currency): the renderer then shows a dash
 * instead of guessing.
 */
export function formatStatValue(value: unknown, locale: string): string | undefined {
  try {
    if (typeof value === 'number') {
      return Number.isSafeInteger(value) ? formatNumber(value, locale) : undefined
    }
    if (isDecimalString(value)) {
      return formatNumber(value, locale)
    }
    if (isMoneyValue(value)) {
      return formatMoney(value.amount, value.currency, locale)
    }
  } catch {
    return undefined
  }
  return undefined
}

/**
 * Display text of a numeric table cell `v` (`format: number`, `percent`,
 * `id`): a safe integer or a canonical decimal string (kept as a string,
 * D19, D68). `percent` reads `v` as a percentage (`12.5` is
 * 12.5 %), like a stat delta with `unit: "percent"`. `id` is shown without
 * grouping. `undefined` for anything else (the caller shows `v` as text).
 */
export function formatCellNumber(value: unknown, locale: string, format: 'number' | 'percent' | 'id'): string | undefined {
  const options: Intl.NumberFormatOptions =
    format === 'percent' ? { style: 'unit', unit: 'percent' } : format === 'id' ? { useGrouping: false } : {}
  try {
    if (typeof value === 'number') {
      return Number.isSafeInteger(value) ? formatNumber(value, locale, options) : undefined
    }
    if (isDecimalString(value)) {
      return formatNumber(value, locale, options)
    }
  } catch {
    return undefined
  }
  return undefined
}

const TONES: readonly Tone[] = ['success', 'danger', 'warning', 'neutral', 'info']

/** Nuxt UI color of a tone. `danger` is the palette entry of notification `error`. */
export const TONE_COLORS = {
  success: 'success',
  danger: 'error',
  warning: 'warning',
  neutral: 'neutral',
  info: 'info',
} as const satisfies Record<Tone, string>

export interface FormattedDelta {
  direction: 'up' | 'down' | 'flat'
  tone: Tone
  /** The magnitude, formatted; the sign is the direction. */
  text: string
  /** Dictionary key of the accessible direction label. */
  labelKey: 'ui.dashboard.delta_up' | 'ui.dashboard.delta_down' | 'ui.dashboard.delta_flat'
  /** The comparison period (D64), plain text shown after the change. */
  period?: string
}

const DELTA_LABEL_MAX = 60
const NOT_BLANK = /\S/

// One line: no C0/C1 control characters, no line or paragraph separators.
function isLineChar(char: string): boolean {
  const code = char.codePointAt(0)!
  return code > 0x1f && (code < 0x7f || code > 0x9f) && code !== 0x2028 && code !== 0x2029
}

/** A valid `delta.label` (D64): 1 to 60 code points, one line, not blank. */
export function isDeltaLabel(value: unknown): value is string {
  if (typeof value !== 'string' || !NOT_BLANK.test(value)) {
    return false
  }
  const chars = [...value]
  return chars.length <= DELTA_LABEL_MAX && chars.every(isLineChar)
}

function isNumberMagnitude(value: unknown): value is number | string {
  return (
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) ||
    (isDecimalString(value) && !value.startsWith('-'))
  )
}

function isMoneyMagnitude(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 40 && AMOUNT_PATTERN.test(value) && !value.startsWith('-')
}

/**
 * Display of a stat delta (`{value, direction, tone?, unit?}`), or
 * `undefined` when it does not follow the spec (unknown direction, a
 * negative or wrongly encoded magnitude); an invalid delta is not shown.
 * - `unit: "percent"`: the magnitude is a percentage (`"12.5"` is 12.5 %);
 * - a money stat without `unit`: an amount string in the stat's currency;
 * - otherwise a number in the unit of the stat value.
 * An unknown `tone` is `neutral`. A zero `up`/`down` (invalid per spec) is
 * shown as `flat` with a neutral tone. A `label` that breaks D64 makes the
 * delta invalid.
 */
export function formatDelta(delta: unknown, stat: StatValue | unknown, locale: string): FormattedDelta | undefined {
  if (!isRecord(delta)) {
    return undefined
  }
  const direction = delta.direction
  if (direction !== 'up' && direction !== 'down' && direction !== 'flat') {
    return undefined
  }
  if (delta.label !== undefined && !isDeltaLabel(delta.label)) {
    return undefined
  }
  const period = delta.label === undefined ? {} : { period: delta.label }
  const tone: Tone = TONES.includes(delta.tone as Tone) ? (delta.tone as Tone) : 'neutral'
  const value = delta.value
  let text: string | undefined
  try {
    if (delta.unit === 'percent') {
      text = isNumberMagnitude(value) ? formatNumber(value, locale, { style: 'unit', unit: 'percent' }) : undefined
    } else if (delta.unit !== undefined) {
      text = undefined
    } else if (isMoneyValue(stat)) {
      text = isMoneyMagnitude(value) ? formatMoney(value, stat.currency, locale) : undefined
    } else {
      text = isNumberMagnitude(value) ? formatNumber(value, locale) : undefined
    }
  } catch {
    text = undefined
  }
  if (text === undefined) {
    return undefined
  }
  // `up`/`down` need a non-zero magnitude (invalid otherwise). A zero change
  // is shown without an arrow, as flat and neutral, never as a rise or fall.
  if (direction !== 'flat' && Number(value) === 0) {
    return { direction: 'flat', tone: 'neutral', text, labelKey: 'ui.dashboard.delta_flat', ...period }
  }
  return { direction, tone, text, labelKey: `ui.dashboard.delta_${direction}`, ...period }
}

/** `column.schema.json#/$defs/formatOptions` without `pattern` (dates) and `asLink` (links). */
export interface FigureOptions {
  precision?: number
  hideZero?: boolean
  showSign?: boolean
  hideSymbol?: boolean
}

/** Reads the figure keys of a column's `formatOptions`; anything malformed is left out. */
export function figureOptions(value: unknown): FigureOptions {
  if (!isRecord(value)) {
    return {}
  }
  const out: FigureOptions = {}
  if (typeof value.precision === 'number' && Number.isInteger(value.precision) && value.precision >= 0 && value.precision <= 8) {
    out.precision = value.precision
  }
  for (const key of ['hideZero', 'showSign', 'hideSymbol'] as const) {
    if (value[key] === true) {
      out[key] = true
    }
  }
  return out
}

/** A figure or money amount that is zero (`0`, `"0.00"`, `{amount: "0"}`). */
export function isZeroFigure(value: unknown): boolean {
  const amount = isMoneyValue(value) ? value.amount : value
  if (typeof amount === 'number') {
    return amount === 0
  }
  return typeof amount === 'string' && /^-?0(\.0+)?$/.test(amount)
}

/** A figure shown with `formatOptions`: the text, and whether it shows as zero after rounding. */
export interface FigureText {
  text: string
  zero: boolean
}

/**
 * A number, percent or money cell value formatted with the column's
 * `formatOptions` (`precision`, `showSign`, `hideSymbol`) in the display
 * locale, digits kept as strings (D19). `undefined` when the value does not
 * fit the format (the caller falls back to the server text).
 */
export function formatFigureWith(value: unknown, format: 'number' | 'percent' | 'money', locale: string, options: FigureOptions): FigureText | undefined {
  // `negative` keeps a value that rounds to zero from showing as `-0`.
  const sign = { signDisplay: options.showSign ? 'exceptZero' : 'negative' }
  const digits = (scale: number) => ({ minimumFractionDigits: scale, maximumFractionDigits: scale, roundingMode: 'halfExpand' })
  // Half-up away from zero rounds to zero exactly below half a unit of the last shown digit.
  const zero = (amount: string | number, scale: number) => Math.abs(Number(amount)) < 0.5 * 10 ** -scale
  try {
    if (format === 'money') {
      if (!isMoneyValue(value)) {
        return undefined
      }
      const currencyDigits = numberFormat(locale, { style: 'currency', currency: value.currency }).resolvedOptions().maximumFractionDigits ?? 2
      const scale = options.precision ?? currencyDigits
      const intl = numberFormat(locale, {
        ...(options.hideSymbol ? {} : { style: 'currency', currency: value.currency }),
        ...digits(scale),
        ...sign,
      } as Intl.NumberFormatOptions)
      return { text: formatString(intl, value.amount), zero: zero(value.amount, scale) }
    }
    if (!((typeof value === 'number' && Number.isSafeInteger(value)) || isDecimalString(value))) {
      return undefined
    }
    const base: Intl.NumberFormatOptions = format === 'percent' ? { style: 'unit', unit: 'percent' } : {}
    const scale = options.precision ?? (typeof value === 'string' ? fractionDigits(value) : 0)
    const intl = numberFormat(locale, { ...base, ...digits(scale), ...sign } as Intl.NumberFormatOptions)
    return { text: typeof value === 'number' ? intl.format(value) : formatString(intl, value), zero: zero(value, scale) }
  } catch {
    return undefined
  }
}
