<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed, nextTick, ref, shallowRef, useId } from 'vue'
import { useXitekitI18n } from '../context'
import { postJson, throttleMessage } from '../http'
import { computedTarget } from '../security/href'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import CommandConfirm from '../table/CommandConfirm.vue'
import { useCallFeedback } from '../table/callFeedback'
import { passVisit } from './leaveGuard'
import type { FormAlert } from './useSchemaForm'
import { saveRequest } from './model'
import OtpInput from './OtpInput.vue'
import RecoveryCodesDialog from './RecoveryCodesDialog.vue'
import { TWO_FACTOR_PATHS, groupSecret, otpDigits, qrPath, readTwoFactorAnswer, twoFactorView, type TwoFactorAction } from './twoFactor'

/**
 * D76 settings of a `profile.twofactor` form, under its fields: the status,
 * the recovery codes left, one button per listed action and the enrollment
 * step. Every action is a plain-JSON POST (never an Inertia visit: the
 * answers carry secrets) to `{endpoint}/enable|confirm|recovery-codes|disable`.
 * The setup (secret, URI, QR code) and the recovery codes live only in this
 * component's memory and are dropped when the step or the dialog closes;
 * after the codes dialog closes, and after `disable`, the page reloads.
 * The default slot holds the form's fields, between the status and the actions.
 */
const props = defineProps<{
  schema: Form
  values: Record<string, unknown>
  /** The form controller's hooks: errors under the fields, password clearing and the 429 wait. */
  setErrors: (errors: NormalizedErrors) => void
  setAlert: (alert: FormAlert | undefined) => void
  clearSensitive: () => void
  throttle: (seconds: number | undefined) => void
  wait: number
}>()

const { t } = useXitekitI18n()
const feedback = useCallFeedback()
const view = computed(() => twoFactorView(props.schema))
const busy = ref<TwoFactorAction | 'confirm'>()
const setup = shallowRef<{ secret: string; otpauthUri: string; digits: number; qr: { size: number; path: string } }>()
const code = ref('')
const codeError = ref<string>()
const codes = shallowRef<string[]>()
const confirmDisable = ref(false)
const copied = ref(false)
const copyFailed = ref(false)
const codeId = useId()

const BUTTONS: Record<TwoFactorAction, { color: 'primary' | 'neutral' | 'error'; variant: 'solid' | 'outline' | 'soft'; icon: string }> = {
  enable: { color: 'primary', variant: 'solid', icon: 'i-lucide-shield-check' },
  regenerate: { color: 'neutral', variant: 'outline', icon: 'i-lucide-refresh-cw' },
  disable: { color: 'error', variant: 'soft', icon: 'i-lucide-shield-off' },
}

// Values go only to the form's own endpoint under /_xk/profile/ (D76).
function target(path: string): string | undefined {
  const endpoint = props.schema.endpoint
  return typeof endpoint === 'string' && endpoint.startsWith('/_xk/profile/') ? computedTarget(endpoint, path) : undefined
}

// A full visit to the same page; the form's own navigation, so the leave guard lets it pass.
function reload(): void {
  passVisit(() => router.visit(window.location.href, { preserveScroll: true, preserveState: false, replace: true }))
}

function run(action: TwoFactorAction): void {
  if (props.wait > 0 || busy.value !== undefined) {
    return
  }
  if (action === 'disable') {
    confirmDisable.value = true
    return
  }
  void call(action)
}

// While the setup step shows, the form's alert is hidden with the fields: show the message under the code input.
function fail(alert: FormAlert): void {
  if (setup.value === undefined) {
    props.setAlert(alert)
  } else {
    codeError.value = alert.description === undefined ? alert.title : `${alert.title} ${alert.description}`
  }
}

