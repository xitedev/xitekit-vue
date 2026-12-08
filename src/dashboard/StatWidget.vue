<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import UPageCard from '@nuxt/ui/components/PageCard.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { safeLocalHref } from '../security/href'
import type { StatWidget } from '../spec'
import { TONE_COLORS } from './format'
import { readStatResponse } from './lazy'
import { statDisplay, type StatDisplay } from './stat'
import { useLiveWidget } from './useLiveWidget'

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

const label = computed(() => (typeof props.widget.label === 'string' ? props.widget.label : ''))
const masked = computed(() => 'masked' in props.widget)
const valueType = computed(() => (typeof props.widget.valueType === 'string' ? props.widget.valueType : undefined))
/** Lazy: a `url` and no `value` (exactly one of the two; both or neither is invalid). */
const lazy = computed(() => props.widget.url !== undefined && !('value' in props.widget))
const hasCardHref = computed(() => props.widget.href !== undefined)

// D56 / D110: the shared live-widget transport. An answer whose value does
// not fit the stat counts as invalid, so a first load shows the error state
// and a refresh keeps the shown value, marked stale.
const live = useLiveWidget(
  () => props.widget,
  () => lazy.value && !masked.value,
  (body) => {
    const part = readStatResponse(body, valueType.value)
    return part !== undefined && statDisplay(part, locale.value, hasCardHref.value).kind !== 'invalid' ? part : undefined
  },
  () => valueType.value,
)
const { stale, refreshed, canRetry, retry, badRefresh } = live

const display = computed<StatDisplay | undefined>(() => {
  if (masked.value || badRefresh.value || ('value' in props.widget && props.widget.url !== undefined)) {
    return { kind: 'invalid' }
  }
  if (!lazy.value) {
    return 'value' in props.widget ? statDisplay(props.widget, locale.value, hasCardHref.value) : { kind: 'invalid' }
  }
  const result = live.loaded.value
  if (result.state !== 'ready') {
    return undefined
  }
  return statDisplay(result.part, locale.value, hasCardHref.value)
})

/** The lazy load's state shown in place of the value; `undefined` once a value shows. */
const lazyState = computed(() => {
  if (!lazy.value || masked.value || badRefresh.value) {
    return undefined
  }
  // A value that stops fitting (a locale change) shows the error state.
  return live.state.value ?? (display.value?.kind === 'invalid' ? 'error' : undefined)
})
const lazyMessage = live.message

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
