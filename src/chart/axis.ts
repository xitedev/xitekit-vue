import { numberFormat } from '../dashboard/format'
import type { ChartFormat } from './model'

/**
 * The value axis of a chart (D108): its ends, its ticks and the labels the
 * ticks show. Computed here rather than left to ECharts so the rules hold
 * exactly: a fitted axis never runs to zero for its own sake, a sent bound
 * is the exact end, data is never clipped, and tick labels never repeat.
 */

export interface AxisInput {
  /** Plotted values (stack sums for stacked charts). */
  values: readonly number[]
  /** `zero` keeps zero on the axis (bars, areas, stacks, `yScale: "zero"`). */
  mode: 'auto' | 'zero'
  min?: number
  max?: number
  /** Fraction digits the values are shown with; tick steps are whole multiples of that precision. */
  decimals?: number
  /** Wanted number of intervals between ticks. */
  intervals: number
  /** Keep the data off the plot edge (lines and scatter); bars, areas and stacks end at their data (D108 item 5). */
  margin?: boolean
}

export interface ValueAxis {
  min: number
  max: number
  ticks: number[]
  /** Fraction digits that keep every tick label distinct. */
  digits: number
}

/** A step of `mantissa × 10^exponent` with mantissa 1, 2 or 5, so ticks are exact decimals. */
interface Step {
  mantissa: 1 | 2 | 5
  exponent: number
}

const MANTISSAS = [1, 2, 5] as const
const MAX_DIGITS = 6
// Within the spec's "up to 10 %"; rounding outward to a tick step adds the rest.
const MARGIN = 0.05
const NARROWEST: Step = { mantissa: 1, exponent: -MAX_DIGITS }

function size(step: Step): number {
  return Number(`${step.mantissa}e${step.exponent}`)
}

function multiple(count: number, step: Step): number {
  return Number(`${count * step.mantissa}e${step.exponent}`)
}

function stepDigits(step: Step): number {
  return Math.max(0, -step.exponent)
}

/** The smallest 1-2-5 step at or above `rough`. */
function niceStep(rough: number): Step {
  let exponent = Math.floor(Math.log10(rough))
  for (;;) {
    for (const mantissa of MANTISSAS) {
      const step = { mantissa, exponent }
      if (size(step) >= rough * (1 - 1e-9)) {
        return step
      }
    }
    exponent += 1
  }
}

function smaller(step: Step): Step {
  const index = MANTISSAS.indexOf(step.mantissa)
  return index > 0 ? { mantissa: MANTISSAS[index - 1]!, exponent: step.exponent } : { mantissa: 5, exponent: step.exponent - 1 }
}

function coarser(a: Step, b: Step): Step {
  return size(a) >= size(b) ? a : b
}

function ticksWithin(min: number, max: number, step: Step): number[] {
  const unit = size(step)
  const first = Math.ceil(min / unit - 1e-9)
  const last = Math.floor(max / unit + 1e-9)
  const ticks: number[] = []
  for (let count = first; count <= last && ticks.length <= 1000; count++) {
    ticks.push(multiple(count, step))
  }
  return ticks
}

/** The axis of `input`, or undefined when there is nothing to fit. */
export function fitAxis(input: AxisInput): ValueAxis | undefined {
  const values = input.values.filter(Number.isFinite)
  const bounds = [input.min, input.max].filter((bound) => bound !== undefined)
  if (values.length === 0 || !bounds.every(Number.isFinite)) {
    return undefined
  }
  const dataMin = Math.min(...values)
  const dataMax = Math.max(...values)
  const zero = input.mode === 'zero'
  // A side is fixed when a bound (or zero, for `zero`) sets its extent: the axis ends exactly there.
  let fixedLow = input.min !== undefined && input.min <= dataMin ? input.min : undefined
  let fixedHigh = input.max !== undefined && input.max >= dataMax ? input.max : undefined
  let low = Math.min(dataMin, input.min ?? dataMin)
  let high = Math.max(dataMax, input.max ?? dataMax)
  if (zero) {
    if (low >= 0) {
      fixedLow = 0
    }
    if (high <= 0 && fixedHigh === undefined) {
      fixedHigh = 0
    }
    low = Math.min(low, 0)
    high = Math.max(high, 0)
  }
  const positive = low >= 0
  const negative = high <= 0
  if (!Number.isFinite(high - low)) {
    return undefined
  }
  if (low === high) {
    if (low === 0) {
      return fixedHigh === 0 && fixedLow !== 0 ? finish(-1, 0, undefined, 0, input) : finish(0, 1, fixedLow, undefined, input)
    }
    const spread = Math.abs(low) * 0.1
    low = fixedLow ?? low - spread
    high = fixedHigh ?? high + spread
  } else {
    const pad = input.margin === false ? 0 : (high - low) * MARGIN
    low = fixedLow ?? low - pad
    high = fixedHigh ?? high + pad
  }
  // Never past zero for its own sake: all-positive data keeps the axis at or above zero.
  if (positive) {
    low = Math.max(low, 0)
  }
  if (negative) {
    high = Math.min(high, 0)
  }
  return finish(low, high, fixedLow, fixedHigh, input)
}

