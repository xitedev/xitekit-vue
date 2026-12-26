<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { BarChart, FunnelChart, GaugeChart, LineChart, PieChart, RadarChart, ScatterChart } from 'echarts/charts'
import { GridComponent, LegendComponent, RadarComponent, TooltipComponent } from 'echarts/components'
import { init, use, type ECharts } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { usePageContext, useXitekit, useXitekitI18n } from '../context'
import { loadChartWidget, type LazyChartResult } from '../dashboard/lazy'
import { useMotionEnabled } from '../motion'
import { formatFigure, formatPlain, fullLabel } from './format'
import { CHART_KINDS, chartView, isEmptyChart, type ChartData } from './model'
import UnsupportedWidget from '../dashboard/UnsupportedWidget.vue'
import { chartOption } from './options'
import { MAX_TIMER_MS, onStopChartRefresh, refreshDelay } from './refresh'
import { FALLBACK_THEME, readChartTheme, type ChartTheme } from './theme'
import { datetimeView } from '../datetime'

use([LineChart, BarChart, PieChart, FunnelChart, ScatterChart, GaugeChart, RadarChart, GridComponent, LegendComponent, TooltipComponent, RadarComponent, SVGRenderer])

/**
 * A `chart` widget or detail block (D78), drawn with ECharts' SVG renderer.
 * The widget is checked first (`chartView`); one that breaks the contract
 * shows the error state and requests nothing. Embedded data draws at once; a
 * lazy chart loads like a lazy stat and, with `refreshMs`, refreshes while
 * the page is visible (page-wide cap of 4 widget requests, backoff, stale
 * marker). Every chart can switch to a table of the same values.
 */
const props = defineProps<{
  widget: unknown
}>()

const { t, locale } = useXitekitI18n()
const { options } = useXitekit()
const { shared } = usePageContext()
const animate = useMotionEnabled()
const headingId = useId()

const view = computed(() => chartView(props.widget))
// D115 item 2: a chart kind from a later spec shows the "unsupported" placeholder, nothing else from it.
const unknownKind = computed(() => {
  const kind = typeof props.widget === 'object' && props.widget !== null ? (props.widget as { chart?: unknown }).chart : undefined
  return typeof kind === 'string' && /^[a-z][a-z0-9_]*$/.test(kind) && !(CHART_KINDS as readonly string[]).includes(kind) ? kind : undefined
})
const spec = computed(() => (view.value.source === 'invalid' ? undefined : view.value.spec))
const title = computed(() => (view.value.source === 'invalid' ? view.value.title : view.value.spec.title))

type Status = 'loading' | 'ready' | 'forbidden' | 'not_found' | 'error'
const status = ref<Status>('loading')
const data = shallowRef<ChartData | undefined>()
const stale = ref(false)
const message = ref<string | undefined>()
const retryable = ref(false)
const asTable = ref(false)

const empty = computed(() => data.value !== undefined && spec.value !== undefined && isEmptyChart(data.value, spec.value.kind))
const showsChart = computed(() => status.value === 'ready' && !empty.value && !asTable.value)

// --- Loading and live refresh ---------------------------------------------

let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let failures = 0
let notBefore = 0
let dueWhileHidden = false
let mounted = false
let live = false

const lazy = computed(() => (view.value.source === 'lazy' ? view.value : undefined))
const mayRefresh = computed(() => lazy.value?.refreshMs !== undefined && shared.value?.layout?.kind === 'app')

function stop(): void {
  live = false
  clearTimeout(timer)
  timer = undefined
  dueWhileHidden = false
  controller?.abort()
  controller = undefined
}

function schedule(): void {
  clearTimeout(timer)
  timer = undefined
  const refreshMs = lazy.value?.refreshMs
  // D110 (also for charts): the timer runs only after a successful answer is on screen.
  if (!live || refreshMs === undefined || status.value !== 'ready') {
    return
  }
  const delay = refreshDelay(refreshMs, failures, Math.max(0, notBefore - Date.now()))
  timer = setTimeout(tick, delay)
}

function tick(): void {
  timer = undefined
  if (document.visibilityState === 'hidden') {
    dueWhileHidden = true
    return
  }
  void request(false)
}

function onVisibility(): void {
  if (live && dueWhileHidden && document.visibilityState === 'visible') {
    dueWhileHidden = false
    void request(false)
  }
}

