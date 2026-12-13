import type { BarSeriesOption, FunnelSeriesOption, GaugeSeriesOption, LineSeriesOption, PieSeriesOption, RadarSeriesOption, ScatterSeriesOption } from 'echarts/charts'
import type { GridComponentOption, LegendComponentOption, RadarComponentOption, TooltipComponentOption } from 'echarts/components'
import type { ComposeOption } from 'echarts/core'
import { fitAxis, formatDecimals, tickLabels, type AxisInput } from './axis'
import { axisLabel, formatFigure, formatPlain, fractionDigits, fullLabel } from './format'
import { CATEGORY_KINDS, PART_KINDS, showsLegend, sumFigures, type CategorySeries, type ChartData, type ChartSpec, type Figure, type ScatterSeries } from './model'
import { seriesColor, type ChartTheme } from './theme'

export type ChartOption = ComposeOption<
  | LineSeriesOption
  | BarSeriesOption
  | PieSeriesOption
  | FunnelSeriesOption
  | ScatterSeriesOption
  | GaugeSeriesOption
  | RadarSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
  | RadarComponentOption
>

export interface ChartOptionContext {
  locale: string
  theme: ChartTheme
  /** Motion off (`createXitekit({ motion: false })` or reduced motion). */
  still: boolean
  /** Narrow container: fewer ticks, no outside pie labels. */
  narrow: boolean
  /** Translated stand-in names for unnamed scatter axes (`ui.chart.x` / `ui.chart.y`). */
  /** Tooltip names of scatter values without `xLabel`/`yLabel` (D83); default `x`/`y`. */
  axisNames?: { x: string; y: string }
  /** The waterfall's name of a running sum and a total bar (`ui.chart.total`, D228); default `Total`. */
  totalName?: string
}

// Shapes, dashes and fill patterns tell series apart without color (D78).
const SYMBOLS = ['circle', 'rect', 'triangle', 'diamond', 'roundRect', 'pin', 'arrow'] as const
const DASHES = ['solid', 'dashed', 'dotted'] as const
interface Decal {
  symbol: string
  symbolSize?: number
  dashArrayX: number[] | number[][]
  dashArrayY: number[]
  rotation?: number
}

const DECALS: (Decal | undefined)[] = [
  undefined,
  { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 5], rotation: Math.PI / 4 },
  { symbol: 'circle', symbolSize: 0.6, dashArrayX: [[4, 4]], dashArrayY: [4, 4] },
  { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 5], rotation: -Math.PI / 4 },
  { symbol: 'rect', dashArrayX: [[6, 6]], dashArrayY: [6, 0] },
  { symbol: 'triangle', symbolSize: 0.7, dashArrayX: [[6, 6]], dashArrayY: [6, 6] },
  { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 5] },
]

function decal(index: number, theme: ChartTheme) {
  const pattern = DECALS[index % DECALS.length]
  return pattern === undefined ? undefined : { ...pattern, color: theme.decal }
}

function plotted(value: Figure | null): number | null {
  return value === null ? null : Number(value)
}

/**
 * Tooltip body built from text nodes only: labels never become markup.
 * Styled through CSSOM properties (allowed under a strict CSP).
 */
