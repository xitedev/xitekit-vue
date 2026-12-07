<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import UPageCard from '@nuxt/ui/components/PageCard.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { router } from '@inertiajs/vue3'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { usePageContext, useXitekit, useXitekitI18n } from '../context'
import { onStopChartRefresh, refreshDelay, validRefreshMs } from '../chart/refresh'
import { safeLocalHref } from '../security/href'
import type { StatWidget } from '../spec'
import { TONE_COLORS } from './format'
import { loadStatWidget, type LazyStatResult } from './lazy'
import { statDisplay, type StatDisplay } from './stat'

/**
 * A `stat` widget: label, icon, an optional card link (a `localHref`, D68), and its
 * value (`statDisplay`): a number or money figure formatted with the
 * display locale (D19) with an optional delta (arrow plus accessible
 * direction label, tone as color), or a text, date, instant, badge or link
 * value (D55). `value: null` with a `valueType` shows `ui.dashboard.no_value`.
 *
 * A stat with `url` instead of `value` is lazy (D56): one plain-JSON
 * `GET {url}` per mount (and per explicit retry, never before a 429's
 * `Retry-After`), a skeleton while it loads, and `ui.state.forbidden`,
 * `ui.state.not_found` or `ui.state.error` (with a retry) in place of the
 * value. No timer, focus or visibility reload, except with `refreshMs`
 * (D110): in the `app` layout, after the first successful answer, it
 * re-requests every `refreshMs` while the page is visible (backoff after
 * failures, never before `Retry-After`), keeps the shown value meanwhile and
 * marks it stale (`ui.dashboard.stale`) when a refresh fails; 403/404 and
 * 401/419 drop it. Refreshes are not announced.
 *
 * Stats are never masked: a stat the actor may not see is absent from the
 * payload. A stat that carries a `masked` key anyway, or a value that breaks
 * its encoding, fails closed: a dash, no delta, nothing of the value in the
 * DOM.
 */
const props = defineProps<{
  widget: StatWidget
}>()

const { t, locale } = useXitekitI18n()
const { options } = useXitekit()

const label = computed(() => (typeof props.widget.label === 'string' ? props.widget.label : ''))
const masked = computed(() => 'masked' in props.widget)
const valueType = computed(() => (typeof props.widget.valueType === 'string' ? props.widget.valueType : undefined))
/** Lazy: a `url` and no `value` (exactly one of the two; both or neither is invalid). */
const lazy = computed(() => props.widget.url !== undefined && !('value' in props.widget))
const hasCardHref = computed(() => props.widget.href !== undefined)

const loaded = shallowRef<LazyStatResult | { state: 'loading' }>({ state: 'loading' })
/** D110: a refresh failed; the shown value stays, marked stale. */
const stale = ref(false)
/** A refreshed value switches in place; only the first one rises in. */
const refreshed = ref(false)
let controller: AbortController | undefined

// --- D110 live refresh, as a live chart (D78 item 7) ----------------------
const { shared } = usePageContext()
const refreshMs = computed(() => (lazy.value ? validRefreshMs(props.widget.refreshMs) : undefined))
/** `refreshMs` without `url`, or out of its bounds: the stat is invalid, like a chart (fail closed). */
const badRefresh = computed(() => 'refreshMs' in props.widget && refreshMs.value === undefined)
const mayRefresh = computed(() => refreshMs.value !== undefined && shared.value?.layout?.kind === 'app')
let timer: ReturnType<typeof setTimeout> | undefined
let failures = 0
let notBefore = 0
let dueWhileHidden = false
let live = false
let mounted = false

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
  const every = refreshMs.value
  // The timer runs only after a successful answer is on screen.
  if (!live || every === undefined || loaded.value.state !== 'ready' || lazyState.value !== undefined) {
    return
  }
  timer = setTimeout(tick, refreshDelay(every, failures, Math.max(0, notBefore - Date.now())))
}

function tick(): void {
  timer = undefined
  if (document.visibilityState === 'hidden') {
    dueWhileHidden = true
    return
  }
  void load(true)
}

function onVisibility(): void {
  if (live && dueWhileHidden && document.visibilityState === 'visible') {
    dueWhileHidden = false
    void load(true)
  }
}

