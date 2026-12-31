<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { router } from '@inertiajs/vue3'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { signOut } from '../session'
import { endPasswordConfirmation, sessionWarningShown } from '../../passwordConfirm'
import { createIdleWatch, formatCountdown, shouldAnnounce, validIdleSettings, type IdleSettings, type IdleView, type IdleWatch } from '../idleSession'

/**
 * The idle-session warning (D244 item 4): mounted in the app layout while
 * `xk.session` is sent. Opens `warnSeconds` before the session would end,
 * only after the server confirmed the time left; "stay" is the only way it
 * extends the session.
 */
const props = defineProps<{
  settings: IdleSettings
  /** The signed-in actor; a change starts a new watch. */
  actor: string
}>()

const { t } = useXitekitI18n()
const { options } = useXitekit()
const view = ref<IdleView>({ phase: 'quiet', secondsLeft: 0, staying: false, failed: false })
const announcement = ref('')
let watcher: IdleWatch | undefined

function start(): void {
  watcher?.stop()
  watcher = undefined
  view.value = { phase: 'quiet', secondsLeft: 0, staying: false, failed: false }
  sessionWarningShown.value = false
  if (!validIdleSettings(props.settings)) {
    return
  }
  watcher = createIdleWatch({
    settings: props.settings,
    endpoint: options.endpoints.session,
    onExpired: (status) => {
      endPasswordConfirmation({ type: 'expired', status })
      options.onSessionExpired(status)
    },
    onChange: (next) => {
      const previous = view.value
      view.value = next
      sessionWarningShown.value = next.phase === 'warning'
      if (shouldAnnounce(previous, next)) {
        announcement.value = t('ui.session.expiring_body', { time: formatCountdown(next.secondsLeft) })
      }
    },
  })
}

const open = computed({
  get: () => view.value.phase === 'warning',
  // Escape means "stay" (D244 item 4): the dialog never just disappears. A click outside does nothing.
  set: (value: boolean) => {
    if (!value && view.value.phase === 'warning') {
      void watcher?.stay()
    }
  },
})
const body = computed(() => t('ui.session.expiring_body', { time: formatCountdown(view.value.secondsLeft) }))

function onVisibility(): void {
  if (document.visibilityState === 'visible') {
    watcher?.visible()
  }
}

let offSuccess: (() => void) | undefined
onMounted(() => {
  start()
  document.addEventListener('visibilitychange', onVisibility)
  // A page visit or partial reload of this tab extended the session; prefetches did not.
  offSuccess = router.on('finish', (event) => {
    const visit = event.detail.visit
    if (visit.completed && visit.prefetch !== true) {
      // A page that survived the expiry hand-over (a stale token, a custom handler) watches again.
      if (!watcher || watcher.ended()) {
        start()
      } else {
        watcher.touch()
      }
    }
  })
})
watch(() => [props.settings.idleSeconds, props.settings.warnSeconds, props.actor], start)
onBeforeUnmount(() => {
  sessionWarningShown.value = false
  watcher?.stop()
  offSuccess?.()
  document.removeEventListener('visibilitychange', onVisibility)
})

const stayButton = ref<{ $el?: HTMLElement } | null>(null)

// Focus goes to "stay", never to "sign out": a user typing when the dialog opens must not sign out by a key press.
// Nuxt UI types `content` as Reka's DialogContent props only; the extra
// attributes fall through to the dialog element at runtime.
const content = {
  role: 'alertdialog',
  'data-xk': 'session-warning',
  onOpenAutoFocus: (event: Event) => focusStay(event),
  onPointerDownOutside: (event: Event) => event.preventDefault(),
  onInteractOutside: (event: Event) => event.preventDefault(),
} as unknown as InstanceType<typeof UModal>['$props']['content']

function focusStay(event: Event): void {
  event.preventDefault()
  const element = stayButton.value?.$el
  element?.focus()
}

function leave(): void {
  signOut(options.endpoints.logout)
}
</script>

<template>
  <div
    class="sr-only"
    role="status"
    aria-live="polite"
    data-xk="session-live"
  >
    {{ announcement }}
  </div>
  <UModal
    v-model:open="open"
    :title="t('ui.session.expiring_title')"
    :dismissible="true"
    :close="false"
    :content="content"
  >
    <template #description>
      <span data-xk="session-countdown">{{ body }}</span>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <p
          v-if="view.failed"
          class="me-auto text-sm text-error"
          role="alert"
        >
          {{ t('ui.state.error') }}
        </p>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-log-out"
          data-xk="session-sign-out"
          @click="leave"
        >
          {{ t('ui.session.sign_out') }}
        </UButton>
        <UButton
          ref="stayButton"
          icon="i-lucide-shield-check"
          :loading="view.staying"
          :disabled="view.retryAt !== undefined && view.retryAt > Date.now()"
          data-xk="session-stay"
          @click="watcher?.stay()"
        >
          {{ t('ui.session.stay') }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
