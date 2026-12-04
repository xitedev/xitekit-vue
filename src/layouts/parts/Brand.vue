<script setup lang="ts">
import ULink from '@nuxt/ui/components/Link.vue'
import type { LayoutBrand } from '../../spec'

defineProps<{
  brand?: LayoutBrand
  /** Show only the logo (collapsed sidebar). */
  compact?: boolean
}>()
</script>

<template>
  <ULink
    v-if="brand"
    :to="brand.href ?? '/'"
    class="flex min-w-0 items-center gap-2 font-semibold text-highlighted"
    data-xk="brand"
  >
    <img
      v-if="brand.logo"
      :src="brand.logo"
      alt=""
      class="size-6 shrink-0"
    >
    <span
      v-if="!compact || !brand.logo"
      class="truncate"
    >{{ brand.title }}</span>
  </ULink>
</template>
