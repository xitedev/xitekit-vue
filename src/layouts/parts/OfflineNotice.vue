<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekitI18n } from '../../context'

/**
 * "You are offline" while the browser reports no network. Read locally from
 * `navigator.onLine` and the `online`/`offline` events; nothing is sent. The
 * live region is always rendered (fixed, outside the page flow) so the change
 * is announced.
 */
const { t } = useXitekitI18n()
const offline = ref(false)

function update(): void {
  offline.value = navigator.onLine === false
}

onMounted(() => {
  update()
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', update)
  window.removeEventListener('offline', update)
})
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center px-4"
    role="status"
    data-xk="offline"
  >
    <p
      v-if="offline"
      class="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-inverted px-3 py-1.5 text-sm font-medium text-inverted shadow-lg"
    >
      <UIcon
        name="i-lucide-wifi-off"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      {{ t('ui.state.offline') }}
    </p>
  </div>
</template>
