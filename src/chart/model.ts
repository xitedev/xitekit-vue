import { isIdentifier } from '../dashboard/model'
import { isDecimalString } from '../dashboard/format'
import { safeWidgetUrl } from '../security/href'
import { validRefreshMs } from './refresh'

/**
 * The chart widget of D78 as the renderer reads it. Everything the server
 * sends is checked here, before anything is drawn: the widget keys, the
 * data per kind (the spec's `chartProblems` rules), and every figure (a safe
 * integer or a canonical decimal string, D68). A chart that breaks a rule is
 * not drawn; the widget shows its error state.
 */

export const CHART_KINDS = ['line', 'area', 'bar', 'bar_horizontal', 'radar', 'pie', 'donut', 'funnel', 'scatter', 'gauge', 'waterfall'] as const
export type ChartKind = (typeof CHART_KINDS)[number]
export type ChartXType = 'category' | 'date' | 'datetime'
export type ChartXUnit = 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'
export type ChartHeight = 'sm' | 'md' | 'lg'

/** A figure as sent: a safe integer or a canonical decimal string. */
export type Figure = number | string

export interface ChartFormat {
  style: 'number' | 'percent' | 'money'
  currency?: string
  decimals?: number
}

export interface CategorySeries {
  key: string
  label: string
  color?: string
  values: (Figure | null)[]
}

export interface ScatterSeries {
  key: string
  label: string
  color?: string
  points: { x: Figure; y: Figure }[]
}

export type ChartData =
  /** `totals` only on a waterfall (D228): ascending label indexes drawn from zero to the running sum. */
  | { group: 'category'; labels: string[]; series: CategorySeries[]; totals?: number[] }
  | { group: 'scatter'; series: ScatterSeries[] }
  | { group: 'gauge'; value: Figure; min: Figure; max: Figure }

/** The widget without its data: what stays the same across refreshes. */
export interface ChartSpec {
  id: string
  title: string
  description?: string
  kind: ChartKind
  stacked: boolean
  xType: ChartXType
  xUnit: ChartXUnit
  xLabel?: string
  yLabel?: string
  height: ChartHeight
  legend?: boolean
  format: ChartFormat
  /** Value axis of an unstacked line or scatter (D108); stays `auto` elsewhere and is unused there. */
  yScale: 'auto' | 'zero'
  yMin?: Figure
  yMax?: Figure
}

export type ChartView =
  | { source: 'embedded'; spec: ChartSpec; data: ChartData }
  | { source: 'lazy'; spec: ChartSpec; url: string; refreshMs?: number }
  | { source: 'invalid'; title?: string }

export const CATEGORY_KINDS: ReadonlySet<ChartKind> = new Set(['line', 'area', 'bar', 'bar_horizontal', 'radar'])
export const PART_KINDS: ReadonlySet<ChartKind> = new Set(['pie', 'donut', 'funnel'])
const STACKABLE: ReadonlySet<ChartKind> = new Set(['line', 'area', 'bar', 'bar_horizontal'])
const AXIS_TITLES: ReadonlySet<ChartKind> = new Set(['line', 'area', 'bar', 'bar_horizontal', 'scatter', 'waterfall'])
const X_UNITS: readonly ChartXUnit[] = ['hour', 'day', 'week', 'month', 'quarter', 'year']
const COLOR = /^[a-z][a-z0-9-]*$/
const CURRENCY = /^[A-Z]{3}$/
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const INSTANT = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/
const MAX_LABELS = 1000
const MAX_SERIES = 20
const MAX_POINTS = 1000
const MAX_PART_LABELS = 50
const MAX_WATERFALL_LABELS = 100

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function plainText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= max
}

function isFigure(value: unknown): value is Figure {
  return (typeof value === 'number' && Number.isSafeInteger(value)) || isDecimalString(value)
}

/** Exact comparison of two figures (no float rounding of long decimals). */
export function compareFigures(a: Figure, b: Figure): number {
  const [aInt, aFrac] = split(a)
  const [bInt, bFrac] = split(b)
  const aNeg = aInt.startsWith('-')
  const bNeg = bInt.startsWith('-')
  if (aNeg !== bNeg) {
    return aNeg ? -1 : 1
  }
  const magnitude = compareMagnitude(aInt.replace('-', ''), aFrac, bInt.replace('-', ''), bFrac)
  return aNeg ? -magnitude : magnitude
}

function split(figure: Figure): [string, string] {
  const text = String(figure)
  const dot = text.indexOf('.')
  return dot < 0 ? [text, ''] : [text.slice(0, dot), text.slice(dot + 1)]
}

