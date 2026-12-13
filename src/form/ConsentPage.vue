<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { postJson, throttleMessage } from '../http'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import { useCallFeedback } from '../table/callFeedback'
import { consentTarget, consentView, readConsentAnswer, type McpLevel } from './consent'
import { passVisit } from './leaveGuard'
import { saveRequest } from './model'
import type { FormAlert } from './useSchemaForm'

/**
 * The MCP consent page of an `auth.consent` form (D241): who asks (name,
 * host, verified or not), where the answer goes (in large type), the
 * account, the warnings, a level radio and Allow / Deny. The decision is a
 * plain-JSON POST of `{values, request, decision, level}` to the form's own
 * endpoint under `/_xk/auth/`; its `{redirect}` is checked again here
 * (https on the shown host, or loopback http) and opened with
 * `location.replace`, never an Inertia visit, so nothing of it reaches
 * history. The default slot holds the re-authentication field; it is shown
 * only while the chosen level needs it.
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

const { t } = useXitekitI18n()
const feedback = useCallFeedback()
const view = computed(() => consentView(props.schema))
const level = ref<McpLevel>(view.value?.requested ?? 'read')
const busy = ref<'approve' | 'deny'>()

watch(
  () => view.value?.request,
  () => {
    level.value = view.value?.requested ?? 'read'
  },
)

const needsReauth = computed(() => view.value?.reauth.includes(level.value) === true)
// A password typed for a level that no longer needs it does not stay in memory.
watch(needsReauth, (needed) => {
  if (!needed) {
    props.clearSensitive()
  }
})
// Not allowed any more (new props for the same request): back to the preselected level.
watch(
  () => view.value?.levels,
  (levels) => {
    if (levels !== undefined && !levels.some((item) => item.id === level.value && item.allowed)) {
      level.value = view.value?.requested ?? 'read'
    }
  },
)
const fieldNames = computed(() => props.schema.fields.map((field) => field.name))
/** Field names the slot hides: every field while the chosen level needs no re-authentication. */
const hidden = computed(() => (needsReauth.value ? [] : fieldNames.value))

const levelItems = computed(() =>
  (view.value?.levels ?? []).map((item) => ({
    value: item.id,
    label: t(`auth.profile.mcp.level.${item.id}`),
    description: item.allowed ? t(`auth.consent.level.${item.id}`) : `${t(`auth.consent.level.${item.id}`)} · ${t('auth.consent.level_unavailable')}`,
    disabled: !item.allowed,
  })),
)

// "You will return to {host}": the sentence around the host, the host in large type.
const redirectParts = computed(() => {
  const marker = '\u0000'
  const [before = '', after = ''] = t('auth.consent.redirect', { host: marker }).split(marker)
  return { before, after }
})

function reload(): void {
  passVisit(() => router.visit(window.location.href, { preserveScroll: true, preserveState: false, replace: true }))
}

function choose(value: unknown): void {
  const chosen = view.value?.levels.find((item) => item.id === value && item.allowed)
  if (chosen !== undefined) {
    level.value = chosen.id
  }
}

async function decide(decision: 'approve' | 'deny'): Promise<void> {
  const consent = view.value
  // The re-authentication throttle holds back Allow only: Deny carries no re-authentication.
  if (consent === undefined || busy.value !== undefined || (decision === 'approve' && props.wait > 0)) {
    return
  }
  const url = consentTarget(props.schema.endpoint)
  if (url === undefined) {
    props.clearSensitive()
    props.setAlert({ color: 'error', title: t('ui.state.error') })
    return
  }
  const chosen = consent.levels.find((item) => item.id === level.value && item.allowed)?.id
  if (chosen === undefined) {
    props.setAlert({ color: 'error', title: t('ui.state.error') })
    return
  }
  // Re-authentication values travel only with an approval that needs them.
  const values = decision === 'approve' && consent.reauth.includes(chosen) ? saveRequest(props.schema, props.values, {}).values : {}
  busy.value = decision
  props.setAlert(undefined)
  props.setErrors({})
  let leaving = false
  try {
    const answer = await postJson(url, { values, request: consent.request, decision, level: chosen })
    props.clearSensitive()
    if (answer === 'network') {
      props.setAlert({ color: 'error', title: t('ui.state.error'), description: t('ui.action.retry') })
      return
    }
    if (answer.status === 422) {
      const errors = answer.json ? normalizeErrors((answer.body as { errors?: unknown } | null)?.errors ?? answer.body) : {}
      props.setErrors(errors)
      const levelError = errors.level?.[0]
      if (levelError !== undefined || Object.keys(errors).length === 0 || errors.request !== undefined) {
        props.setAlert({ color: 'error', title: levelError ?? errors.request?.[0] ?? t('ui.state.error') })
      }
      return
    }
    if (answer.status === 429) {
      props.throttle(answer.retryAfter)
      props.setAlert({ color: 'error', title: throttleMessage(answer) ?? t('ui.state.error') })
      return
    }
    if (answer.status === 409) {
      // The stored request is spent, expired or of another session: start again from the agent.
      feedback.notify(t('auth.consent.expired'), 'warning')
      leaving = true
      reload()
      return
    }
    if (answer.status !== 200) {
      feedback.failAnswer(answer)
      return
    }
    const redirect = readConsentAnswer(answer.body, consent.redirectHost)
    if (redirect === undefined) {
      // Not the agent's https or loopback address, or not the host shown: go nowhere. The request
      // is spent either way, so the buttons stay busy: the agent has to start again.
      leaving = true
      props.setAlert({ color: 'error', title: t('ui.state.error'), description: t('auth.consent.expired') })
      return
    }
    leaving = true
    // Leaves the application; Back does not return to the spent request.
    window.location.replace(redirect)
  } finally {
    // While the page is being left or reloaded, the buttons stay busy.
    if (!leaving) {
      busy.value = undefined
    }
  }
}
</script>

