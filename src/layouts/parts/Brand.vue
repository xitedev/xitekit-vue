<script setup lang="ts">
import ULink from '@nuxt/ui/components/Link.vue'
import { computed } from 'vue'
import type { LayoutBrand } from '../../spec'
import { safeHref } from '../../security/href'
import { brandHref } from '../chrome'

const props = defineProps<{
  brand?: LayoutBrand
  /** Show only the logo (collapsed sidebar). */
  compact?: boolean
}>()

const href = computed(() => brandHref(props.brand?.href))
const logo = computed(() => safeHref(props.brand?.logo))
</script>

<template>
  <component
    :is="href ? ULink : 'div'"
    v-if="brand"
    :to="href"
    class="flex min-w-0 items-center gap-2 font-semibold text-highlighted"
    data-xk="brand"
  >
    <img
      v-if="logo"
      :src="logo"
      alt=""
      class="size-6 shrink-0"
    >
    <span
      v-if="!compact || !logo"
      class="truncate"
    >{{ brand.title }}</span>
  </component>
</template>
