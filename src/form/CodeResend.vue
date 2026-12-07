<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { router } from '@inertiajs/vue3'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekitI18n } from '../context'
import { lastNumberForm, resendDeadline } from './codeTrail'

/**
 * "Send a new code" on a D109 code page. The spec has no resend endpoint: a
 * new code means submitting the number again, so this visits the number form
 * (the page's `back` link, else the number form this app showed last). It
 * waits `seconds` first as a courtesy: a backend may refuse an early re-send
 * silently, and a sent code can take a moment to arrive. The wait is measured
 * in wall time (a tab in the background, while the user reads the message,
 * keeps counting) and survives a redisplay of the same page. Without a known
 * number form nothing is shown, so it never leaves the app.
 */
const props = withDefaults(defineProps<{
  backHref?: string
  seconds?: number
}>(), {
  backHref: undefined,
  seconds: 60,
})

const { t } = useXitekitI18n()
const target = ref<string>()
const left = ref(props.seconds)
let deadline = 0
let timer: ReturnType<typeof setInterval> | undefined

function tick(): void {
  left.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  if (left.value === 0) {
    clearInterval(timer)
    timer = undefined
  }
}

onMounted(() => {
  target.value = props.backHref ?? lastNumberForm()
  deadline = resendDeadline(window.location.pathname, props.seconds)
  tick()
  if (left.value > 0) {
    timer = setInterval(tick, 1000)
  }
  document.addEventListener('visibilitychange', tick)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', tick)
})

const ready = computed(() => left.value === 0)

function resend(): void {
  if (ready.value && target.value !== undefined) {
    router.visit(target.value)
  }
}
</script>

<template>
  <div
    v-if="target !== undefined"
    class="text-sm"
    data-xk="code-resend"
  >
    <UButton
      v-if="ready"
      type="button"
      variant="link"
      color="primary"
      class="px-0 max-sm:min-h-11"
      icon="i-lucide-rotate-ccw"
      :label="t('ui.otp.resend')"
      @click="resend"
    />
    <p
      v-else
      class="flex min-h-8 items-center gap-1.5 text-muted tabular-nums max-sm:min-h-11"
      :data-xk-wait="left"
    >
      <UIcon
        name="i-lucide-rotate-ccw"
        class="size-5 shrink-0"
      />
      {{ t('ui.otp.resend_in', { seconds: left }) }}
    </p>
    <p
      class="sr-only"
      role="status"
    >
      {{ ready ? t('ui.otp.resend') : '' }}
    </p>
  </div>
</template>
