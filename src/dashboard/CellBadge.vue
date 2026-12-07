<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed } from 'vue'
import type { BadgeColor, BadgeVariant } from './cells'

/**
 * A badge or relation chip in one of the D90 variants. `soft`, `solid` and
 * `outline` are Nuxt UI badges; `subtle` is the text in its color and `dot`
 * a colored dot before plain text (a status). The text is always there:
 * with `srOnly` it is for assistive technology and the tooltip only, so
 * meaning never rests on color.
 */
const props = defineProps<{
  text: string
  color: BadgeColor
  variant?: BadgeVariant
  icon?: string
  srOnly?: boolean
}>()

// Tailwind needs literal class names.
const DOTS: Record<BadgeColor, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  error: 'bg-error',
  neutral: 'bg-(--ui-border-accented)',
}
const TEXTS: Record<BadgeColor, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  success: 'text-success',
  info: 'text-info',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-toned',
}

const variant = computed<BadgeVariant>(() => props.variant ?? 'soft')
const title = computed(() => (props.srOnly ? props.text : undefined))
</script>

<template>
  <span
    v-if="variant === 'dot'"
    class="inline-flex items-center gap-1.5"
    :title="title"
    data-xk="cell-badge"
    data-xk-variant="dot"
  >
    <span
      :class="['size-2 shrink-0 rounded-full', DOTS[color]]"
      aria-hidden="true"
    />
    <UIcon
      v-if="icon"
      :name="icon"
      :class="['size-4 shrink-0', TEXTS[color]]"
      aria-hidden="true"
    />
    <span :class="srOnly ? 'sr-only' : undefined">{{ text }}</span>
  </span>
  <span
    v-else-if="variant === 'subtle'"
    :class="['inline-flex items-center gap-1 font-medium', TEXTS[color]]"
    :title="title"
    data-xk="cell-badge"
    data-xk-variant="subtle"
  >
    <UIcon
      v-if="icon"
      :name="icon"
      class="size-4 shrink-0"
      aria-hidden="true"
    />
    <span :class="srOnly ? 'sr-only' : undefined">{{ text }}</span>
  </span>
  <UBadge
    v-else
    :color="color"
    :variant="variant"
    :icon="icon"
    :title="title"
    data-xk="cell-badge"
    :data-xk-variant="variant"
  >
    <span :class="srOnly ? 'sr-only' : undefined">{{ text }}</span>
  </UBadge>
</template>
