<script setup lang="ts">
import UMain from '@nuxt/ui/components/Main.vue'
import { computed } from 'vue'
import { usePageContext } from '../context'
import type { PageChrome } from '../spec'
import Brand from './parts/Brand.vue'
import Controls from './parts/Controls.vue'

defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const brand = computed(() => shared.value?.layout?.brand)
</script>

<template>
  <div
    class="flex min-h-svh flex-col"
    data-xk-layout="auth"
  >
    <div class="flex justify-end p-4">
      <!-- The auth layout has no app navigation: brand, locale switcher and
           theme toggle only; `topbar` is invalid with `kind: "auth"`. -->
      <Controls :topbar="false" />
    </div>
    <UMain class="flex flex-1 items-start justify-center px-4 pb-16 sm:items-center">
      <div class="w-full max-w-sm space-y-6">
        <div
          v-if="brand"
          class="flex justify-center"
        >
          <Brand :brand="brand" />
        </div>
        <slot />
      </div>
    </UMain>
  </div>
</template>
