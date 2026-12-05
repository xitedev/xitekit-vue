<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import type { CellView } from './cells'

/** One read-only cell: escaped text, a badge or a safe display link. */
defineProps<{
  view: CellView
}>()
</script>

<template>
  <UBadge
    v-if="view.badge && view.text !== ''"
    :color="view.color"
    variant="subtle"
    :data-xk-masked="view.masked ? '' : undefined"
  >
    {{ view.text }}
  </UBadge>
  <ULink
    v-else-if="view.href"
    :to="view.href"
    class="text-primary hover:underline"
  >
    {{ view.text }}
  </ULink>
  <span
    v-else
    :data-xk-masked="view.masked ? '' : undefined"
  >{{ view.text }}</span>
</template>