function drop(): void {
  data.value = undefined
  stale.value = false
  message.value = undefined
}

function apply(result: LazyChartResult, first: boolean): void {
  switch (result.state) {
    case 'ready':
      data.value = result.data
      status.value = 'ready'
      stale.value = false
      message.value = undefined
      failures = 0
      notBefore = 0
      return
    case 'forbidden':
    case 'not_found':
      drop()
      status.value = result.state
      stop()
      return
    case 'expired':
      drop()
      status.value = 'error'
      retryable.value = false
      stop()
      options.onSessionExpired(result.status)
      return
  }
  if (result.reason === 'refused') {
    drop()
    status.value = 'error'
    retryable.value = false
    stop()
    return
  }
  failures += 1
  notBefore = result.retryAfter === undefined ? 0 : Date.now() + result.retryAfter * 1000
  if (data.value !== undefined && !first) {
    // The shown data stays, marked stale; a 429 message is not shown during a refresh.
    stale.value = true
    return
  }
  status.value = 'error'
  retryable.value = true
  message.value = result.message
}

async function request(first: boolean): Promise<void> {
  const target = lazy.value
  if (target === undefined) {
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  try {
    const result = await loadChartWidget(target.url, target.spec, { signal: current.signal, refresh: !first })
    if (current.signal.aborted) {
      return
    }
    apply(result, first)
  } catch {
    // Aborted: unmounted, stopped or a newer request.
    return
  }
  if (controller === current) {
    controller = undefined
    schedule()
  }
}

function start(): void {
  stop()
  failures = 0
  notBefore = 0
  stale.value = false
  message.value = undefined
  const current = view.value
  if (current.source === 'invalid') {
    data.value = undefined
    status.value = 'error'
    retryable.value = false
    return
  }
  if (current.source === 'embedded') {
    data.value = current.data
    status.value = 'ready'
    return
  }
  data.value = undefined
  status.value = 'loading'
  live = mayRefresh.value
  void request(true)
}

// D50: the retry button waits out a `Retry-After`.
const retryWaiting = ref(false)
let retryTimer: ReturnType<typeof setTimeout> | undefined
watch(status, (value) => {
  clearTimeout(retryTimer)
  const wait = notBefore - Date.now()
  retryWaiting.value = value === 'error' && wait > 0
  if (retryWaiting.value) {
    retryTimer = setTimeout(() => (retryWaiting.value = false), Math.min(wait, MAX_TIMER_MS))
  }
})

function retry(): void {
  if (Date.now() < notBefore) {
    return
  }
  clearTimeout(timer)
  timer = undefined
  status.value = 'loading'
  live = mayRefresh.value
  void request(true)
}

let offStop: (() => void) | undefined
// D78: timers stop on Inertia navigation; a chart still there after a visit
// to another page starts afresh. A visit that stays on the page (a partial
// reload) leaves it alone.
let pageUrl = ''
let offNavigate: (() => void) | undefined
function onNavigate(): void {
  const url = window.location.href
  if (url === pageUrl) {
    return
  }
  pageUrl = url
  if (view.value.source !== 'lazy') {
    return
  }
  stop()
  void nextTick(() => {
    if (mounted) {
      start()
    }
  })
}

onMounted(() => {
  mounted = true
  pageUrl = window.location.href
  offStop = onStopChartRefresh(stop)
  offNavigate = router.on('navigate', onNavigate)
  document.addEventListener('visibilitychange', onVisibility)
  start()
})
watch(
  () => JSON.stringify(props.widget),
  () => {
    if (mounted) {
      start()
    }
  },
)
// Another user (or none): nothing of the previous one's data stays.
watch(
  () => JSON.stringify(shared.value?.user ?? null),
  () => {
    if (mounted && view.value.source === 'lazy') {
      start()
    }
  },
)

// --- Drawing -------------------------------------------------------------

const plot = ref<HTMLElement | null>(null)
const theme = shallowRef<ChartTheme>(FALLBACK_THEME)
const narrow = ref(false)
const axisNames = computed(() => ({ x: t('ui.chart.x'), y: t('ui.chart.y') }))
let chart: ECharts | undefined
let resizer: ResizeObserver | undefined
let modeWatcher: MutationObserver | undefined

const HEIGHTS = { sm: 'h-48', md: 'h-72', lg: 'h-72 sm:h-96' } as const
const heightClass = computed(() => HEIGHTS[spec.value?.height ?? 'md'])
const reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

let drawnSpec = ''

function draw(): void {
  if (chart === undefined || spec.value === undefined || data.value === undefined) {
    return
  }
  // A new widget definition starts from a clean chart; a data refresh merges, so it animates.
  const specKey = JSON.stringify(spec.value)
  if (specKey !== drawnSpec) {
    chart.clear()
    drawnSpec = specKey
  }
  chart.setOption(chartOption(spec.value, data.value, { locale: locale.value, theme: theme.value, still: !animate || reducedMotion, narrow: narrow.value, axisNames: axisNames.value, totalName: t('ui.chart.total') }), {
    replaceMerge: ['series'],
  })
}

function mountChart(element: HTMLElement): void {
  theme.value = readChartTheme(element)
  narrow.value = element.clientWidth > 0 && element.clientWidth < 480
  chart = init(element, null, { renderer: 'svg', locale: 'EN' })
  draw()
  if (typeof ResizeObserver !== 'undefined') {
    resizer = new ResizeObserver(() => {
      const isNarrow = element.clientWidth > 0 && element.clientWidth < 480
      if (isNarrow !== narrow.value) {
        narrow.value = isNarrow
      }
      chart?.resize()
    })
    resizer.observe(element)
  }
  modeWatcher = new MutationObserver(() => {
    theme.value = readChartTheme(element)
  })
  modeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
}

function disposeChart(): void {
  resizer?.disconnect()
  modeWatcher?.disconnect()
  resizer = undefined
  modeWatcher = undefined
  chart?.dispose()
  chart = undefined
  drawnSpec = ''
}

watch(
  plot,
  (element) => {
    disposeChart()
    if (element) {
      mountChart(element)
    }
  },
  { flush: 'post' },
)
watch([data, theme, narrow, locale, spec, axisNames, () => datetimeView()], draw, { flush: 'post' })

onBeforeUnmount(() => {
  mounted = false
  stop()
  offStop?.()
  offNavigate?.()
  clearTimeout(retryTimer)
  document.removeEventListener('visibilitychange', onVisibility)
  disposeChart()
})

// --- Table view ----------------------------------------------------------

interface TableView {
  head: string[]
  rows: string[][]
}

const table = computed<TableView | undefined>(() => {
  const current = data.value
  const chartSpec = spec.value
  if (current === undefined || chartSpec === undefined) {
    return undefined
  }
  const figure = (value: Parameters<typeof formatFigure>[0] | null | undefined) => (value === null || value === undefined ? '—' : formatFigure(value, chartSpec.format, locale.value))
  if (current.group === 'gauge') {
    return { head: ['', chartSpec.title], rows: [[t('ui.chart.value'), figure(current.value)], [t('ui.chart.min'), figure(current.min)], [t('ui.chart.max'), figure(current.max)]] }
  }
  if (current.group === 'scatter') {
    return {
      head: ['', chartSpec.xLabel ?? t('ui.chart.x'), chartSpec.yLabel ?? t('ui.chart.y')],
      rows: current.series.flatMap((one) => one.points.map((point) => [one.label, formatPlain(point.x, locale.value), figure(point.y)])),
    }
  }
  if (chartSpec.kind === 'waterfall') {
    // D228: each label with its value, totals marked.
    const totals = new Set(current.totals ?? [])
    return {
      head: [chartSpec.xLabel ?? t('ui.chart.label'), ...current.series.map((one) => one.label)],
      rows: current.labels.map((label, index) => [totals.has(index) ? `${label} (${t('ui.chart.total')})` : label, ...current.series.map((one) => figure(one.values[index]))]),
    }
  }
  return {
    head: [chartSpec.xLabel ?? t('ui.chart.label'), ...current.series.map((one) => one.label)],
    rows: current.labels.map((label, index) => [fullLabel(label, chartSpec.xType, chartSpec.xUnit, locale.value), ...current.series.map((one) => figure(one.values[index]))]),
  }
})

const STATE_KEYS = { forbidden: 'ui.state.forbidden', not_found: 'ui.state.not_found', error: 'ui.state.error' } as const
const stateKey = computed(() => (status.value === 'forbidden' || status.value === 'not_found' || status.value === 'error' ? STATE_KEYS[status.value] : undefined))
</script>

<template>
  <UnsupportedWidget
    v-if="unknownKind !== undefined"
    :type="`chart:${unknownKind}`"
  />
  <UCard
    v-else
    class="h-full"
    :ui="{ header: 'px-4 py-3 sm:px-5', body: 'p-3 sm:p-4' }"
    data-xk="chart-widget"
    :data-xk-chart="spec?.kind"
    :data-xk-source="view.source"
    :data-xk-state="status"
    :data-xk-stale="stale ? '' : undefined"
    :aria-busy="status === 'loading' ? 'true' : undefined"
    :aria-labelledby="headingId"
  >
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h2
            :id="headingId"
            class="text-base font-semibold text-highlighted break-words"
          >
            {{ title ?? '' }}
          </h2>
          <p
            v-if="spec?.description"
            class="mt-0.5 text-sm text-muted break-words"
            data-xk="chart-description"
          >
            {{ spec.description }}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <span
            v-if="stale"
            class="inline-flex items-center gap-1 text-xs text-warning"
            data-xk="chart-stale"
          ><UIcon
            name="i-lucide-clock-alert"
            class="size-3.5"
            aria-hidden="true"
          />{{ t('ui.chart.stale') }}</span>
          <UButton
            v-if="status === 'ready' && !empty"
            :icon="asTable ? 'i-lucide-chart-line' : 'i-lucide-table'"
            :aria-label="asTable ? t('ui.chart.show_chart') : t('ui.chart.show_table')"
            :aria-pressed="asTable ? 'true' : 'false'"
            color="neutral"
            variant="ghost"
            size="xs"
            data-xk="chart-toggle"
            @click="asTable = !asTable"
          />
        </div>
      </div>
    </template>

    <div
      v-if="status === 'loading'"
      :class="['flex flex-col justify-end gap-2', heightClass]"
      data-xk="chart-loading"
    >
      <span class="sr-only">{{ t('ui.state.loading') }}</span>
      <USkeleton class="h-full w-full rounded-md" />
    </div>
    <div
      v-else-if="stateKey"
      :class="['flex flex-col items-center justify-center gap-2 text-center', heightClass]"
      role="alert"
      data-xk="chart-state"
      :data-xk-state="status"
    >
      <span class="text-sm text-muted">{{ t(stateKey) }}</span>
      <span
        v-if="message"
        class="text-sm text-muted"
        data-xk="chart-message"
      >{{ message }}</span>
      <UButton
        v-if="status === 'error' && retryable"
        :label="t('ui.action.retry')"
        color="neutral"
        variant="outline"
        size="xs"
        icon="i-lucide-rotate-cw"
        :disabled="retryWaiting"
        data-xk="chart-retry"
        @click="retry"
      />
    </div>
    <div
      v-else-if="empty"
      :class="['flex items-center justify-center text-sm text-muted', heightClass]"
      data-xk="chart-empty"
    >
      {{ t('ui.chart.empty') }}
    </div>
    <div
      v-else-if="asTable && table"
      :class="['overflow-auto', heightClass]"
      data-xk="chart-table"
    >
      <table class="w-full text-sm">
        <thead class="sticky top-0 bg-default">
          <tr>
            <th
              v-for="(cell, index) in table.head"
              :key="index"
              scope="col"
              :class="['border-b border-default px-2 py-1.5 font-medium text-muted', index === 0 ? 'text-start' : 'text-end']"
            >
              {{ cell }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, rowIndex) in table.rows"
            :key="rowIndex"
            class="odd:bg-elevated/40"
          >
            <template
              v-for="(cell, index) in row"
              :key="index"
            >
              <th
                v-if="index === 0"
                scope="row"
                class="px-2 py-1.5 text-start font-normal text-default"
              >
                {{ cell }}
              </th>
              <td
                v-else
                class="px-2 py-1.5 text-end tabular-nums text-default whitespace-nowrap"
              >
                {{ cell }}
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="showsChart"
      ref="plot"
      :class="['w-full', heightClass]"
      role="img"
      :aria-labelledby="headingId"
      data-xk="chart-plot"
    />
  </UCard>
</template>
