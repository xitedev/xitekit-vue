<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { postJson } from '../http'
import type { Form } from '../spec'
import { useCallFeedback } from '../table/callFeedback'
import { browserResendTarget, isCodeSent } from './browser'
import { passVisit } from './leaveGuard'

/**
 * "Send a new code" on the page that confirms a new browser (`auth.browser`,
 * D256). It waits 60 seconds after the page opened and after each answer, in
 * wall time, because the user reads the mail in another tab. The server says
 * `sent` whether or not a mail went out, so the message promises nothing.
 * The button stays focusable while it waits or works (`aria-disabled`).
 */
const props = defineProps<{
  schema: Form
  /** The code is being checked. */
  processing: boolean
  /** Empties the code and its error. */
  clear: () => void
}>()

const WAIT_SECONDS = 60
const WAIT_MAX_SECONDS = 3600

const { t } = useXitekitI18n()
const feedback = useCallFeedback()
const url = computed(() => browserResendTarget(props.schema.endpoint))
const left = ref(WAIT_SECONDS)
const busy = ref(false)
const sent = ref(false)
let deadline = 0
let timer: ReturnType<typeof setInterval> | undefined
/** False once the page is left: a late answer must not touch the page the user went to. */
let alive = true

function tick(): void {
  left.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  if (left.value === 0) {
    clearInterval(timer)
    timer = undefined
  }
}

function wait(seconds = WAIT_SECONDS): void {
  deadline = Date.now() + Math.min(WAIT_MAX_SECONDS, Math.max(WAIT_SECONDS, seconds)) * 1000
  tick()
  timer ??= setInterval(tick, 1000)
}

onMounted(() => {
  wait()
  document.addEventListener('visibilitychange', tick)
})
onBeforeUnmount(() => {
  alive = false
  clearInterval(timer)
  document.removeEventListener('visibilitychange', tick)
})

const held = computed(() => busy.value || props.processing || left.value > 0)
// A code submitted while the call ran: its answer, not this one, speaks about the field.
let submitted = false
watch(
  () => props.processing,
  (processing) => {
    submitted ||= processing
  },
)

async function resend(): Promise<void> {
  if (url.value === undefined || held.value) {
    return
  }
  busy.value = true
  submitted = false
  // Emptied first, so the same message is announced again.
  sent.value = false
  let leaving = false
  try {
    const answer = await postJson(url.value, undefined)
    if (!alive) {
      return
    }
    if (answer === 'network') {
      feedback.failGeneric()
      return
    }
    if (answer.status === 409) {
      if (props.processing) {
        // The code won, or its own answer says that the attempt is over.
        return
      }
      // The attempt is over: the server leads to the sign-in page.
      leaving = true
      props.clear()
      passVisit(() => router.visit(window.location.href, { preserveState: false, replace: true, onFinish: () => (busy.value = false) }))
      return
    }
    wait(answer.retryAfter)
    if (answer.status === 200 && isCodeSent(answer.body)) {
      if (!submitted) {
        props.clear()
      }
      sent.value = true
    } else if (answer.status < 200 || answer.status > 299) {
      feedback.failAnswer(answer)
    } else {
      feedback.failGeneric()
    }
  } finally {
    if (!leaving) {
      busy.value = false
    }
  }
}
</script>

<template>
  <div
    v-if="url !== undefined"
    class="space-y-1 text-sm"
    data-xk="browser-resend"
  >
    <UButton
      type="button"
      variant="link"
      color="primary"
      class="px-0 tabular-nums max-sm:min-h-11"
      :icon="busy ? 'i-lucide-loader-circle' : 'i-lucide-rotate-ccw'"
      :ui="{ leadingIcon: busy ? 'animate-spin motion-reduce:animate-none' : undefined }"
      :label="left > 0 ? t('ui.otp.resend_in', { seconds: left }) : t('auth.browser.resend')"
      :aria-busy="busy || undefined"
      :aria-disabled="held || undefined"
      @click="resend"
    />
    <p
      role="status"
      class="text-muted"
    >
      {{ sent ? t('auth.browser.resent') : '' }}
    </p>
  </div>
</template>
