<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { router } from '@inertiajs/vue3'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { answerMessage, postJson } from '../../http'
import { CONFIRM_ENDPOINT, setPasswordConfirmer, type ConfirmOutcome } from '../../passwordConfirm'
import type { SharedUser } from '../../spec'

/**
 * The password confirmation dialog (D253 item 7): mounted in the app layout
 * while the page carries `xk.passwordConfirmation`. It opens only when a
 * call the user started answered `423` with `X-Xitekit-Confirm: password`;
 * every text comes from the dictionaries, never from the answer. The
 * password lives only in the input: cleared after each attempt and on close.
 */
const props = defineProps<{ user: SharedUser }>()

const { t } = useXitekitI18n()
const { options } = useXitekit()
const open = ref(false)
const password = ref('')
const error = ref('')
const sending = ref(false)
const retryAt = ref<number | undefined>(undefined)
const now = ref(Date.now())
let settle: ((outcome: ConfirmOutcome) => void) | undefined
let trigger: HTMLElement | null = null
let tick: ReturnType<typeof setInterval> | undefined

const waiting = computed(() => retryAt.value !== undefined && retryAt.value > now.value)

function finish(outcome: ConfirmOutcome): void {
  password.value = ''
  error.value = ''
  sending.value = false
  open.value = false
  const done = settle
  settle = undefined
  done?.(outcome)
}

function openDialog(): Promise<ConfirmOutcome> {
  trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  password.value = ''
  error.value = ''
  open.value = true
  return new Promise((resolve) => {
    settle = resolve
  })
}

function restoreFocus(event: Event): void {
  event.preventDefault()
  const element = trigger
  trigger = null
  if (element?.isConnected) {
    void nextTick(() => element.focus())
  }
}

async function submit(): Promise<void> {
  if (sending.value || waiting.value || password.value === '') {
    return
  }
  sending.value = true
  error.value = ''
  const sent = password.value
  password.value = ''
  const answer = await postJson(CONFIRM_ENDPOINT, { password: sent }, { cache: 'no-store' })
  sending.value = false
  if (!settle) {
    return
  }
  if (answer === 'network') {
    error.value = t('ui.state.error')
    return
  }
  if (answer.status === 204) {
    finish({ type: 'confirmed' })
    return
  }
  if (answer.status === 401 || answer.status === 419) {
    const status = answer.status
    finish({ type: 'expired', status })
    options.onSessionExpired(status)
    return
  }
  if (answer.status === 422) {
    error.value = t('auth.confirm.failed')
    return
  }
  if (answer.status === 429) {
    // Stricter than D50 on purpose (D253 item 7): no try before Retry-After.
    retryAt.value = Date.now() + (answer.retryAfter ?? 1) * 1000
    now.value = Date.now()
    error.value = answerMessage(answer) ?? t('ui.state.error')
    return
  }
  error.value = t('ui.state.error')
}

const shown = computed({
  get: () => open.value,
  set: (value: boolean) => {
    if (!value && open.value) {
      finish({ type: 'refused' })
    }
  },
})

// Nuxt UI types `content` as Reka's DialogContent props only; the extra attribute falls through.
const content = {
  'data-xk': 'password-confirm',
  onCloseAutoFocus: restoreFocus,
} as unknown as InstanceType<typeof UModal>['$props']['content']

let unregister: (() => void) | undefined
let offBefore: (() => void) | undefined
onMounted(() => {
  unregister = setPasswordConfirmer({
    open: openDialog,
    close: () => {
      if (open.value) finish({ type: 'refused' })
    },
  })
  // A page visit (or back/forward) ends every waiting call: no write is replayed into a page the user left.
  offBefore = router.on('before', (event) => {
    if (event.detail.visit.prefetch !== true && open.value) {
      finish({ type: 'refused' })
    }
  })
  tick = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
onBeforeUnmount(() => {
  unregister?.()
  offBefore?.()
  if (tick !== undefined) clearInterval(tick)
  finish({ type: 'refused' })
})
</script>

<template>
  <UModal
    v-model:open="shown"
    :title="t('auth.confirm.title')"
    :description="t('auth.confirm.body')"
    :content="content"
  >
    <template #body>
      <form
        class="flex flex-col gap-4"
        data-xk="password-confirm-form"
        @submit.prevent="submit"
      >
        <UFormField :label="t('auth.field.password')">
          <template #description>
            <span data-xk="password-confirm-user">{{ props.user.name }}<template v-if="props.user.email"> · {{ props.user.email }}</template></span>
          </template>
          <input
            type="text"
            class="sr-only"
            tabindex="-1"
            aria-hidden="true"
            autocomplete="username"
            readonly
            :value="props.user.email ?? props.user.name"
          >
          <UInput
            v-model="password"
            type="password"
            autocomplete="current-password"
            class="w-full"
            autofocus
            :aria-invalid="error !== '' ? 'true' : undefined"
            data-xk="password-confirm-input"
          />
        </UFormField>
        <p
          v-if="error"
          class="text-sm text-error"
          role="alert"
          data-xk="password-confirm-error"
        >
          {{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            data-xk="password-confirm-cancel"
            @click="shown = false"
          >
            {{ t('ui.action.cancel') }}
          </UButton>
          <UButton
            type="submit"
            icon="i-lucide-shield-check"
            :loading="sending"
            :disabled="waiting || password === ''"
            data-xk="password-confirm-submit"
          >
            {{ t('auth.confirm.submit') }}
          </UButton>
        </div>
      </form>
    </template>
  </UModal>
</template>
