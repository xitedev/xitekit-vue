<script setup lang="ts">
import { useToast } from '@nuxt/ui/composables/useToast'
import { watch } from 'vue'
import type { Toast } from '../../spec'
import { claimToast, toNuxtToast } from '../toasts'

const props = defineProps<{
  notify?: readonly Toast[]
}>()

const toast = useToast()

// A toast id is shown once per tab (claimToast), even when the page is
// remounted or restored from history with the same `xk.notify`.
watch(
  () => props.notify,
  (list) => {
    for (const item of list ?? []) {
      if (claimToast(item.id)) {
        toast.add(toNuxtToast(item))
      }
    }
  },
  { immediate: true },
)
</script>

<template>
  <slot />
</template>