function tooltipBox(title: string | undefined, rows: { color?: string; name: string; value: string }[]): HTMLElement {
  const box = document.createElement('div')
  box.dataset.xk = 'chart-tooltip'
  Object.assign(box.style, { display: 'grid', gap: '4px', minWidth: '140px', maxWidth: '280px' })
  if (title !== undefined && title !== '') {
    const head = document.createElement('div')
    Object.assign(head.style, { fontWeight: '600', marginBottom: '2px', overflowWrap: 'anywhere' })
    head.textContent = title
    box.append(head)
  }
  for (const row of rows) {
    const line = document.createElement('div')
    Object.assign(line.style, { display: 'flex', alignItems: 'center', gap: '8px' })
    const swatch = document.createElement('span')
    Object.assign(swatch.style, { width: '8px', height: '8px', borderRadius: '2px', flex: 'none', backgroundColor: row.color ?? 'currentColor' })
    const name = document.createElement('span')
    Object.assign(name.style, { flex: '1 1 auto', overflowWrap: 'anywhere', opacity: '0.8' })
    name.textContent = row.name
    const value = document.createElement('span')
    Object.assign(value.style, { fontWeight: '600', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' })
    value.textContent = row.value
    line.append(swatch, name, value)
    box.append(line)
  }
  return box
}

interface TooltipParam {
  seriesIndex?: number
  dataIndex?: number
  percent?: number
}

function asList(params: unknown): TooltipParam[] {
  return (Array.isArray(params) ? params : [params]) as TooltipParam[]
}

function baseTooltip(context: ChartOptionContext): TooltipComponentOption {
  return {
    confine: true,
    backgroundColor: context.theme.background,
    borderColor: context.theme.border,
    padding: [8, 10],
    textStyle: { color: context.theme.text, fontSize: 12 },
    extraCssText: 'border-radius: 8px; box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);',
    transitionDuration: context.still ? 0 : 0.2,
  } as TooltipComponentOption
}

function legend(spec: ChartSpec, data: ChartData, context: ChartOptionContext): LegendComponentOption {
  return {
    show: showsLegend(spec, data),
    type: 'scroll',
    bottom: 0,
    icon: spec.kind === 'line' || spec.kind === 'scatter' ? undefined : 'roundRect',
    itemWidth: 14,
    itemHeight: 10,
    itemGap: 16,
    textStyle: { color: context.theme.muted, fontSize: 12 },
    pageTextStyle: { color: context.theme.muted },
    pageIconColor: context.theme.text,
    pageIconInactiveColor: context.theme.border,
  }
}

function axisCommon(context: ChartOptionContext) {
  return {
    axisLine: { lineStyle: { color: context.theme.border } },
    axisTick: { show: false },
    axisLabel: { color: context.theme.muted, fontSize: 11, hideOverlap: true },
    splitLine: { lineStyle: { color: context.theme.grid, type: 'dashed' as const } },
    nameTextStyle: { color: context.theme.muted, fontSize: 12 },
  }
}

/**
 * A fitted value axis (D108) as ECharts options: exact ends, the ticks we
 * chose and their distinct labels. Without values the chart shows its
 * empty state (`isEmptyChart`) and is never drawn, so no stale axis lingers.
 */
function valueAxisFit(input: Omit<AxisInput, 'intervals'>, format: ChartSpec['format'], context: ChartOptionContext) {
  const axis = fitAxis({ ...input, intervals: context.narrow ? 3 : 5 })
  if (axis === undefined) {
    return {}
  }
  const labels = tickLabels(axis, format, context.locale)
  const byTick = new Map(axis.ticks.map((tick, index) => [tick, labels[index]!]))
  return {
    min: axis.min,
    max: axis.max,
    axisLabel: { ...axisCommon(context).axisLabel, customValues: axis.ticks, formatter: (value: number) => byTick.get(value) ?? '' },
    axisTick: { show: false, customValues: axis.ticks },
  }
}

/** Every plotted extent of a category chart: stack sums when stacked, else the values. */
function categoryExtents(series: CategorySeries[], stacked: boolean): number[] {
  if (!stacked) {
    return series.flatMap((one) => one.values.flatMap((value) => (value === null ? [] : [Number(value)])))
  }
  const length = Math.max(0, ...series.map((one) => one.values.length))
  const sums: number[] = []
  for (let index = 0; index < length; index++) {
    let up = 0
    let down = 0
    for (const one of series) {
      const value = Number(one.values[index] ?? 0)
      if (value >= 0) up += value
      else down += value
    }
    sums.push(up, down)
  }
  return sums
}

function bound(figure: Figure | undefined): number | undefined {
  return figure === undefined ? undefined : Number(figure)
}

function categoryOption(spec: ChartSpec, data: Extract<ChartData, { group: 'category' }>, context: ChartOptionContext): ChartOption {
  const { locale, theme } = context
  const horizontal = spec.kind === 'bar_horizontal'
  const bar = spec.kind === 'bar' || horizontal
  const labels = data.labels.map((label) => axisLabel(label, spec.xType, spec.xUnit, locale))
  const common = axisCommon(context)
  const categoryAxis = {
    type: 'category' as const,
    data: labels,
    boundaryGap: bar,
    inverse: horizontal,
    ...common,
    splitLine: { show: false },
    ...(spec.xLabel === undefined ? {} : { name: spec.xLabel, nameLocation: 'middle' as const, nameGap: horizontal ? 56 : 30 }),
  }
  // Bars, areas and stacks keep zero (D78); an unstacked line follows `yScale` and its bounds (D108).
  const fitted = spec.kind === 'line' && !spec.stacked
  const valueAxis = {
    type: 'value' as const,
    ...common,
    axisLine: { show: false },
    ...valueAxisFit(
      {
        values: categoryExtents(data.series, spec.stacked),
        mode: fitted ? spec.yScale : 'zero',
        margin: fitted,
        ...(fitted ? { min: bound(spec.yMin), max: bound(spec.yMax) } : {}),
        decimals: formatDecimals(spec.format, locale),
      },
      spec.format,
      context,
    ),
    ...(spec.yLabel === undefined ? {} : { name: spec.yLabel, nameLocation: 'middle' as const, nameGap: horizontal ? 30 : 48 }),
  }
  const dense = data.labels.length > (context.narrow ? 24 : 60)
  const series = data.series.map((one, index): LineSeriesOption | BarSeriesOption => {
    const color = seriesColor(one.color, index, theme)
    // Stacked, a gap counts as 0 (D78); unstacked, a line breaks at it.
    const values = one.values.map((value) => (spec.stacked ? (plotted(value) ?? 0) : plotted(value)))
    if (bar) {
      return {
        type: 'bar',
        id: one.key,
        name: one.label,
        data: values,
        ...(spec.stacked ? { stack: 'total' } : {}),
        barMaxWidth: 36,
        itemStyle: { color, borderRadius: spec.stacked ? 0 : horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0], decal: decal(index, theme) },
        emphasis: { focus: 'series' },
      }
    }
    return {
      type: 'line',
      id: one.key,
      name: one.label,
      data: values,
      ...(spec.stacked ? { stack: 'total' } : {}),
      symbol: SYMBOLS[index % SYMBOLS.length],
      symbolSize: 7,
      showSymbol: !dense,
      lineStyle: { width: 2, type: DASHES[index % DASHES.length] },
      itemStyle: { color },
      ...(spec.kind === 'area' ? { areaStyle: { opacity: spec.stacked ? 0.45 : 0.16 } } : {}),
      ...(dense ? { sampling: 'lttb' as const } : {}),
    }
  })
  return {
    grid: { left: 8, right: 16, top: 16, bottom: (showsLegend(spec, data) ? 40 : 8) + ((horizontal ? spec.yLabel : spec.xLabel) === undefined ? 0 : 20), outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    legend: legend(spec, data, context),
    tooltip: {
      ...baseTooltip(context),
      trigger: 'axis',
      axisPointer: { type: bar ? 'shadow' : 'line', lineStyle: { color: theme.border }, shadowStyle: { color: theme.hover } },
      formatter: (params: unknown) => categoryTooltip(spec, data, asList(params), context),
    },
    series,
  }
}

function categoryTooltip(spec: ChartSpec, data: { labels: string[]; series: CategorySeries[] }, params: TooltipParam[], context: ChartOptionContext): HTMLElement {
  const index = params[0]?.dataIndex ?? 0
  const label = data.labels[index]
  const rows = data.series.flatMap((one, seriesIndex) => {
    const value = one.values[index]
    if (value === null || value === undefined || !params.some((param) => param.seriesIndex === seriesIndex)) {
      return []
    }
    return [{ color: seriesColor(one.color, seriesIndex, context.theme), name: one.label, value: formatFigure(value, spec.format, context.locale) }]
  })
  return tooltipBox(label === undefined ? undefined : fullLabel(label, spec.xType, spec.xUnit, context.locale), rows)
}

/** One waterfall step (D228): where its bar starts and ends, and what it is. */
export interface WaterfallStep {
  label: string
  value: Figure
  /** The running sum after this step. */
  sum: Figure
  kind: 'increase' | 'decrease' | 'total'
  start: number
  end: number
}

/** The steps of a waterfall: each change from where the previous ended, a total from zero to the running sum. */
export function waterfallSteps(data: Extract<ChartData, { group: 'category' }>): WaterfallStep[] {
  const values = data.series[0]?.values ?? []
  const totals = new Set(data.totals ?? [])
  const changes: Figure[] = []
  let running: Figure = 0
  return data.labels.map((label, index) => {
    const value = values[index] as Figure
    const before = Number(running)
    if (totals.has(index)) {
      return { label, value, sum: running, kind: 'total' as const, start: 0, end: Number(value) }
    }
    changes.push(value)
    running = sumFigures(changes)
    return { label, value, sum: running, kind: String(value).startsWith('-') ? ('decrease' as const) : ('increase' as const), start: before, end: Number(running) }
  })
}

/** A change with a `+` when it rises; a fall keeps the locale's minus; a total as it is. */
function signedFigure(step: WaterfallStep, format: ChartSpec['format'], locale: string): string {
  const text = formatFigure(step.value, format, locale)
  return step.kind === 'increase' ? `+${text}` : text
}

/**
 * A waterfall (D228) as four stacked bar series: a transparent base and a
 * visible piece on each side of zero, so a bar that crosses zero still draws
 * from its start to its end. Increases, decreases and totals differ by color,
 * a total's fill pattern and a signed direct label; the tooltip shows the
 * change and the running sum.
 */
function waterfallOption(spec: ChartSpec, data: Extract<ChartData, { group: 'category' }>, context: ChartOptionContext): ChartOption {
  const { locale, theme } = context
  const steps = waterfallSteps(data)
  const one = data.series[0]
  const color = (step: WaterfallStep) =>
    step.kind === 'total' ? (one?.color === undefined ? theme.tokens.primary! : seriesColor(one.color, 0, theme)) : step.kind === 'increase' ? theme.tokens.success! : theme.tokens.error!
  const totalDecal = { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 5], rotation: Math.PI / 4, color: theme.decal }
  const pieces = steps.map((step) => {
    const low = Math.min(step.start, step.end)
    const high = Math.max(step.start, step.end)
    return {
      posBase: low >= 0 ? low : 0,
      negBase: high <= 0 ? high : 0,
      pos: low >= 0 ? high - low : Math.max(high, 0),
      neg: high <= 0 ? low - high : Math.min(low, 0),
    }
  })
  const dense = steps.length > (context.narrow ? 12 : 30)
  const label = (step: WaterfallStep, side: 'pos' | 'neg', size: number) => {
    // The signed label sits at the bar's end, on the piece that reaches it.
    const ends = side === 'pos' ? step.end > 0 || (step.end === 0 && step.start > 0) : step.end < 0 || (step.end === 0 && step.start < 0)
    if (dense || size === 0 || !ends) {
      return { show: false }
    }
    // The end is the top of the piece when the step rises (or a total is positive), else its bottom.
    const up = step.end > step.start || (step.end === step.start && side === 'pos')
    return { show: true, position: up ? ('top' as const) : ('bottom' as const), color: theme.text, fontSize: 11, formatter: () => signedFigure(step, spec.format, locale) }
  }
  const visible = (side: 'pos' | 'neg'): BarSeriesOption => ({
    type: 'bar',
    id: `${one?.key ?? 'waterfall'}-${side}`,
    name: one?.label ?? '',
    stack: 'waterfall',
    barMaxWidth: 48,
    data: steps.map((step, index) => {
      const size = pieces[index]![side]
      return {
        value: size,
        itemStyle: { color: color(step), ...(step.kind === 'total' ? { decal: totalDecal } : {}) },
        label: label(step, side, size),
      }
    }),
  })
  const base = (side: 'posBase' | 'negBase'): BarSeriesOption => ({
    type: 'bar',
    id: `waterfall-${side}`,
    stack: 'waterfall',
    silent: true,
    barMaxWidth: 48,
    itemStyle: { color: 'transparent' },
    emphasis: { disabled: true },
    data: pieces.map((piece) => piece[side]),
  })
  const common = axisCommon(context)
  const extents = steps.flatMap((step) => [step.start, step.end])
  const totalName = context.totalName ?? 'Total'
  return {
    grid: { left: 8, right: 16, top: 24, bottom: 8 + (spec.xLabel === undefined ? 0 : 20), outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    xAxis: {
      type: 'category',
      data: steps.map((step) => step.label),
      boundaryGap: true,
      ...common,
      splitLine: { show: false },
      ...(spec.xLabel === undefined ? {} : { name: spec.xLabel, nameLocation: 'middle' as const, nameGap: 30 }),
    },
    yAxis: {
      type: 'value',
      ...common,
      axisLine: { show: false },
      ...valueAxisFit({ values: [0, ...extents], mode: 'zero', margin: true, decimals: formatDecimals(spec.format, locale) }, spec.format, context),
      ...(spec.yLabel === undefined ? {} : { name: spec.yLabel, nameLocation: 'middle' as const, nameGap: 48 }),
    },
    legend: { show: false },
    tooltip: {
      ...baseTooltip(context),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: theme.hover } },
      formatter: (params: unknown) => {
        const step = steps[asList(params)[0]?.dataIndex ?? -1]
        if (step === undefined) {
          return ''
        }
        const rows =
          step.kind === 'total'
            ? [{ color: color(step), name: totalName, value: formatFigure(step.value, spec.format, locale) }]
            : [
                { color: color(step), name: one?.label ?? '', value: signedFigure(step, spec.format, locale) },
                { color: theme.tokens.neutral, name: totalName, value: formatFigure(step.sum, spec.format, locale) },
              ]
        return tooltipBox(step.label, rows)
      },
    },
    series: [base('posBase'), base('negBase'), visible('pos'), visible('neg')],
  }
}

