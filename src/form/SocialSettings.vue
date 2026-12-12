<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, ref } from 'vue'
import { useXitekitI18n } from '../context'
import { instantOptions } from '../datetime'
import { postJson, throttleMessage } from '../http'
import { computedTarget } from '../security/href'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import CommandConfirm from '../table/CommandConfirm.vue'
import { useCallFeedback } from '../table/callFeedback'
import { passVisit } from './leaveGuard'
import { saveRequest } from './model'
import ProviderMark from './ProviderMark.vue'
import { readSocialAnswer, socialView, type SocialProviderView } from './social'
import type { FormAlert } from './useSchemaForm'

/**
 * Connected accounts of a `profile.social` form (D215 item 6): one row per provider with
 * its status, the connected account's display text and a Connect or
 * Disconnect button. Both are plain-JSON POSTs with the form's
 * re-authentication values to `{endpoint}/link|unlink`. `link` answers with
 * the provider's start endpoint (a `localHref`), followed with a full
 * document load; `unlink` answers `status: "unlinked"`, then the page
 * reloads. The default slot holds the re-authentication fields.
 */
const props = defineProps<{
  schema: Form
  values: Record<string, unknown>
  setErrors: (errors: NormalizedErrors) => void
  setAlert: (alert: FormAlert | undefined) => void
  clearSensitive: () => void
  throttle: (seconds: number | undefined) => void
  wait: number
}>()

const { t, locale } = useXitekitI18n()
const feedback = useCallFeedback()
const view = computed(() => socialView(props.schema))
const busy = ref<string>()
const confirmUnlink = ref<SocialProviderView>()

// Values go only to the form's own endpoint under /_xk/profile/.
function target(path: string): string | undefined {
  const endpoint = props.schema.endpoint
  return typeof endpoint === 'string' && endpoint.startsWith('/_xk/profile/') ? computedTarget(endpoint, path) : undefined
}

function reload(): void {
  passVisit(() => router.visit(window.location.href, { preserveScroll: true, preserveState: false, replace: true }))
}

function linkedAt(provider: SocialProviderView): string | undefined {
  if (provider.linkedAt === undefined) {
    return undefined
  }
  const date = new Date(provider.linkedAt)
  if (Number.isNaN(date.getTime())) {
    return undefined
  }
  try {
    return new Intl.DateTimeFormat(locale.value, instantOptions(false)).format(date)
  } catch {
    return new Intl.DateTimeFormat('en', instantOptions(false)).format(date)
  }
}

function accountLine(provider: SocialProviderView): string {
  const date = linkedAt(provider)
  const parts = [provider.account, date === undefined ? undefined : t('auth.profile.social.linked_at', { date })]
  return parts.filter((part): part is string => part !== undefined).join(' · ')
}

function run(provider: SocialProviderView): void {
  if (props.wait > 0 || busy.value !== undefined || provider.action === undefined) {
    return
  }
  if (provider.action === 'unlink') {
    confirmUnlink.value = provider
    return
  }
  void call(provider)
}

function unlinkConfirmed(): void {
  const provider = confirmUnlink.value
  confirmUnlink.value = undefined
  if (provider !== undefined) {
    void call(provider)
  }
}

async function call(provider: SocialProviderView): Promise<void> {
  const action = provider.action
  if (action === undefined || busy.value !== undefined || props.wait > 0) {
    return
  }
  const url = target(action)
  if (url === undefined) {
    props.clearSensitive()
    props.setAlert({ color: 'error', title: t('ui.state.error') })
    return
  }
  busy.value = provider.id
  props.setAlert(undefined)
  let leaving = false
  try {
    const answer = await postJson(url, { ...saveRequest(props.schema, props.values, {}), provider: provider.id })
    props.clearSensitive()
    if (answer === 'network') {
      props.setAlert({ color: 'error', title: t('ui.state.error'), description: t('ui.action.retry') })
      return
    }
    if (answer.status === 422) {
      const errors = answer.json ? normalizeErrors((answer.body as { errors?: unknown } | null)?.errors ?? answer.body) : {}
      props.setErrors(errors)
      if (Object.keys(errors).length === 0) {
        props.setAlert({ color: 'error', title: t('ui.state.error') })
      } else if (errors.provider !== undefined) {
        props.setAlert({ color: 'error', title: errors.provider[0] ?? t('ui.state.error') })
      }
      return
    }
    if (answer.status === 429) {
      props.throttle(answer.retryAfter)
      props.setAlert({ color: 'error', title: throttleMessage(answer) ?? t('ui.state.error') })
      return
    }
    if (answer.status === 403 || answer.status === 409) {
      // The server recomputes the offered actions on every call: this page is stale.
      feedback.failAnswer(answer)
      leaving = true
      reload()
      return
    }
    if (answer.status !== 200) {
      feedback.failAnswer(answer)
      return
    }
    const read = readSocialAnswer(answer.body)
    leaving = true
    if (read?.type === 'redirect' && action === 'link') {
      // Leaves the app for the provider: a full document load, not an Inertia visit.
      window.location.assign(read.href)
      return
    }
    if (read?.type === 'unlinked' && action === 'unlink') {
      reload()
      return
    }
    // Not what the action answers (an absolute redirect included): follow nothing, show the state.
    feedback.failGeneric()
    reload()
  } finally {
    // While the page is being left or reloaded, the stale buttons stay busy.
    if (!leaving) {
      busy.value = undefined
    }
  }
}
</script>

<template>
  <div
    v-if="view"
    class="space-y-4"
    data-xk="social"
  >
    <slot />
    <ul
      class="divide-y divide-default rounded-lg border border-default"
      data-xk="social-providers"
    >
      <li
        v-for="provider in view"
        :key="provider.id"
        class="flex flex-wrap items-center gap-3 p-3"
        :data-xk-provider="provider.id"
        :data-xk-status="provider.status"
      >
        <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-elevated">
          <ProviderMark :id="provider.id" />
        </span>
        <div class="min-w-0 flex-1 space-y-0.5">
          <p class="font-medium text-highlighted">
            {{ provider.label }}
          </p>
          <p
            class="truncate text-sm text-muted"
            data-xk="social-account"
          >
            <template v-if="provider.status === 'linked'">
              {{ accountLine(provider) }}
            </template>
            <template v-else>
              {{ t('auth.profile.social.not_linked') }}
            </template>
          </p>
        </div>
        <UButton
          v-if="provider.action"
          :color="provider.action === 'unlink' ? 'error' : 'primary'"
          :variant="provider.action === 'unlink' ? 'soft' : 'solid'"
          :icon="provider.action === 'unlink' ? 'i-lucide-unlink' : 'i-lucide-link'"
          :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : t(`auth.profile.social.${provider.action}`)"
          :loading="busy === provider.id"
          :aria-disabled="wait > 0 || undefined"
          :aria-label="`${wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : t(`auth.profile.social.${provider.action}`)}: ${provider.label}`"
          class="max-sm:min-h-11"
          :data-xk-action="provider.action"
          @click="run(provider)"
        />
      </li>
    </ul>
    <CommandConfirm
      :confirm="confirmUnlink ? { message: t('auth.profile.social.unlink_confirm', { provider: confirmUnlink.label }), confirmLabel: t('auth.profile.social.unlink'), danger: true } : undefined"
      icon="i-lucide-unlink"
      @confirm="unlinkConfirmed"
      @cancel="confirmUnlink = undefined"
    />
  </div>
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="social-invalid"
  />
</template>