function compareMagnitude(aInt: string, aFrac: string, bInt: string, bFrac: string): number {
  if (aInt.length !== bInt.length) {
    return aInt.length < bInt.length ? -1 : 1
  }
  if (aInt !== bInt) {
    return aInt < bInt ? -1 : 1
  }
  const width = Math.max(aFrac.length, bFrac.length)
  const a = aFrac.padEnd(width, '0')
  const b = bFrac.padEnd(width, '0')
  return a === b ? 0 : a < b ? -1 : 1
}

/** A figure as an integer scaled by `10^scale`, for exact sums. */
function scaled(figure: Figure): { units: bigint; scale: number } {
  const [whole, fraction] = split(figure)
  const negative = whole.startsWith('-')
  const units = BigInt(whole.replace('-', '') + fraction)
  return { units: negative ? -units : units, scale: fraction.length }
}

/** Exact sum of figures (D228 waterfall totals), as a canonical decimal string (no trailing fractional zeros). */
export function sumFigures(figures: readonly Figure[]): Figure {
  const parts = figures.map(scaled)
  const scale = Math.max(0, ...parts.map((part) => part.scale))
  const total = parts.reduce((sum, part) => sum + part.units * 10n ** BigInt(scale - part.scale), 0n)
  if (scale === 0) {
    return total.toString()
  }
  const negative = total < 0n
  const digits = (negative ? -total : total).toString().padStart(scale + 1, '0')
  const fraction = digits.slice(-scale).replace(/0+$/, '')
  const whole = digits.slice(0, -scale)
  return whole === '0' && fraction === '' ? '0' : `${negative ? '-' : ''}${whole}${fraction === '' ? '' : `.${fraction}`}`
}

function isNegative(figure: Figure): boolean {
  return String(figure).startsWith('-')
}