function radarOption(spec: ChartSpec, data: Extract<ChartData, { group: 'category' }>, context: ChartOptionContext): ChartOption {
  const { theme, locale } = context
  return {
    legend: legend(spec, data, context),
    radar: {
      indicator: data.labels.map((label) => ({ name: axisLabel(label, spec.xType, spec.xUnit, locale) })),
      shape: 'polygon',
      radius: context.narrow ? '58%' : '66%',
      center: ['50%', showsLegend(spec, data) ? '46%' : '50%'],
      axisName: { color: theme.muted, fontSize: 11 },
      axisLine: { lineStyle: { color: theme.border } },
      splitLine: { lineStyle: { color: theme.grid } },
      splitArea: { show: false },
    },
    tooltip: {
      ...baseTooltip(context),
      trigger: 'item',
      formatter: (params: unknown) => {
        const seriesIndex = asList(params)[0]?.dataIndex ?? 0
        const one = data.series[seriesIndex]
        if (one === undefined) {
          return ''
        }
        const color = seriesColor(one.color, seriesIndex, theme)
        const rows = data.labels.flatMap((label, index) => {
          const value = one.values[index]
          return value === null || value === undefined ? [] : [{ color, name: fullLabel(label, spec.xType, spec.xUnit, locale), value: formatFigure(value, spec.format, locale) }]
        })
        return tooltipBox(one.label, rows)
      },
    },
    series: [
      {
        type: 'radar',
        data: data.series.map((one, index) => ({
          name: one.label,
          value: one.values.map((value) => plotted(value) ?? 0),
          symbol: SYMBOLS[index % SYMBOLS.length],
          symbolSize: 6,
          itemStyle: { color: seriesColor(one.color, index, theme) },
          lineStyle: { width: 2, type: DASHES[index % DASHES.length] },
          areaStyle: { opacity: 0.12 },
        })),
        emphasis: { focus: 'self' },
      },
    ],
  }
}