async function call(action: TwoFactorAction | 'confirm'): Promise<void> {
  if (busy.value !== undefined || props.wait > 0) {
    return
  }
  const url = target(TWO_FACTOR_PATHS[action])
  if (url === undefined) {
    props.clearSensitive()
    fail({ color: 'error', title: t('ui.state.error') })
    return
  }
  const body = action === 'confirm' ? { values: { code: code.value } } : saveRequest(props.schema, props.values, {})
  busy.value = action
  props.setAlert(undefined)
  codeError.value = undefined
  try {
    const answer = await postJson(url, body, { prompt: true })
    props.clearSensitive()
    if (answer === 'network') {
      fail({ color: 'error', title: t('ui.state.error'), description: t('ui.action.retry') })
      return
    }
    if (answer.status === 422) {
      const errors = answer.json ? normalizeErrors((answer.body as { errors?: unknown } | null)?.errors ?? answer.body) : {}
      if (action === 'confirm') {
        codeError.value = errors.code?.[0] ?? t('ui.state.error')
        return
      }
      props.setErrors(errors)
      if (Object.keys(errors).length === 0) {
        props.setAlert({ color: 'error', title: t('ui.state.error') })
      }
      return
    }
    if (answer.status === 429) {
      props.throttle(answer.retryAfter)
      fail({ color: 'error', title: throttleMessage(answer) ?? t('ui.state.error') })
      return
    }
    if (answer.status === 409 && action === 'confirm') {
      // The pending setup is gone (expired, replaced or exhausted): start over.
      closeSetup()
      props.setAlert({ color: 'warning', title: t('ui.state.conflict') })
      return
    }
    if (answer.status !== 200) {
      feedback.failAnswer(answer)
      return
    }
    const read = readTwoFactorAnswer(answer.body)
    if (read?.type === 'setup' && action === 'enable') {
      setup.value = { secret: read.secret, otpauthUri: read.otpauthUri, digits: otpDigits(read.otpauthUri), qr: qrPath(read.otpauthUri) }
      code.value = ''
      void nextTick(() => root.value?.querySelector<HTMLInputElement>('[data-xk="twofactor-setup"] input')?.focus())
      return
    }
    if (read?.type === 'codes' && (action === 'confirm' || action === 'regenerate')) {
      closeSetup()
      codes.value = read.codes
      return
    }
    if (read?.type === 'disabled' && action === 'disable') {
      reload()
      return
    }
    if (action === 'confirm' || action === 'regenerate') {
      // The server may have turned two-factor on or replaced the codes already:
      // show the error where it survives the reload, and show the new state.
      closeSetup()
      feedback.failGeneric()
      reload()
      return
    }
    // A setup that fails the D76 checks, or not what the action answers: no QR code.
    closeSetup()
    props.setAlert({ color: 'error', title: t('ui.state.error') })
  } finally {
    busy.value = undefined
  }
}

const root = ref<HTMLElement>()

function closeSetup(): void {
  const shown = setup.value !== undefined
  setup.value = undefined
  code.value = ''
  codeError.value = undefined
  copied.value = false
  copyFailed.value = false
  if (shown) {
    // The focused control is gone with the step: move to the first action.
    void nextTick(() => root.value?.querySelector<HTMLElement>('[data-xk-action]')?.focus())
  }
}

async function copyKey(): Promise<void> {
  if (setup.value === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(setup.value.secret)
    copied.value = true
    copyFailed.value = false
  } catch {
    copied.value = false
    copyFailed.value = true
  }
}

function closeCodes(): void {
  codes.value = undefined
  reload()
}

function disableConfirmed(): void {
  confirmDisable.value = false
  void call('disable')
}
</script>

