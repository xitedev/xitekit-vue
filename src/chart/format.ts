import { formatString, numberFormat } from '../dashboard/format'
import { dateLocale, datetimeView, formatInstant } from '../datetime'
import type { ChartFormat, ChartXType, ChartXUnit, Figure } from './model'

/**
 * Display of chart values (D78 `valueFormat`) and time-axis labels. Tooltips
 * and the table view show the figure the server sent, digit for digit;
 * axis ticks are chosen and labelled in `axis.ts` (D108).
 */

export function fractionDigits(figure: Figure): number {
  const text = String(figure)
  const dot = text.indexOf('.')
  return dot < 0 ? 0 : text.length - dot - 1
}

function options(format: ChartFormat, figure: Figure | undefined): Intl.NumberFormatOptions {
  if (format.style === 'money') {
    // `roundingMode` (Intl.NumberFormat v3) is missing from TypeScript's lib types.
    return { style: 'currency', currency: format.currency, roundingMode: 'halfExpand' } as Intl.NumberFormatOptions
  }
  const base: Intl.NumberFormatOptions = format.style === 'percent' ? { style: 'unit', unit: 'percent' } : {}
  if (format.decimals !== undefined) {
    return { ...base, minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals, roundingMode: 'halfExpand' } as Intl.NumberFormatOptions
  }
  if (figure === undefined) {
    return base
  }
  const digits = Math.min(fractionDigits(figure), 100)
  return { ...base, minimumFractionDigits: digits, maximumFractionDigits: digits }
}

/** A value as the tooltip and the table view show it; the figure as sent when Intl refuses it. */
export function formatFigure(figure: Figure, format: ChartFormat, locale: string): string {
  try {
    const intl = numberFormat(locale, options(format, figure))
    return typeof figure === 'number' ? intl.format(figure) : formatString(intl, figure)
  } catch {
    return String(figure)
  }
}

/** A plain number (the scatter x value). */
export function formatPlain(figure: Figure, locale: string): string {
  return formatFigure(figure, { style: 'number' }, locale)
}

function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, options)
  } catch {
    return new Intl.DateTimeFormat('en', options)
  }
}

function instant(label: string, xType: ChartXType): Date {
  return new Date(xType === 'date' ? `${label}T00:00:00Z` : label)
}

/** D252 `numeric`: month numbers in place of names. */
const GREGORIAN: Intl.DateTimeFormatOptions = { calendar: 'gregory', numberingSystem: 'latn' }

const NUMERIC_UNIT_OPTIONS: Record<Exclude<ChartXUnit, 'quarter'>, Intl.DateTimeFormatOptions> = {
  hour: { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', ...GREGORIAN },
  day: { day: '2-digit', month: '2-digit', ...GREGORIAN },
  week: { day: '2-digit', month: '2-digit', ...GREGORIAN },
  month: { month: '2-digit', year: 'numeric', ...GREGORIAN },
  year: { year: 'numeric', ...GREGORIAN },
}

const UNIT_OPTIONS: Record<Exclude<ChartXUnit, 'quarter'>, Intl.DateTimeFormatOptions> = {
  hour: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
  day: { day: 'numeric', month: 'short' },
  week: { day: 'numeric', month: 'short' },
  month: { month: 'short', year: 'numeric' },
  year: { year: 'numeric' },
}

/**
 * A category label as the axis shows it. `date` labels are calendar days and
 * are shown as sent (no time-zone conversion); `datetime` labels are instants
 * shown in the browser's zone.
 */
export function axisLabel(label: string, xType: ChartXType, unit: ChartXUnit, interfaceLocale: string): string {
  if (xType === 'category') {
    return label
  }
  const date = instant(label, xType)
  // D88: instants in `xk.datetime.timeZone` (else the browser's); dates are never converted.
  const view = datetimeView()
  const locale = dateLocale(interfaceLocale, view)
  const timeZone = xType === 'date' ? 'UTC' : view.timeZone
  if (unit === 'quarter') {
    const month = Number(dateFormat('en-US', { month: 'numeric', timeZone }).format(date)) - 1
    const year = dateFormat(locale, { year: 'numeric', timeZone, ...(view.dateStyle === 'numeric' ? GREGORIAN : {}) }).format(date)
    return `Q${Math.floor(month / 3) + 1} ${year}`
  }
  const units = view.dateStyle === 'numeric' ? NUMERIC_UNIT_OPTIONS : UNIT_OPTIONS
  const unitOptions = xType === 'date' && unit === 'hour' ? units.day : units[unit]
  const hourCycle = xType === 'datetime' && unit === 'hour' && view.hourCycle ? { hourCycle: view.hourCycle } : {}
  return dateFormat(locale, { ...unitOptions, ...hourCycle, timeZone }).format(date)
}

/** A category label in full, for the tooltip and the table view. */
export function fullLabel(label: string, xType: ChartXType, unit: ChartXUnit, locale: string): string {
  if (xType === 'category') {
    return label
  }
  if (unit === 'month' || unit === 'quarter' || unit === 'year') {
    return axisLabel(label, xType, unit, locale)
  }
  return formatInstant(instant(label, xType), xType !== 'date', locale, xType === 'date' ? 'UTC' : undefined)
}
