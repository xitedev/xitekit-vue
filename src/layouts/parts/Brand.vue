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
  /** A larger logo and title (auth pages). */
  large?: boolean
  /** Extra classes on the logo, e.g. to hide it at some widths. */
  logoClass?: string
}>()

const href = computed(() => brandHref(props.brand?.href))
const logo = computed(() => safeHref(props.brand?.logo))
</script>

<template>
  <component
    :is="href && brand.title ? ULink : 'div'"
    v-if="brand && (brand.title || logo)"
    :to="href"
    :class="['flex min-w-0 items-center font-semibold text-highlighted', large ? 'gap-2.5 text-lg' : 'gap-2']"
    data-xk="brand"
  >
    <img
      v-if="logo"
      :src="logo"
      alt=""
      :class="['shrink-0', large ? 'size-8' : 'size-6', logoClass]"
    >
    <span
      v-if="brand.title && (!compact || !logo)"
      class="truncate"
    >{{ brand.title }}</span>
  </component>
</template>
