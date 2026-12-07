<script setup lang="ts">
import { computed } from 'vue'
import { usePageContext, useXitekit } from '../context'
import { safeHref } from '../security/href'
import type { PageChrome } from '../spec'
import Brand from './parts/Brand.vue'
import Controls from './parts/Controls.vue'

/**
 * HTTP error pages: the brand where the auth pages show it (the shared
 * `layout.brand`, with `auth.logo` when the app set one), the locale and
 * theme controls, the page centred, and a quiet footer. No app navigation:
 * an error page may be served to someone who is not signed in.
 */
defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const { options } = useXitekit()
const brand = computed(() => {
  const own = shared.value?.layout?.brand
  const logo = safeHref(options.auth?.logo)
  return logo ? { title: '', ...own, logo } : own
})
const year = new Date().getFullYear()
</script>

<template>
  <div
    class="relative isolate flex min-h-svh flex-col bg-default"
    data-xk-layout="error"
  >
    <!-- A soft wash of the primary colour behind the page; decoration only. -->
    <div
      class="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div class="absolute inset-x-0 -top-40 mx-auto h-80 max-w-3xl rounded-full bg-primary/15 blur-3xl" />
    </div>
    <header class="relative flex items-center justify-between gap-4 p-4 sm:px-6">
      <div class="min-w-0">
        <Brand
          v-if="brand"
          :brand="brand"
          large
        />
      </div>
      <Controls class="shrink-0" />
    </header>
    <div class="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
      <slot />
    </div>
    <footer
      v-if="brand?.title"
      class="relative p-4 text-center text-xs text-muted sm:px-6"
    >
      © {{ year }} {{ brand.title }}
    </footer>
  </div>
</template>
