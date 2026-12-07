import { formatString, numberFormat } from '../dashboard/format'
import { datetimeView, instantOptions } from '../datetime'
import type { ChartFormat, ChartXType, ChartXUnit, Figure } from './model'

/**
 * Display of chart values (D78 `valueFormat`) and time-axis labels. Tooltips
 * and the table view show the figure the server sent, digit for digit;
 * axes may use compact notation on the plotted float.
 */

function fractionDigits(figure: Figure): number {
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

/** A value-axis tick: compact notation, at most one fraction digit. */
export function formatTick(value: number, format: ChartFormat, locale: string): string {
  const base = format.style === 'money' ? { style: 'currency', currency: format.currency } : format.style === 'percent' ? { style: 'unit', unit: 'percent' } : {}
  try {
    return numberFormat(locale, { ...base, notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 } as Intl.NumberFormatOptions).format(value)
  } catch {
    return String(value)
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
export function axisLabel(label: string, xType: ChartXType, unit: ChartXUnit, locale: string): string {
  if (xType === 'category') {
    return label
  }
  const date = instant(label, xType)
  // D88: instants in `xk.datetime.timeZone` (else the browser's); dates are never converted.
  const view = datetimeView()
  const timeZone = xType === 'date' ? 'UTC' : view.timeZone
  if (unit === 'quarter') {
    const month = Number(dateFormat('en-US', { month: 'numeric', timeZone }).format(date)) - 1
    const year = dateFormat(locale, { year: 'numeric', timeZone }).format(date)
    return `Q${Math.floor(month / 3) + 1} ${year}`
  }
  const unitOptions = xType === 'date' && unit === 'hour' ? UNIT_OPTIONS.day : UNIT_OPTIONS[unit]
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
  const date = instant(label, xType)
  return xType === 'date'
    ? dateFormat(locale, { dateStyle: datetimeView().dateStyle, timeZone: 'UTC' }).format(date)
    : dateFormat(locale, instantOptions(true)).format(date)
}