function partOption(spec: ChartSpec, data: Extract<ChartData, { group: 'category' }>, context: ChartOptionContext): ChartOption {
  const { theme, locale } = context
  const one = data.series[0]!
  const items = data.labels.flatMap((label, index) => {
    const value = one.values[index]
    if (value === null || value === undefined) {
      return []
    }
    return [{ name: label, value: Number(value), figure: value, itemStyle: { color: seriesColor(undefined, index, theme), decal: decal(index, theme) } }]
  })
  const withLegend = showsLegend(spec, data)
  const tooltip: TooltipComponentOption = {
    ...baseTooltip(context),
    trigger: 'item',
    formatter: (params: unknown) => {
      const param = asList(params)[0] as TooltipParam & { name?: string; data?: { figure?: Figure }; color?: string }
      const figure = param.data?.figure
      if (figure === undefined) {
        return ''
      }
      const share = typeof param.percent === 'number' && spec.kind !== 'funnel' ? ` · ${formatFigure(Number(param.percent.toFixed(1)), { style: 'percent' }, locale)}` : ''
      return tooltipBox(one.label, [{ color: typeof param.color === 'string' ? param.color : undefined, name: param.name ?? '', value: formatFigure(figure, spec.format, locale) + share }])
    },
  }
  if (spec.kind === 'funnel') {
    return {
      legend: legend(spec, data, context),
      tooltip,
      series: [
        {
          type: 'funnel',
          name: one.label,
          sort: 'none',
          gap: 2,
          left: '10%',
          right: '10%',
          top: 8,
          bottom: withLegend ? 40 : 8,
          minSize: '30%',
          label: { show: true, position: 'inside', color: theme.onColor, fontSize: 12, formatter: '{b}', overflow: 'truncate' },
          itemStyle: { borderColor: theme.background, borderWidth: 1 },
          data: items,
        } as FunnelSeriesOption,
      ],
    }
  }
  const outsideLabels = !context.narrow && items.length <= 8
  return {
    legend: legend(spec, data, context),
    tooltip,
    series: [
      {
        type: 'pie',
        name: one.label,
        radius: spec.kind === 'donut' ? ['48%', '72%'] : '72%',
        center: ['50%', withLegend ? '45%' : '50%'],
        avoidLabelOverlap: true,
        label: outsideLabels ? { show: true, color: theme.muted, fontSize: 12, formatter: '{b}' } : { show: false },
        labelLine: { show: outsideLabels, lineStyle: { color: theme.border } },
        itemStyle: { borderColor: theme.background, borderWidth: 2, borderRadius: spec.kind === 'donut' ? 4 : 0 },
        emphasis: { scale: true, scaleSize: 4 },
        data: items,
      } as PieSeriesOption,
    ],
  }
}

