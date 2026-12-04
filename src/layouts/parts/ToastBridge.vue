<script setup lang="ts">
import { useToast } from '@nuxt/ui/composables/useToast'
import { watch } from 'vue'
import type { Toast } from '../../spec'
import { toNuxtToast } from '../toasts'

const props = defineProps<{
  notify?: readonly Toast[]
}>()

const toast = useToast()
// A toast id is shown once per page lifetime, even when props are reloaded.
const shown = new Set<string>()

watch(
  () => props.notify,
  (list) => {
    for (const item of list ?? []) {
      if (shown.has(item.id)) {
        continue
      }
      shown.add(item.id)
      toast.add(toNuxtToast(item))
    }
  },
  { immediate: true },
)
</script>

<template>
  <slot />
</template>