<template>
  <div
    v-if="view"
    ref="root"
    class="space-y-4"
    data-xk="twofactor"
    :data-xk-status="view.status"
  >
    <div class="flex items-center gap-3">
      <span
        :class="[
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          view.status === 'enabled' ? 'bg-success/10 text-success' : 'bg-elevated text-muted',
        ]"
        aria-hidden="true"
      >
        <UIcon
          :name="view.status === 'enabled' ? 'i-lucide-shield-check' : 'i-lucide-shield-off'"
          class="size-5"
        />
      </span>
      <div class="min-w-0 space-y-0.5">
        <p
          class="font-medium text-highlighted"
          data-xk="twofactor-status"
        >
          {{ t(view.status === 'enabled' ? 'auth.profile.twofactor.enabled' : 'auth.profile.twofactor.disabled') }}
        </p>
        <p
          v-if="view.recoveryCodesLeft !== undefined"
          class="text-sm text-muted"
          data-xk="twofactor-left"
        >
          {{ t('auth.profile.twofactor.recovery_left', { count: view.recoveryCodesLeft }) }}
        </p>
      </div>
    </div>
    <UAlert
      v-if="view.low"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('auth.profile.twofactor.recovery_low')"
      data-xk="twofactor-low"
    />

    <!-- The form's re-authentication fields; not needed while the code is confirmed. -->
    <div v-show="!setup">
      <slot />
    </div>

    <section
      v-if="setup"
      class="space-y-4 rounded-lg border border-default p-4"
      data-xk="twofactor-setup"
      :aria-label="t('auth.profile.twofactor.enable')"
    >
      <p class="text-sm text-muted">
        {{ t('auth.profile.twofactor.scan') }}
      </p>
      <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
        <!-- Black on white in both color modes: authenticator cameras read dark modules on a light ground. -->
        <svg
          :viewBox="`0 0 ${setup.qr.size} ${setup.qr.size}`"
          class="size-44 shrink-0 self-center rounded-md bg-white sm:self-start"
          shape-rendering="crispEdges"
          aria-hidden="true"
          data-xk="twofactor-qr"
        >
          <path
            :d="setup.qr.path"
            fill="#000"
          />
        </svg>
        <div class="min-w-0 flex-1 space-y-4">
          <div class="space-y-1.5">
            <p class="text-sm font-medium text-highlighted">
              {{ t('auth.profile.twofactor.manual_key') }}
            </p>
            <div class="flex items-start gap-2 rounded-md border border-default bg-elevated/50 p-2.5">
              <code
                class="min-w-0 flex-1 font-mono text-sm break-all select-all ph-no-capture rr-block"
                data-private
                data-hj-suppress
                data-xk="twofactor-key"
              >{{ groupSecret(setup.secret) }}</code>
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                :aria-label="copied ? t('ui.action.copied') : t('ui.action.copy')"
                data-xk="twofactor-key-copy"
                @click="copyKey"
              />
            </div>
            <p
              class="text-sm text-error"
              role="status"
            >
              {{ copyFailed ? t('ui.state.error') : '' }}
            </p>
          </div>
          <form
            class="space-y-3"
            novalidate
            data-xk="twofactor-confirm"
            @submit.prevent="call('confirm')"
          >
            <UFormField
              :label="t('auth.field.code')"
              :name="'code'"
              :error="codeError"
            >
              <OtpInput
                :id="codeId"
                v-model="code"
                :length="setup.digits"
                :invalid="codeError !== undefined"
                @complete="call('confirm')"
              />
            </UFormField>
            <div class="flex flex-wrap gap-2">
              <UButton
                type="submit"
                icon="i-lucide-check"
                :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : t('auth.profile.twofactor.confirm')"
                :loading="busy === 'confirm'"
                :aria-disabled="wait > 0 || undefined"
                :disabled="code.length < setup.digits"
                class="max-sm:min-h-11"
                data-xk="twofactor-confirm-submit"
              />
              <UButton
                color="neutral"
                variant="ghost"
                :label="t('ui.action.cancel')"
                class="max-sm:min-h-11"
                data-xk="twofactor-cancel"
                @click="closeSetup"
              />
            </div>
          </form>
        </div>
      </div>
    </section>

    <div
      v-else-if="view.actions.length > 0"
      class="flex flex-wrap gap-2 border-t border-default pt-4"
    >
      <UButton
        v-for="action in view.actions"
        :key="action"
        :color="BUTTONS[action].color"
        :variant="BUTTONS[action].variant"
        :icon="BUTTONS[action].icon"
        :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : t(`auth.profile.twofactor.${action}`)"
        :loading="busy === action"
        :aria-disabled="wait > 0 || undefined"
        class="max-sm:min-h-11"
        :data-xk-action="action"
        @click="run(action)"
      />
    </div>

    <CommandConfirm
      :confirm="confirmDisable ? { message: t('auth.profile.twofactor.disable_confirm'), confirmLabel: t('auth.profile.twofactor.disable'), danger: true } : undefined"
      icon="i-lucide-shield-off"
      @confirm="disableConfirmed"
      @cancel="confirmDisable = false"
    />
    <RecoveryCodesDialog
      :codes="codes"
      @close="closeCodes"
    />
  </div>
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="twofactor-invalid"
  />
</template>