function scatterOption(spec: ChartSpec, data: { series: ScatterSeries[] }, context: ChartOptionContext): ChartOption {
  const { theme, locale } = context
  const common = axisCommon(context)
  const chartData: ChartData = { group: 'scatter', series: data.series }
  return {
    grid: { left: 8, right: 16, top: 16, bottom: (showsLegend(spec, chartData) ? 40 : 8) + (spec.xLabel === undefined ? 0 : 20), outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    xAxis: {
      type: 'value',
      ...common,
      ...valueAxisFit({ values: data.series.flatMap((one) => one.points.map((point) => Number(point.x))), mode: 'auto' }, { style: 'number' }, context),
      ...(spec.xLabel === undefined ? {} : { name: spec.xLabel, nameLocation: 'middle' as const, nameGap: 30 }),
    },
    yAxis: {
      type: 'value',
      ...common,
      axisLine: { show: false },
      ...valueAxisFit(
        {
          values: data.series.flatMap((one) => one.points.map((point) => Number(point.y))),
          mode: spec.yScale,
          min: bound(spec.yMin),
          max: bound(spec.yMax),
          decimals: formatDecimals(spec.format, locale),
        },
        spec.format,
        context,
      ),
      ...(spec.yLabel === undefined ? {} : { name: spec.yLabel, nameLocation: 'middle' as const, nameGap: 48 }),
    },
    legend: legend(spec, chartData, context),
    tooltip: {
      ...baseTooltip(context),
      trigger: 'item',
      formatter: (params: unknown) => {
        const param = asList(params)[0]
        const one = data.series[param?.seriesIndex ?? -1]
        const point = one?.points[param?.dataIndex ?? -1]
        if (one === undefined || point === undefined) {
          return ''
        }
        const color = seriesColor(one.color, param!.seriesIndex!, theme)
        return tooltipBox(one.label, [
          { color, name: spec.xLabel ?? context.axisNames?.x ?? 'x', value: formatPlain(point.x, locale) },
          { color, name: spec.yLabel ?? context.axisNames?.y ?? 'y', value: formatFigure(point.y, spec.format, locale) },
        ])
      },
    },
    series: data.series.map((one, index) => ({
      type: 'scatter' as const,
      id: one.key,
      name: one.label,
      symbol: SYMBOLS[index % SYMBOLS.length],
      symbolSize: 9,
      itemStyle: { color: seriesColor(one.color, index, theme), opacity: 0.85 },
      emphasis: { focus: 'series' as const },
      data: one.points.map((point) => [Number(point.x), Number(point.y)]),
    })),
  }
}

function gaugeOption(spec: ChartSpec, data: Extract<ChartData, { group: 'gauge' }>, context: ChartOptionContext): ChartOption {
  const { theme, locale } = context
  const color = seriesColor(undefined, 0, theme)
  const min = Number(data.min)
  const max = Number(data.max)
  const [minLabel, maxLabel] = tickLabels({ ticks: [min, max], digits: Math.max(fractionDigits(data.min), fractionDigits(data.max)) }, spec.format, locale)
  return {
    series: [
      {
        type: 'gauge',
        min,
        max,
        startAngle: 210,
        endAngle: -30,
        radius: '90%',
        center: ['50%', '58%'],
        splitNumber: context.narrow ? 2 : 4,
        progress: { show: true, width: 14, roundCap: true, itemStyle: { color } },
        axisLine: { roundCap: true, lineStyle: { width: 14, color: [[1, theme.grid]] } },
        pointer: { show: false },
        anchor: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: theme.muted, fontSize: 11, distance: 20, formatter: (value: number) => (value === min ? minLabel! : value === max ? maxLabel! : '') },
        title: { show: false },
        detail: {
          valueAnimation: !context.still,
          offsetCenter: [0, '0%'],
          fontSize: context.narrow ? 22 : 28,
          fontWeight: 600,
          color: theme.text,
          formatter: () => formatFigure(data.value, spec.format, locale),
        },
        data: [{ value: Number(data.value), name: spec.title }],
      },
    ],
  }
}

/** The full ECharts option of a chart with data. */
export function chartOption(spec: ChartSpec, data: ChartData, context: ChartOptionContext): ChartOption {
  const base: ChartOption = {
    animation: !context.still,
    animationDuration: 400,
    animationDurationUpdate: 300,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: context.theme.font },
    aria: { enabled: false },
  }
  if (data.group === 'gauge') {
    return { ...base, ...gaugeOption(spec, data, context) }
  }
  if (data.group === 'scatter') {
    return { ...base, ...scatterOption(spec, data, context) }
  }
  if (spec.kind === 'radar') {
    return { ...base, ...radarOption(spec, data, context) }
  }
  if (spec.kind === 'waterfall') {
    return { ...base, ...waterfallOption(spec, data, context) }
  }
  if (PART_KINDS.has(spec.kind)) {
    return { ...base, ...partOption(spec, data, context) }
  }
  if (CATEGORY_KINDS.has(spec.kind)) {
    return { ...base, ...categoryOption(spec, data, context) }
  }
  return base
}
