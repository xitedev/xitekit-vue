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
  /** Show `brand.version` (D89): only the `app` layout passes it. */
  showVersion?: boolean
}>()

const href = computed(() => brandHref(props.brand?.href))
const logo = computed(() => safeHref(props.brand?.logo))
/** D89: 1–32 characters of `[0-9A-Za-z.+_-]`, starting with a letter or digit; anything else is not shown. */
const version = computed(() => {
  const value = props.showVersion ? props.brand?.version : undefined
  return typeof value === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,31}$/.test(value) ? value : undefined
})
/** The short form shown (`0.7.0` of `0.7.0+4c1f18b`); the full string is the tooltip. */
const shortVersion = computed(() => version.value?.split('+')[0] || version.value)
</script>

<template>
  <component
    :is="href && brand.title ? ULink : 'div'"
    v-if="brand && (brand.title || logo)"
    :to="href"
    :class="['flex min-w-0 items-center font-semibold text-highlighted', large ? 'gap-2.5 text-lg' : 'gap-2']"
    :title="compact && version ? [brand.title, version].filter(Boolean).join(' ') : undefined"
    data-xk="brand"
  >
    <img
      v-if="logo"
      :src="logo"
      alt=""
      :class="['shrink-0', large ? 'size-8' : 'size-6']"
    >
    <!-- D89: the version sits top-right of the name, small and muted; it wraps below the name rather than cut it. -->
    <span
      v-if="version && !compact && brand.title"
      class="flex min-w-0 flex-wrap items-start gap-x-1"
    >
      <span class="min-w-0 break-words">{{ brand.title }}</span>
      <span
        class="text-[0.625rem] leading-3 font-normal text-dimmed tabular-nums"
        :title="version"
        data-xk="brand-version"
      >{{ shortVersion }}</span>
    </span>
    <template v-else>
      <span
        v-if="brand.title && (!compact || !logo)"
        class="truncate"
      >{{ brand.title }}</span>
      <span
        v-if="version && !compact"
        class="text-[0.625rem] leading-3 font-normal text-dimmed tabular-nums"
        :title="version"
        data-xk="brand-version"
      >{{ shortVersion }}</span>
    </template>
  </component>
</template>