/** A refresh answer: a fitting value replaces the shown one; anything else marks it stale. */
function applyRefresh(result: LazyStatResult): void {
  if (result.state === 'ready' && statDisplay(result.part, locale.value, hasCardHref.value).kind !== 'invalid') {
    refreshed.value = true
    loaded.value = result
    stale.value = false
    failures = 0
    notBefore = 0
    return
  }
  if (result.state === 'forbidden' || result.state === 'not_found' || result.state === 'expired' || (result.state === 'error' && result.reason === 'refused')) {
    stale.value = false
    loaded.value = result
    stop()
    if (result.state === 'expired') {
      options.onSessionExpired(result.status)
    }
    return
  }
  failures += 1
  notBefore = result.state === 'error' && result.notBefore !== undefined ? result.notBefore : 0
  stale.value = true
}

async function load(refresh = false): Promise<void> {
  controller?.abort()
  const current = new AbortController()
  controller = current
  if (!refresh) {
    loaded.value = { state: 'loading' }
    stale.value = false
    refreshed.value = false
  }
  try {
    const result = await loadStatWidget(props.widget.url, valueType.value, { signal: current.signal, refresh })
    if (current.signal.aborted) {
      return
    }
    if (refresh) {
      applyRefresh(result)
    } else {
      loaded.value = result
      if (result.state === 'ready') {
        failures = 0
        notBefore = 0
      } else if (result.state === 'error') {
        notBefore = result.notBefore ?? 0
      }
      if (result.state === 'expired') {
        stop()
        options.onSessionExpired(result.status)
      }
    }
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
  if (lazy.value && !masked.value && !badRefresh.value) {
    live = mayRefresh.value
    void load()
  }
}

// Timers stop on Inertia navigation; a stat still there after a visit to
// another page starts afresh. A visit that stays on the page leaves it alone.
let pageUrl = ''
let offNavigate: (() => void) | undefined
let offStop: (() => void) | undefined
function onNavigate(): void {
  const url = window.location.href
  if (url === pageUrl) {
    return
  }
  pageUrl = url
  if (!lazy.value) {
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
  () => [props.widget.url, props.widget.refreshMs, valueType.value, mayRefresh.value],
  (now, before) => {
    if (mounted && JSON.stringify(now) !== JSON.stringify(before)) {
      start()
    }
  },
)
// Another user (or none): nothing of the previous one's value stays.
watch(
  () => JSON.stringify(shared.value?.user ?? null),
  () => {
    if (mounted && lazy.value) {
      start()
    }
  },
)
onBeforeUnmount(() => {
  mounted = false
  stop()
  offStop?.()
  offNavigate?.()
  document.removeEventListener('visibilitychange', onVisibility)
})

const display = computed<StatDisplay | undefined>(() => {
  if (masked.value || badRefresh.value || ('value' in props.widget && props.widget.url !== undefined)) {
    return { kind: 'invalid' }
  }
  if (!lazy.value) {
    return 'value' in props.widget ? statDisplay(props.widget, locale.value, hasCardHref.value) : { kind: 'invalid' }
  }
  const result = loaded.value
  if (result.state !== 'ready') {
    return undefined
  }
  return statDisplay(result.part, locale.value, hasCardHref.value)
})

/** The lazy load's state shown in place of the value; `undefined` once a value shows. */
const lazyState = computed<'loading' | 'forbidden' | 'not_found' | 'error' | undefined>(() => {
  if (!lazy.value || masked.value || badRefresh.value) {
    return undefined
  }
  const result = loaded.value
  switch (result.state) {
    case 'loading':
    case 'forbidden':
    case 'not_found':
      return result.state
    case 'ready':
      return display.value?.kind === 'invalid' ? 'error' : undefined
    default:
      return 'error'
  }
})
const lazyMessage = computed(() => (loaded.value.state === 'error' ? loaded.value.message : undefined))
/** A refused url never loads; every other failure (an invalid answer included) may retry. */
const canRetry = computed(() => loaded.value.state !== 'expired' && !(loaded.value.state === 'error' && loaded.value.reason === 'refused'))

function retry(): void {
  const result = loaded.value
  // D50: never before the `Retry-After` of a 429.
  if (result.state === 'error' && result.notBefore !== undefined && Date.now() < result.notBefore) {
    return
  }
  live = mayRefresh.value
  void load()
}

const href = computed(() => (display.value?.kind === 'link' ? undefined : safeLocalHref(props.widget.href)))
const icon = computed(() =>
  typeof props.widget.icon === 'string' && /^[a-z0-9]+([:-][a-z0-9]+)*$/.test(props.widget.icon) ? props.widget.icon : undefined,
)
const ARROWS = { up: 'i-lucide-arrow-up-right', down: 'i-lucide-arrow-down-right', flat: undefined } as const
const STATE_KEYS = { forbidden: 'ui.state.forbidden', not_found: 'ui.state.not_found', error: 'ui.state.error' } as const
const motion = useMotion()
// A changed value remounts, so it rises in instead of switching in place.
const statKey = computed(() => (display.value ? JSON.stringify(display.value) : ''))
</script>

<template>
  <UPageCard
    :title="label"
    :icon="icon"
    :to="href"
    variant="outline"
    class="h-full"
    :ui="{ title: 'text-sm font-medium text-muted', description: 'mt-1' }"
    :data-xk-stat-state="lazyState"
    :data-xk-stale="stale ? '' : undefined"
    :aria-busy="lazyState === 'loading' ? 'true' : undefined"
  >
    <template #description>
      <div
        v-if="lazyState === 'loading'"
        data-xk="stat-loading"
      >
        <span class="sr-only">{{ t('ui.state.loading') }}</span>
        <USkeleton class="h-8 w-24" />
      </div>
      <div
        v-else-if="lazyState"
        class="flex flex-wrap items-center gap-2"
        role="alert"
        data-xk="stat-state"
        :data-xk-state="lazyState"
      >
        <span class="text-sm text-muted">{{ t(STATE_KEYS[lazyState]) }}</span>
        <span
          v-if="lazyMessage"
          class="text-sm text-muted"
          data-xk="stat-message"
        >{{ lazyMessage }}</span>
        <UButton
          v-if="lazyState === 'error' && canRetry"
          :label="t('ui.action.retry')"
          color="neutral"
          variant="outline"
          size="xs"
          icon="i-lucide-rotate-cw"
          data-xk="stat-retry"
          @click.prevent.stop="retry"
        />
      </div>
      <div
        v-else-if="display"
        :key="statKey"
        :class="['flex flex-wrap items-center gap-2', refreshed ? undefined : motion(MOTION.rise)]"
      >
        <UBadge
          v-if="display.kind === 'badge'"
          :color="display.color"
          variant="subtle"
          size="lg"
          data-xk="stat-value"
          data-xk-value-type="badge"
        >
          {{ display.text }}
        </UBadge>
        <ULink
          v-else-if="display.kind === 'link'"
          :to="display.href"
          class="text-lg font-semibold text-primary"
          data-xk="stat-value"
          data-xk-value-type="link"
        >
          {{ display.text }}
        </ULink>
        <span
          v-else
          class="text-2xl font-semibold text-highlighted tabular-nums"
          data-xk="stat-value"
          :data-xk-value-type="valueType"
          :data-xk-empty="display.kind === 'empty' ? '' : undefined"
          :data-xk-masked="masked ? '' : undefined"
          :class="display.kind === 'empty' || display.kind === 'unsupported' ? 'text-base font-normal text-muted' : undefined"
        >{{ display.kind === 'figure' || display.kind === 'text' ? display.text : display.kind === 'empty' ? t('ui.dashboard.no_value') : display.kind === 'unsupported' ? t('ui.state.unsupported') : '—' }}</span>
        <UBadge
          v-if="display.kind === 'figure' && display.delta"
          :color="TONE_COLORS[display.delta.tone]"
          :icon="ARROWS[display.delta.direction]"
          variant="subtle"
          size="sm"
          class="max-w-full flex-wrap"
          data-xk="stat-delta"
          :data-xk-direction="display.delta.direction"
          :data-xk-tone="display.delta.tone"
        >
          <span class="sr-only">{{ t(display.delta.labelKey) }}</span>{{ ' ' }}<span class="tabular-nums">{{ display.delta.text }}</span>{{ display.delta.period ? ' ' : '' }}<span
            v-if="display.delta.period"
            class="whitespace-normal break-words"
            data-xk="stat-delta-period"
          >{{ display.delta.period }}</span>
        </UBadge>
        <span
          v-if="stale"
          class="inline-flex items-center gap-1 text-xs text-warning"
          data-xk="stat-stale"
        ><UIcon
          name="i-lucide-clock-alert"
          class="size-3.5"
          aria-hidden="true"
        />{{ t('ui.dashboard.stale') }}</span>
      </div>
    </template>
  </UPageCard>
</template>