<template>
  <div
    v-if="view"
    class="space-y-5"
    data-xk="consent"
    :data-xk-verified="view.client.verified ? 'true' : 'false'"
  >
    <div class="space-y-2">
      <p
        class="text-lg font-semibold break-words text-highlighted"
        data-xk="consent-client-name"
      >
        {{ view.client.name }}
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge
          :color="view.client.verified ? 'success' : 'warning'"
          variant="subtle"
          :icon="view.client.verified ? 'i-lucide-badge-check' : 'i-lucide-circle-alert'"
          :label="t(view.client.verified ? 'auth.consent.verified' : 'auth.consent.unverified')"
          data-xk="consent-badge"
        />
        <span
          class="text-sm text-muted"
          data-xk="consent-client-host"
        >{{ t('auth.consent.client_host', { host: view.client.clientHost }) }}</span>
      </div>
      <p
        class="text-sm text-muted"
        data-xk="consent-account"
      >
        {{ t('auth.consent.as', { account: view.account }) }}
      </p>
    </div>
    <p
      class="rounded-lg border border-default bg-elevated/50 p-3 text-sm text-default"
      data-xk="consent-redirect"
    >
      {{ redirectParts.before }}<span
        class="block py-1 font-mono text-xl font-semibold break-all text-highlighted"
        data-xk="consent-redirect-host"
      >{{ view.redirectHost }}</span>{{ redirectParts.after }}
    </p>
    <UAlert
      v-if="view.loopback"
      color="warning"
      variant="subtle"
      icon="i-lucide-monitor-smartphone"
      :title="t('auth.consent.loopback')"
      data-xk="consent-loopback"
    />
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-shield-alert"
      :title="t('auth.consent.started')"
      data-xk="consent-started"
    />
    <URadioGroup
      :model-value="level"
      :items="levelItems"
      :legend="t('auth.consent.level')"
      variant="card"
      data-xk="consent-level"
      @update:model-value="choose"
    />
    <p
      class="text-sm text-muted"
      data-xk="consent-lifetime"
    >
      {{ t('auth.consent.lifetime', { days: view.grantDays[level] }) }}
    </p>
    <div
      v-if="needsReauth"
      class="space-y-3"
      data-xk="consent-reauth"
    >
      <p class="text-sm text-muted">
        {{ t('auth.consent.reauth') }}
      </p>
    </div>
    <slot :hidden="hidden" />
    <div class="flex flex-wrap justify-end gap-2">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-x"
        :label="t('auth.consent.deny')"
        :loading="busy === 'deny'"
        :disabled="busy !== undefined"
        class="max-sm:min-h-11"
        data-xk-action="deny"
        @click="decide('deny')"
      />
      <UButton
        color="primary"
        icon="i-lucide-plug"
        :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : t('auth.consent.approve')"
        :loading="busy === 'approve'"
        :disabled="busy !== undefined"
        :aria-disabled="wait > 0 || undefined"
        class="max-sm:min-h-11"
        data-xk-action="approve"
        @click="decide('approve')"
      />
    </div>
  </div>
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="consent-invalid"
  />
</template>
