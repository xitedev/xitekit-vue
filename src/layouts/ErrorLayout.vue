<script setup lang="ts">
import type { PageChrome } from '../spec'
import Controls from './parts/Controls.vue'

defineProps<{
  chrome?: PageChrome
  title?: string
}>()
</script>

<template>
  <div
    class="flex min-h-svh flex-col"
    data-xk-layout="error"
  >
    <div class="flex justify-end p-4">
      <Controls />
    </div>
    <!-- Not UMain: UError renders the <main> landmark itself. -->
    <div class="flex flex-1 items-center justify-center px-4">
      <slot />
    </div>
  </div>
</template>
