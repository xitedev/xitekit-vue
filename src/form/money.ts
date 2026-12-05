/**
 * Money field values (`money.schema.json`, §8.13): `{amount, currency}`,
 * `amount` a plain decimal string in major units. The input accepts digits,
 * one `.` or `,` and a leading `-`, with at most the allowed scale; what is
 * sent is always a valid `amount` (`12,5` becomes `12.50` for UAH), or
 * `null` for an empty input. Nothing is rounded: a keystroke that would go
 * past the allowed scale is refused.
 */

/** `money.schema.json#/$defs/amount`. */
export const AMOUNT = /^(?!-0(\.0+)?$)-?(0|[1-9][0-9]*)(\.[0-9]+)?$/
const CURRENCY = /^[A-Z]{3}$/
/** What the input may hold while typing. */
const PARTIAL = /^-?\d*(?:[.,]\d*)?$/

/**
 * ISO 4217 minor units that differ from the CLDR digits `Intl` reports
 * (spec S4: the canonical scale is the ISO 4217 minor unit).
 */
const ISO_MINOR_UNITS: Readonly<Record<string, number>> = Object.freeze({
  AFN: 2,
  ALL: 2,
  COP: 2,
  HUF: 2,
  IDR: 2,
  IQD: 3,
  IRR: 2,
  KPW: 2,
  LAK: 2,
  LBP: 2,
  MGA: 2,
  MMK: 2,
  PKR: 2,
  SOS: 2,
  SYP: 2,
  YER: 2,
})

export function isCurrency(value: unknown): value is string {
  return typeof value === 'string' && CURRENCY.test(value)
}

/** The canonical scale of a currency (ISO 4217 minor unit); 2 when unknown. */
export function currencyScale(currency: string): number {
  const iso = ISO_MINOR_UNITS[currency]
  if (iso !== undefined) {
    return iso
  }
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

/** Allowed scale: the field `precision` (0–8) when it is larger, else the canonical scale. */
export function maxScale(currency: string, precision: unknown): number {
  const scale = currencyScale(currency)
  return typeof precision === 'number' && Number.isInteger(precision) && precision >= 0 && precision <= 8 ? Math.max(scale, precision) : scale
}

/** Whether `text` may stand in the input while typing (`allowed` decimals at most). */
export function isPartialAmount(text: string, scale: number): boolean {
  if (text.length > 40 || !PARTIAL.test(text)) {
    return false
  }
  const decimals = text.split(/[.,]/)[1]
  return decimals === undefined || (scale > 0 && decimals.length <= scale)
}

/**
 * The wire amount of what was typed: separators normalized, leading zeros
 * and a bare sign or separator dropped, padded to the canonical scale;
 * `null` for nothing typed; `undefined` for text that is not an amount.
 */
export function normalizeAmount(text: string, canonical: number, scale: number): string | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === ',' || trimmed === '-.' || trimmed === '-,') {
    return null
  }
  if (!isPartialAmount(trimmed, scale)) {
    return undefined
  }
  const negative = trimmed.startsWith('-')
  const [whole = '', fraction = ''] = trimmed.replace(/^-/, '').split(/[.,]/)
  const integer = whole.replace(/^0+(?=\d)/, '') || '0'
  const decimals = fraction.padEnd(Math.min(canonical, scale), '0')
  let amount = decimals === '' ? integer : `${integer}.${decimals}`
  if (negative && /[1-9]/.test(amount)) {
    amount = `-${amount}`
  }
  return AMOUNT.test(amount) ? amount : undefined
}

/** A money wire value, or `undefined`. */
export function readMoney(value: unknown): { amount: string; currency: string } | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const record = value as Record<string, unknown>
  if (Object.keys(record).some((key) => key !== 'amount' && key !== 'currency')) {
    return undefined
  }
  return typeof record.amount === 'string' && record.amount.length <= 40 && AMOUNT.test(record.amount) && isCurrency(record.currency)
    ? { amount: record.amount, currency: record.currency }
    : undefined
}

/** An amount as an integer of `10^-scale` units. */
function units(amount: string, scale: number): bigint {
  const negative = amount.startsWith('-')
  const [whole, fraction = ''] = amount.replace(/^-/, '').split('.')
  const value = BigInt(whole + fraction.padEnd(scale, '0'))
  return negative ? -value : value
}

function scaleOf(amount: string): number {
  return amount.split('.')[1]?.length ?? 0
}

/**
 * Which `min` / `max` / `step` bound an amount breaks, if any (a courtesy
 * hint; the server checks). Bounds that are not amounts are ignored. The
 * spec does not say where `step` counts from, so it is checked only when
 * `min` is absent or itself a multiple of `step` (then 0 and `min` agree).
 */
export function amountBound(amount: string, bounds: { min?: unknown; max?: unknown; step?: unknown }): 'min' | 'max' | 'step' | undefined {
  if (!AMOUNT.test(amount)) {
    return undefined
  }
  const bound = (value: unknown): string | undefined => (typeof value === 'string' && AMOUNT.test(value) ? value : undefined)
  const min = bound(bounds.min)
  const max = bound(bounds.max)
  const step = bound(bounds.step)
  const scale = Math.max(scaleOf(amount), scaleOf(min ?? '0'), scaleOf(max ?? '0'), scaleOf(step ?? '0'))
  const value = units(amount, scale)
  if (min !== undefined && value < units(min, scale)) {
    return 'min'
  }
  if (max !== undefined && value > units(max, scale)) {
    return 'max'
  }
  const stepUnits = step === undefined ? 0n : units(step, scale)
  if (stepUnits > 0n && (min === undefined || units(min, scale) % stepUnits === 0n) && value % stepUnits !== 0n) {
    return 'step'
  }
  return undefined
}
