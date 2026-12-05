<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import UPageCard from '@nuxt/ui/components/PageCard.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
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
 * value. No timer, focus or visibility reload.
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
let controller: AbortController | undefined

async function load(): Promise<void> {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loaded.value = { state: 'loading' }
  try {
    const result = await loadStatWidget(props.widget.url, valueType.value, { signal: current.signal })
    if (current.signal.aborted) {
      return
    }
    loaded.value = result
    if (result.state === 'expired') {
      options.onSessionExpired(result.status)
    }
  } catch {
    // Aborted: unmounted or a new url.
  }
}

onMounted(() => {
  if (lazy.value && !masked.value) {
    void load()
  }
})
watch(
  () => props.widget.url,
  (url, previous) => {
    if (lazy.value && !masked.value && url !== previous) {
      void load()
    }
  },
)
onBeforeUnmount(() => controller?.abort())

const display = computed<StatDisplay | undefined>(() => {
  if (masked.value || ('value' in props.widget && props.widget.url !== undefined)) {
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
  if (!lazy.value || masked.value) {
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
const canRetry = computed(() => !(loaded.value.state === 'error' && loaded.value.reason === 'refused'))

function retry(): void {
  const result = loaded.value
  // D50: never before the `Retry-After` of a 429.
  if (result.state === 'error' && result.notBefore !== undefined && Date.now() < result.notBefore) {
    return
  }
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
        :class="['flex flex-wrap items-center gap-2', motion(MOTION.rise)]"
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
          :class="display.kind === 'empty' ? 'text-base font-normal text-muted' : undefined"
        >{{ display.kind === 'figure' || display.kind === 'text' ? display.text : display.kind === 'empty' ? t('ui.dashboard.no_value') : '—' }}</span>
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
      </div>
    </template>
  </UPageCard>
</template>