function finish(low: number, high: number, fixedLow: number | undefined, fixedHigh: number | undefined, input: AxisInput): ValueAxis {
  const precision = input.decimals === undefined ? NARROWEST : { mantissa: 1 as const, exponent: -input.decimals }
  let step = coarser(coarser(niceStep((high - low) / Math.max(1, input.intervals)), precision), NARROWEST)
  for (;;) {
    const unit = size(step)
    const ends = { min: fixedLow ?? multiple(Math.floor(low / unit + 1e-9), step), max: fixedHigh ?? multiple(Math.ceil(high / unit - 1e-9), step) }
    // Values far below the step's epsilon would round onto the minimum: keep the axis open by one step.
    if (ends.max <= ends.min) {
      ends.max = fixedHigh ?? ends.min + unit
    }
    const ticks = ticksWithin(ends.min, ends.max, step)
    // Fewer than two ticks inside the axis: a finer step, past `decimals` if need be (the axis alone shows more digits).
    if (ticks.length >= 2 || size(step) <= size(NARROWEST)) {
      if (ticks.length < 2) {
        return { ...ends, ticks: [ends.min, ends.max], digits: endDigits(ends.min, ends.max) }
      }
      return { ...ends, ticks, digits: stepDigits(step) }
    }
    step = smaller(step)
  }
}

/** Fraction digits that tell two close ends apart. */
function endDigits(min: number, max: number): number {
  for (let digits = 0; digits < 20; digits++) {
    if (min.toFixed(digits) !== max.toFixed(digits)) {
      return digits
    }
  }
  return 20
}

/** The fraction digits a value format shows: `decimals`, the currency's own digits for money. */
export function formatDecimals(format: ChartFormat, locale: string): number | undefined {
  if (format.style === 'money') {
    try {
      return numberFormat(locale, { style: 'currency', currency: format.currency }).resolvedOptions().maximumFractionDigits
    } catch {
      return 2
    }
  }
  return format.decimals
}

function styleOptions(format: ChartFormat): Intl.NumberFormatOptions {
  if (format.style === 'money') {
    return { style: 'currency', currency: format.currency }
  }
  return format.style === 'percent' ? { style: 'unit', unit: 'percent' } : {}
}

function labelsWith(ticks: readonly number[], locale: string, options: Intl.NumberFormatOptions): string[] | undefined {
  try {
    const intl = numberFormat(locale, { ...options, roundingMode: 'halfExpand' } as Intl.NumberFormatOptions)
    return ticks.map((tick) => intl.format(tick))
  } catch {
    return undefined
  }
}

function distinct(labels: readonly string[]): boolean {
  return new Set(labels).size === labels.length
}

/**
 * Tick labels, all distinct: compact notation for large figures while it
 * keeps them apart, otherwise the fewest fraction digits the ticks need.
 */
export function tickLabels(axis: Pick<ValueAxis, 'ticks' | 'digits'>, format: ChartFormat, locale: string): string[] {
  const base = styleOptions(format)
  const largest = Math.max(...axis.ticks.map(Math.abs))
  if (largest >= 10_000) {
    // Compact only when lossless too: "$2M" for 1,500,000 would be distinct but wrong.
    const exact = labelsWith(axis.ticks, locale, { ...base, notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 6 })
    for (const fraction of [0, 1, 2]) {
      const compact = labelsWith(axis.ticks, locale, { ...base, notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: fraction })
      if (compact !== undefined && exact !== undefined && distinct(compact) && compact.every((label, index) => label === exact[index])) {
        return compact
      }
    }
  }
  const digits = Math.min(axis.digits, 20)
  // Whole ticks stay whole ("$41"); fractional ones show the format's own digits ("$41.40", "41.50").
  const decimals = formatDecimals(format, locale)
  const shown = decimals !== undefined && digits > 0 ? Math.max(digits, decimals) : digits
  const least = decimals === undefined ? 0 : shown
  return labelsWith(axis.ticks, locale, { ...base, minimumFractionDigits: least, maximumFractionDigits: shown }) ?? axis.ticks.map((tick) => tick.toFixed(digits))
}
