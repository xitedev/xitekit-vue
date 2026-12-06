<script setup lang="ts">
import { computed } from 'vue'

/** A playground app block (D77 `component`): a price line drawn from decimal strings. */
const props = defineProps<{ props: { points?: unknown; currency?: unknown } }>()

const values = computed(() => (Array.isArray(props.props.points) ? props.props.points.map(Number).filter(Number.isFinite) : []))
const path = computed(() => {
  const list = values.value
  if (list.length < 2) {
    return ''
  }
  const min = Math.min(...list)
  const max = Math.max(...list)
  const range = max - min || 1
  return list.map((value, index) => `${index === 0 ? 'M' : 'L'}${(index / (list.length - 1)) * 300},${76 - ((value - min) / range) * 68}`).join(' ')
})
const last = computed(() => values.value.at(-1))
</script>

<template>
  <div class="space-y-2">
    <p class="text-2xl font-semibold text-highlighted tabular-nums">
      {{ last?.toFixed(2) }} <span class="text-sm font-normal text-muted">{{ String(props.props.currency ?? '') }}</span>
    </p>
    <svg
      viewBox="0 0 300 80"
      class="h-20 w-full text-primary"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        :d="path"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        vector-effect="non-scaling-stroke"
        stroke-linejoin="round"
      />
    </svg>
  </div>
</template>
