<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, useId } from 'vue'
import { useXitekitI18n } from '../context'
import { safeLocalHref } from '../security/href'
import { isIconToken } from './cells'
import { readProgress, readProgressResponse, type ProgressView } from './listProgress'
import { useLiveWidget } from './useLiveWidget'
import WidgetLoadState from './WidgetLoadState.vue'
import WidgetStale from './WidgetStale.vue'

/**
 * A `progress` widget (D119): one labelled bar from 0 to `max`, exposed as
 * `role="progressbar"` with `aria-valuemin`, `aria-valuemax`,
 * `aria-valuenow` and `aria-valuetext` (the shown reading). The reading is
 * always shown as text, so tone is never the only cue. Without `valueText`
 * the reading is `floor(100 × value / max)` percent in the display locale.
 * Embedded or lazy, live with `refreshMs` like a lazy stat (D110).
 */
const props = defineProps<{
  widget: Record<string, unknown>
}>()

const { locale } = useXitekitI18n()
const label = computed(() => (typeof props.widget.label === 'string' && props.widget.label !== '' ? props.widget.label : undefined))
const icon = computed(() => (isIconToken(props.widget.icon) ? props.widget.icon : undefined))
const href = computed(() => safeLocalHref(props.widget.href))
const hasValue = computed(() => 'value' in props.widget)
// Only a lazy bar that can show its answer loads (no label: the error state, nothing fetched).
const lazy = computed(() => props.widget.url !== undefined && !hasValue.value && label.value !== undefined)

const live = useLiveWidget(() => props.widget, () => lazy.value, readProgressResponse)

const bar = computed<ProgressView | undefined>(() => {
  if (label.value === undefined || live.badRefresh.value || (hasValue.value && props.widget.url !== undefined)) {
    return undefined
  }
  if (!lazy.value) {
    return hasValue.value ? readProgress(props.widget) : undefined
  }
  const result = live.loaded.value
  return result.state === 'ready' ? readProgress(result.part) : undefined
})
const state = computed(() => live.state.value ?? (bar.value === undefined ? 'error' : undefined))
const reading = computed(() => {
  const view = bar.value
  if (!view) {
    return ''
  }
  return view.valueText ?? new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(view.percent / 100)
})
const TONE_BAR = { success: 'bg-success', danger: 'bg-error', warning: 'bg-warning', neutral: 'bg-inverted', info: 'bg-info' } as const
const labelId = useId()
</script>

<template>
  <section
    class="h-full rounded-lg border border-default bg-default p-4"
    data-xk="progress-widget"
    :data-xk-state="state"
    :data-xk-stale="live.stale.value ? '' : undefined"
    :aria-busy="state === 'loading' ? 'true' : undefined"
  >
    <div class="mb-2 flex items-center gap-2">
      <UIcon
        v-if="icon"
        :name="icon"
        class="size-5 shrink-0 text-primary"
        aria-hidden="true"
      />
      <component
        :is="href ? ULink : 'span'"
        :id="labelId"
        :to="href"
        :class="['min-w-0 flex-1 truncate text-sm font-medium', href ? 'text-primary' : 'text-muted']"
      >
        {{ label }}
      </component>
      <span
        v-if="bar && !state"
        class="shrink-0 text-sm font-semibold text-highlighted tabular-nums"
        aria-hidden="true"
        data-xk="progress-reading"
      >{{ reading }}</span>
    </div>
    <WidgetLoadState
      v-if="state"
      :state="state"
      :message="live.message.value"
      :can-retry="live.canRetry.value && !live.badRefresh.value && lazy"
      @retry="live.retry"
    />
    <template v-else-if="bar">
      <div
        role="progressbar"
        :aria-labelledby="labelId"
        aria-valuemin="0"
        :aria-valuemax="bar.max"
        :aria-valuenow="bar.value"
        :aria-valuetext="reading"
        class="h-2 w-full overflow-hidden rounded-full bg-accented"
        data-xk="progress-bar"
        :data-xk-tone="bar.tone"
      >
        <div
          :class="['h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500', bar.tone ? TONE_BAR[bar.tone] : 'bg-primary']"
          :style="{ width: `${bar.percent}%` }"
        />
      </div>
      <WidgetStale
        v-if="live.stale.value"
        class="mt-2"
      />
    </template>
  </section>
</template>
