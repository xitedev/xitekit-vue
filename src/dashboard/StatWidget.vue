<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UPageCard from '@nuxt/ui/components/PageCard.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { safeHref } from '../security/href'
import type { StatWidget } from '../spec'
import { TONE_COLORS, formatDelta, formatStatValue } from './format'

/**
 * A `stat` widget: label, value formatted with the display locale (D19),
 * an optional delta (arrow plus accessible direction label, tone as color)
 * and an optional icon. The card links to `href` only when it passes
 * `safeHref`. Stats are never masked: a stat the actor may not see is
 * absent from the payload. A stat that carries a `masked` key anyway (any
 * value, invalid per spec) fails closed: its value is a dash and its delta
 * is not shown, so the figure never reaches the DOM. The same holds for a
 * value outside the D19 encodings (a mask string, an integer string, ...):
 * the delta is shown only next to a formatted value, never next to a dash.
 */
const props = defineProps<{
  widget: StatWidget
}>()

const { t, locale } = useXitekitI18n()

const label = computed(() => (typeof props.widget.label === 'string' ? props.widget.label : ''))
const masked = computed(() => 'masked' in props.widget)
const value = computed(() => (masked.value ? undefined : formatStatValue(props.widget.value, locale.value)))
const delta = computed(() =>
  value.value === undefined ? undefined : formatDelta(props.widget.delta, props.widget.value, locale.value),
)
const href = computed(() => safeHref(props.widget.href))
const icon = computed(() =>
  typeof props.widget.icon === 'string' && /^[a-z0-9]+([:-][a-z0-9]+)*$/.test(props.widget.icon) ? props.widget.icon : undefined,
)
const ARROWS = { up: 'i-lucide-arrow-up-right', down: 'i-lucide-arrow-down-right', flat: undefined } as const
</script>

<template>
  <UPageCard
    :title="label"
    :icon="icon"
    :to="href"
    variant="outline"
    class="h-full"
    :ui="{ title: 'text-sm font-medium text-muted', description: 'mt-1' }"
  >
    <template #description>
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="text-2xl font-semibold text-highlighted tabular-nums"
          data-xk="stat-value"
          :data-xk-masked="masked ? 'true' : undefined"
        >{{ value ?? '—' }}</span>
        <UBadge
          v-if="delta"
          :color="TONE_COLORS[delta.tone]"
          :icon="ARROWS[delta.direction]"
          variant="subtle"
          size="sm"
          data-xk="stat-delta"
          :data-xk-direction="delta.direction"
          :data-xk-tone="delta.tone"
        >
          <span class="sr-only">{{ t(delta.labelKey) }}</span>
          <span class="tabular-nums">{{ delta.text }}</span>
        </UBadge>
      </div>
    </template>
  </UPageCard>
</template>
