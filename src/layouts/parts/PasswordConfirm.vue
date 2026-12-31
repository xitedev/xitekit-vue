<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { answerMessage, postJson } from '../../http'
import { CONFIRM_ENDPOINT, sessionWarningShown, setPasswordConfirmer, type ConfirmOutcome } from '../../passwordConfirm'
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
const throttleMessage = ref('')
const sending = ref(false)
const retryAt = ref<number | undefined>(undefined)
const now = ref(Date.now())
let settle: ((outcome: ConfirmOutcome) => void) | undefined
let trigger: HTMLElement | null = null
let tick: ReturnType<typeof setInterval> | undefined
let request: AbortController | undefined
let roundId = 0

const waiting = computed(() => retryAt.value !== undefined && retryAt.value > now.value)
const shownError = computed(() => error.value || (waiting.value ? throttleMessage.value : ''))

function finish(outcome: ConfirmOutcome): void {
  request?.abort()
  request = undefined
  password.value = ''
  error.value = ''
  sending.value = false
  open.value = false
  const done = settle
  settle = undefined
  done?.(outcome)
}

function openDialog(from: HTMLElement | null): Promise<ConfirmOutcome> {
  roundId += 1
  trigger = from
  password.value = ''
  error.value = ''
  open.value = true
  return new Promise((resolve) => {
    settle = resolve
  })
}

function usable(element: HTMLElement | null): element is HTMLElement {
  return element !== null && element.isConnected && element !== document.body && !element.matches(':disabled')
}

function restoreFocus(event: Event): void {
  const element = trigger
  trigger = null
  if (!usable(element)) {
    // Let the dialog library restore focus itself.
    return
  }
  event.preventDefault()
  void nextTick(() => element.focus())
}

async function submit(): Promise<void> {
  if (sending.value || waiting.value || password.value === '') {
    return
  }
  const id = roundId
  const controller = new AbortController()
  request = controller
  sending.value = true
  error.value = ''
  const sent = password.value
  password.value = ''
  let answer: Awaited<ReturnType<typeof postJson>>
  try {
    answer = await postJson(CONFIRM_ENDPOINT, { password: sent }, { cache: 'no-store', signal: controller.signal })
  } catch {
    return
  }
  if (id !== roundId || !settle || controller.signal.aborted) {
    return
  }
  request = undefined
  sending.value = false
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
    throttleMessage.value = answerMessage(answer) ?? t('ui.state.error')
    return
  }
  error.value = t('ui.state.error')
}

// Under the D244 idle warning the dialog steps aside (the warning goes over it) and comes back after "stay".
const shown = computed({
  get: () => open.value && !sessionWarningShown.value,
  set: (value: boolean) => {
    if (!value && open.value && !sessionWarningShown.value) {
      finish({ type: 'refused' })
    }
  },
})

// Nuxt UI types `content` as Reka's DialogContent props only; the extra attributes fall through.
const content = {
  role: 'dialog',
  'aria-modal': 'true',
  'data-xk': 'password-confirm',
  onCloseAutoFocus: restoreFocus,
} as unknown as InstanceType<typeof UModal>['$props']['content']

let unregister: (() => void) | undefined
onMounted(() => {
  unregister = setPasswordConfirmer({
    open: openDialog,
    end: (outcome) => {
      if (open.value) finish(outcome)
    },
  })
  tick = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
onBeforeUnmount(() => {
  unregister?.()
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
    :close="{ 'aria-label': t('ui.action.close') }"
  >
    <template #body>
      <form
        class="flex flex-col gap-4"
        data-xk="password-confirm-form"
        @submit.prevent="submit"
      >
        <UFormField
          :label="t('auth.field.password')"
          :error="shownError || undefined"
        >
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
            :aria-invalid="shownError !== '' ? 'true' : undefined"
            data-xk="password-confirm-input"
          />
        </UFormField>
        <p
          class="sr-only"
          role="alert"
          data-xk="password-confirm-error"
        >
          {{ shownError }}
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
