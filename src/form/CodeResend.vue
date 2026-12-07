<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { router } from '@inertiajs/vue3'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekitI18n } from '../context'

/**
 * "Send a new code" on a D109 code page. The spec has no resend endpoint: a
 * new code means submitting the number again, so this goes back to the
 * number form (the page's `back` link, else the previous history entry).
 * It waits `seconds` first, the per-number pause of a backend, so an early
 * press does not spend a send that the server would refuse silently. Without
 * a way back (a code page opened in a new tab) nothing is shown.
 */
const props = withDefaults(defineProps<{
  backHref?: string
  seconds?: number
}>(), {
  backHref: undefined,
  seconds: 60,
})

const { t } = useXitekitI18n()
const left = ref(props.seconds)
const canGoBack = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  canGoBack.value = props.backHref !== undefined || window.history.length > 1
  if (left.value > 0) {
    timer = setInterval(() => {
      left.value = Math.max(0, left.value - 1)
      if (left.value === 0) {
        clearInterval(timer)
      }
    }, 1000)
  }
})
onBeforeUnmount(() => clearInterval(timer))

const label = computed(() => (left.value > 0 ? t('ui.otp.resend_in', { seconds: left.value }) : t('ui.otp.resend')))

function resend(): void {
  if (left.value > 0) {
    return
  }
  if (props.backHref !== undefined) {
    router.visit(props.backHref)
  } else {
    window.history.back()
  }
}
</script>

<template>
  <div
    v-if="canGoBack"
    class="text-sm"
    data-xk="code-resend"
  >
    <UButton
      type="button"
      variant="link"
      :color="left > 0 ? 'neutral' : 'primary'"
      class="px-0 tabular-nums max-sm:min-h-11"
      icon="i-lucide-rotate-ccw"
      :label="label"
      :aria-disabled="left > 0 || undefined"
      :data-xk-wait="left > 0 ? left : undefined"
      @click="resend"
    />
  </div>
</template>