function isDateLabel(label: string): boolean {
  const match = DATE.exec(label)
  if (!match) {
    return false
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function isInstantLabel(label: string): boolean {
  return INSTANT.test(label) && isDateLabel(label.slice(0, 10))
}

function readFormat(value: unknown): ChartFormat | undefined {
  if (value === undefined) {
    return { style: 'number' }
  }
  if (!isRecord(value)) {
    return undefined
  }
  const style = value.style ?? 'number'
  if (style !== 'number' && style !== 'percent' && style !== 'money') {
    return undefined
  }
  if ((style === 'money') !== (value.currency !== undefined)) {
    return undefined
  }
  if (value.currency !== undefined && (typeof value.currency !== 'string' || !CURRENCY.test(value.currency))) {
    return undefined
  }
  const decimals = value.decimals
  if (decimals !== undefined && (typeof decimals !== 'number' || !Number.isInteger(decimals) || decimals < 0 || decimals > 6)) {
    return undefined
  }
  return { style, ...(style === 'money' ? { currency: value.currency as string } : {}), ...(decimals !== undefined && style !== 'money' ? { decimals } : {}) }
}

/**
 * Reads a widget (or detail block) of `type: "chart"`. Embedded data is
 * checked against the kind now; a lazy chart's answer is checked by
 * `readChartData` when it arrives.
 */
export function chartView(widget: unknown): ChartView {
  if (!isRecord(widget)) {
    return { source: 'invalid' }
  }
  const title = plainText(widget.title, 4000) ? widget.title : undefined
  const invalid: ChartView = { source: 'invalid', ...(title === undefined ? {} : { title }) }
  if (widget.type !== 'chart' || !isIdentifier(widget.id) || title === undefined) {
    return invalid
  }
  const kind = widget.chart
  if (typeof kind !== 'string' || !(CHART_KINDS as readonly string[]).includes(kind)) {
    return invalid
  }
  const chart = kind as ChartKind
  const category = CATEGORY_KINDS.has(chart)
  if (widget.stacked !== undefined && (typeof widget.stacked !== 'boolean' || !STACKABLE.has(chart))) {
    return invalid
  }
  if (widget.xType !== undefined && (!category || !['category', 'date', 'datetime'].includes(widget.xType as string))) {
    return invalid
  }
  const xType = (widget.xType ?? 'category') as ChartXType
  if (widget.xUnit !== undefined) {
    if (xType === 'category' || !X_UNITS.includes(widget.xUnit as ChartXUnit) || (widget.xUnit === 'hour' && xType !== 'datetime')) {
      return invalid
    }
  }
  for (const key of ['xLabel', 'yLabel'] as const) {
    if (widget[key] !== undefined && (!AXIS_TITLES.has(chart) || !plainText(widget[key], 100))) {
      return invalid
    }
  }
  if (widget.span !== undefined && (typeof widget.span !== 'number' || !Number.isInteger(widget.span) || widget.span < 1 || widget.span > 12)) {
    return invalid
  }
  if (widget.description !== undefined && (typeof widget.description !== 'string' || widget.description.length > 4000)) {
    return invalid
  }
  if (widget.height !== undefined && widget.height !== 'sm' && widget.height !== 'md' && widget.height !== 'lg') {
    return invalid
  }
  if (widget.legend !== undefined && (typeof widget.legend !== 'boolean' || chart === 'gauge')) {
    return invalid
  }
  const format = readFormat(widget.valueFormat)
  if (format === undefined) {
    return invalid
  }
  const axis = readValueAxis(widget, chart)
  if (axis === undefined) {
    return invalid
  }
  const spec: ChartSpec = {
    id: widget.id,
    title,
    ...(typeof widget.description === 'string' && widget.description !== '' ? { description: widget.description } : {}),
    kind: chart,
    stacked: widget.stacked === true,
    xType,
    xUnit: (widget.xUnit ?? (xType === 'datetime' ? 'hour' : 'day')) as ChartXUnit,
    ...(typeof widget.xLabel === 'string' ? { xLabel: widget.xLabel } : {}),
    ...(typeof widget.yLabel === 'string' ? { yLabel: widget.yLabel } : {}),
    height: (widget.height ?? 'md') as ChartHeight,
    ...(typeof widget.legend === 'boolean' ? { legend: widget.legend } : {}),
    format,
    ...axis,
  }
  const hasData = 'data' in widget
  const hasUrl = 'url' in widget
  if (hasData === hasUrl) {
    return invalid
  }
  if (hasUrl) {
    const refresh = widget.refreshMs
    if (refresh !== undefined && validRefreshMs(refresh) === undefined) {
      return invalid
    }
    const url = safeWidgetUrl(widget.url)
    if (url === undefined) {
      return invalid
    }
    return { source: 'lazy', spec, url, ...(typeof refresh === 'number' ? { refreshMs: refresh } : {}) }
  }
  if (widget.refreshMs !== undefined) {
    return invalid
  }
  const data = readChartData(widget.data, spec)
  return data === undefined ? invalid : { source: 'embedded', spec, data }
}

/**
 * `yScale`, `yMin`, `yMax` (D108): only on unstacked line and scatter; `zero`
 * takes a positive `yMax` and no `yMin`; `yMin` below `yMax`, compared exactly.
 */
function readValueAxis(widget: Record<string, unknown>, kind: ChartKind): Pick<ChartSpec, 'yScale' | 'yMin' | 'yMax'> | undefined {
  const { yScale, yMin, yMax } = widget
  if (yScale === undefined && yMin === undefined && yMax === undefined) {
    return { yScale: 'auto' }
  }
  if ((kind !== 'line' && kind !== 'scatter') || widget.stacked === true) {
    return undefined
  }
  if (yScale !== undefined && yScale !== 'auto' && yScale !== 'zero') {
    return undefined
  }
  if ((yMin !== undefined && !isFigure(yMin)) || (yMax !== undefined && !isFigure(yMax))) {
    return undefined
  }
  if (yScale === 'zero' && (yMin !== undefined || (yMax !== undefined && compareFigures(yMax, 0) <= 0))) {
    return undefined
  }
  if (yMin !== undefined && yMax !== undefined && compareFigures(yMin, yMax) >= 0) {
    return undefined
  }
  return { yScale: yScale ?? 'auto', ...(yMin === undefined ? {} : { yMin }), ...(yMax === undefined ? {} : { yMax }) }
}

function readSeriesHead(value: Record<string, unknown>, keys: Set<string>): { key: string; label: string; color?: string } | undefined {
  if (!isIdentifier(value.key) || keys.has(value.key) || !plainText(value.label, 200)) {
    return undefined
  }
  if (value.color !== undefined && (typeof value.color !== 'string' || value.color.length > 32 || !COLOR.test(value.color))) {
    return undefined
  }
  keys.add(value.key)
  return { key: value.key, label: value.label, ...(typeof value.color === 'string' ? { color: value.color } : {}) }
}

/**
 * The data of a chart (`chartData`, embedded or a lazy answer) checked
 * against the widget's kind and `xType`, or undefined when it does not fit.
 */
export function readChartData(value: unknown, spec: Pick<ChartSpec, 'kind' | 'xType'>): ChartData | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const { kind, xType } = spec
  if (kind === 'gauge') {
    if (value.labels !== undefined || value.series !== undefined || !isFigure(value.value) || !isFigure(value.min) || !isFigure(value.max)) {
      return undefined
    }
    if (compareFigures(value.min, value.max) >= 0 || compareFigures(value.value, value.min) < 0 || compareFigures(value.value, value.max) > 0) {
      return undefined
    }
    return { group: 'gauge', value: value.value, min: value.min, max: value.max }
  }
  if (value.value !== undefined || value.min !== undefined || value.max !== undefined || !Array.isArray(value.series) || value.series.length > MAX_SERIES) {
    return undefined
  }
  // `totals` belongs to a waterfall only (D228).
  if (value.totals !== undefined && kind !== 'waterfall') {
    return undefined
  }
  const keys = new Set<string>()
  if (kind === 'scatter') {
    if (value.labels !== undefined) {
      return undefined
    }
    const series: ScatterSeries[] = []
    for (const raw of value.series) {
      if (!isRecord(raw) || !Array.isArray(raw.points) || raw.points.length > MAX_POINTS) {
        return undefined
      }
      const head = readSeriesHead(raw, keys)
      const points = raw.points.every((point) => isRecord(point) && isFigure(point.x) && isFigure(point.y))
      if (head === undefined || !points) {
        return undefined
      }
      series.push({ ...head, points: raw.points.map((point) => ({ x: (point as { x: Figure }).x, y: (point as { y: Figure }).y })) })
    }
    return { group: 'scatter', series }
  }
  const labels = value.labels
  if (labels !== undefined && (!Array.isArray(labels) || labels.length > MAX_LABELS || !labels.every((label) => plainText(label, 200)))) {
    return undefined
  }
  const list = (labels ?? []) as string[]
  if (new Set(list).size !== list.length) {
    return undefined
  }
  const series: CategorySeries[] = []
  for (const raw of value.series) {
    if (!isRecord(raw) || !Array.isArray(raw.values)) {
      return undefined
    }
    const head = readSeriesHead(raw, keys)
    if (head === undefined || raw.values.length !== list.length || (raw.values.length > 0 && labels === undefined)) {
      return undefined
    }
    if (!raw.values.every((entry) => entry === null || isFigure(entry))) {
      return undefined
    }
    if (PART_KINDS.has(kind) && raw.values.some((entry) => entry !== null && isNegative(entry as Figure))) {
      return undefined
    }
    series.push({ ...head, values: raw.values as (Figure | null)[] })
  }
  if (PART_KINDS.has(kind) && (series.length > 1 || list.length > MAX_PART_LABELS)) {
    return undefined
  }
  if (kind === 'radar' && series.length > 0 && list.length < 3) {
    return undefined
  }
  if (kind === 'waterfall') {
    const totals = readWaterfall(value.totals, list, series)
    return totals === undefined ? undefined : { group: 'category', labels: list, series, ...(totals.length > 0 ? { totals } : {}) }
  }
  if (xType === 'date' || xType === 'datetime') {
    const valid = xType === 'date' ? isDateLabel : isInstantLabel
    for (let index = 0; index < list.length; index++) {
      const label = list[index]!
      if (!valid(label) || (index > 0 && label <= list[index - 1]!)) {
        return undefined
      }
    }
  }
  return { group: 'category', labels: list, series }
}

/**
 * A waterfall's data (D228): one series of changes without gaps, at most 100
 * labels, `totals` ascending unique label indexes whose value equals the sum
 * of the changes before it, compared exactly. The totals, or undefined when
 * the data breaks a rule.
 */
function readWaterfall(raw: unknown, labels: string[], series: CategorySeries[]): number[] | undefined {
  if (series.length !== 1 || labels.length > MAX_WATERFALL_LABELS) {
    return undefined
  }
  const values = series[0]!.values
  if (values.some((value) => value === null)) {
    return undefined
  }
  if (raw === undefined) {
    return []
  }
  if (!Array.isArray(raw) || raw.length > labels.length) {
    return undefined
  }
  const totals: number[] = []
  for (const index of raw) {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= labels.length || (totals.length > 0 && index <= totals.at(-1)!)) {
      return undefined
    }
    totals.push(index)
  }
  const isTotal = new Set(totals)
  const changes: Figure[] = []
  for (let index = 0; index < values.length; index++) {
    const value = values[index] as Figure
    if (!isTotal.has(index)) {
      changes.push(value)
    } else if (compareFigures(value, sumFigures(changes)) !== 0) {
      return undefined
    }
  }
  return totals
}

/** No data (D78): no series, every value null, no points, or a part-of-whole total of 0. */
export function isEmptyChart(data: ChartData, kind: ChartKind): boolean {
  if (data.group === 'gauge') {
    return false
  }
  if (data.group === 'scatter') {
    return data.series.every((one) => one.points.length === 0)
  }
  const values = data.series.flatMap((one) => one.values).filter((value): value is Figure => value !== null)
  if (values.length === 0) {
    return true
  }
  return PART_KINDS.has(kind) && values.every((value) => compareFigures(value, 0) === 0)
}

/** Legend default (D78): two or more series, or a part-of-whole chart; never on a gauge. */
export function showsLegend(spec: ChartSpec, data: ChartData): boolean {
  if (spec.kind === 'gauge') {
    return false
  }
  if (spec.legend !== undefined) {
    return spec.legend
  }
  return PART_KINDS.has(spec.kind) || (data.group !== 'gauge' && data.series.length >= 2)
}
