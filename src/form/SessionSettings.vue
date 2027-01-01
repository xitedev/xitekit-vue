<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { TooltipProvider } from 'reka-ui'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useXitekitI18n } from '../context'
import { formatInstant, formatRelative } from '../datetime'
import { postJson, throttleMessage } from '../http'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import { useCallFeedback } from '../table/callFeedback'
import { isReauthField } from './consent'
import { passVisit } from './leaveGuard'
import { saveRequest } from './model'
import { isSessionsEnded, sessionsTarget, sessionsView, type SignInDevice, type SignInView } from './sessions'

/**
 * Where the actor is signed in (`profile.sessions`, D254): the list, "Sign
 * out" on every other sign-in and "Sign out everywhere else". Both ask first
 * in one dialog that names what ends and holds the re-authentication field
 * (the default slot); its value is cleared after every attempt. The calls are
 * plain-JSON POSTs under the form's own `/_xk/profile/` endpoint, and the page
 * reloads after each that ended something or found the page out of date.
 * Names, addresses and places are shown as plain text, never as a link.
 */
const props = defineProps<{
  schema: Form
  values: Record<string, unknown>
  setErrors: (errors: NormalizedErrors) => void
  clearSensitive: () => void
  throttle: (seconds: number | undefined) => void
  wait: number
}>()

const { t, locale } = useXitekitI18n()
const feedback = useCallFeedback()
const view = computed(() => sessionsView(props.schema))

const DEVICE_ICONS: Record<SignInDevice, string> = {
  desktop: 'i-lucide-monitor',
  phone: 'i-lucide-smartphone',
  tablet: 'i-lucide-tablet',
  unknown: 'i-lucide-monitor-smartphone',
}

/** What the open dialog ends: one sign-in, or every other one. */
const target = shallowRef<SignInView | 'others'>()
const alert = ref<string>()
/** A submit was refused because the throttle still counts down. */
const held = ref(false)
const shownAlert = computed(() => (held.value && props.wait > 0 ? t('ui.form.retry_in', { seconds: props.wait }) : alert.value))
const busy = ref(false)
const dialogOpen = computed({
  get: () => target.value !== undefined,
  set: (open: boolean) => {
    if (!open && !busy.value) {
      close()
    }
  },
})

// Relative times need this device's clock: until it is mounted (and in server-rendered markup) the exact time shows.
const now = ref<number>()
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => (now.value = Date.now()), 60_000)
})
/** False once the page is left: a late answer must not reload the page the user went to. */
let alive = true
onBeforeUnmount(() => {
  alive = false
  clearInterval(timer)
})

function exact(value: string): string {
  return formatInstant(new Date(value), true, locale.value)
}

function shown(value: string): string {
  return now.value === undefined ? exact(value) : formatRelative(new Date(value), now.value, locale.value)
}

function clientName(item: SignInView): string {
  if (item.browser !== undefined && item.system !== undefined) {
    return t('auth.profile.sessions.client', { browser: item.browser, system: item.system })
  }
  return item.browser ?? item.system ?? t('auth.profile.sessions.unknown_browser')
}

/** Two sign-ins may carry the same names: the address, the place and the last activity (exact: a touch screen has no hover) tell them apart. */
function detail(item: SignInView): string {
  // Isolated: an IPv6 address keeps its order inside a right-to-left sentence.
  const address = item.address === undefined ? undefined : `\u2066${item.address}\u2069`
  return [address, item.place, `${t('auth.profile.sessions.last_active')}: ${exact(item.lastActiveAt)}`].filter((part) => part !== undefined).join(' · ')
}

function times(item: SignInView): { key: string; label: string; value: string }[] {
  const out = [{ key: 'last-active', label: t('auth.profile.sessions.last_active'), value: item.lastActiveAt }]
  if (item.signedInAt !== undefined) {
    out.push({ key: 'signed-in', label: t('auth.profile.sessions.signed_in'), value: item.signedInAt })
  }
  return out
}

function reset(): void {
  alert.value = undefined
  held.value = false
  props.setErrors({})
  props.clearSensitive()
}

function ask(what: SignInView | 'others'): void {
  if (busy.value || view.value === undefined) {
    return
  }
  reset()
  target.value = what
}

function close(): void {
  target.value = undefined
  reset()
}

function reload(): void {
  passVisit(() =>
    router.visit(window.location.href, { preserveScroll: true, preserveState: false, replace: true, onFinish: () => (busy.value = false) }),
  )
}

const reauthFields = computed(() => props.schema.fields.filter((field) => isReauthField(field, 'any')).map((field) => field.name))

const dialogBody = ref<HTMLElement>()

function focusField(event?: Event): void {
  const input = dialogBody.value?.querySelector<HTMLInputElement>('[data-xk="sessions-reauth"] input')
  if (input) {
    event?.preventDefault()
    input.focus()
  }
}

/** Errors under the field: focus goes back to it, so it is read out with its message. */
function refuse(errors: NormalizedErrors): void {
  props.setErrors(errors)
  void nextTick(() => focusField())
}

async function submit(): Promise<void> {
  const what = target.value
  if (what === undefined || busy.value) {
    return
  }
  if (props.wait > 0) {
    // Nothing typed waits for the countdown.
    props.clearSensitive()
    alert.value = undefined
    held.value = true
    return
  }
  const all: Record<string, unknown> = saveRequest(props.schema, props.values, {}).values
  const values = Object.fromEntries(reauthFields.value.map((name) => [name, all[name] ?? '']))
  const empty = reauthFields.value.filter((name) => values[name] === '')
  props.setErrors({})
  alert.value = undefined
  held.value = false
  if (empty.length > 0) {
    // Refused here: an empty field must not count toward the throttle.
    refuse(Object.fromEntries(empty.map((name) => [name, [t('ui.form.required')]])))
    return
  }
  const url = sessionsTarget(props.schema.endpoint, what === 'others' ? undefined : what.id)
  if (url === undefined) {
    props.clearSensitive()
    alert.value = t('ui.state.error')
    return
  }
  busy.value = true
  let leaving = false
  try {
    const answer = await postJson(url, { values }, { prompt: true }).finally(() => props.clearSensitive())
    if (!alive) {
      return
    }
    if (answer === 'network') {
      alert.value = `${t('ui.state.error')} ${t('ui.action.retry')}`
      return
    }
    if (answer.status === 422) {
      const errors = answer.json ? normalizeErrors((answer.body as { errors?: unknown } | null)?.errors ?? answer.body) : {}
      busy.value = false
      refuse(errors)
      // `reauth` (sign in again) and any other key without an input shows in the dialog's alert.
      const other = Object.entries(errors).find(([key]) => !reauthFields.value.includes(key))?.[1]?.[0]
      if (other !== undefined || Object.keys(errors).length === 0) {
        alert.value = other ?? t('ui.state.error')
      }
      return
    }
    if (answer.status === 429) {
      props.throttle(answer.retryAfter)
      alert.value = throttleMessage(answer) ?? t('ui.state.error')
      return
    }
    if (answer.status === 403 || answer.status === 404) {
      // Ended already, or no longer offered: this page is out of date.
      feedback.failAnswer(answer)
    } else if (answer.status < 200 || answer.status > 299) {
      feedback.failAnswer(answer)
      return
    } else if (answer.status !== 200 || !isSessionsEnded(answer.body)) {
      // It may have ended something: claim nothing and show the list as it is now.
      feedback.failGeneric()
    } else {
      feedback.notify(
        what === 'others' ? t('auth.profile.sessions.ended_others') : t('auth.profile.sessions.ended', { client: clientName(what) }),
        'success',
      )
    }
    leaving = true
    close()
    reload()
  } finally {
    if (!leaving) {
      busy.value = false
    }
  }
}

function onEnter(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement && !event.isComposing) {
    event.preventDefault()
    void submit()
  }
}

const dialogTitle = computed(() => (target.value === undefined ? undefined : t(target.value === 'others' ? 'auth.profile.sessions.end_others' : 'auth.profile.sessions.end')))
const dialogText = computed(() => {
  const what = target.value
  if (what === undefined) {
    return undefined
  }
  return what === 'others' ? t('auth.profile.sessions.end_others_confirm') : `${t('auth.profile.sessions.end_confirm', { client: clientName(what) })} (${detail(what)})`
})
</script>

<template>
  <TooltipProvider
    v-if="view"
    :delay-duration="300"
  >
    <div
      class="space-y-4"
      data-xk="sessions"
      :data-xk-form="schema.id"
    >
      <ul class="divide-y divide-default rounded-lg border border-default">
        <li
          v-for="item in view.items"
          :key="item.id"
          class="flex flex-wrap items-center gap-3 p-3"
          data-xk="session"
          :data-xk-current="item.current || undefined"
          :data-xk-device="item.device"
        >
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-full bg-elevated text-muted"
            aria-hidden="true"
          >
            <UIcon
              :name="DEVICE_ICONS[item.device]"
              class="size-5"
            />
          </span>
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="sr-only">{{ t(`auth.profile.sessions.device.${item.device}`) }}:</span>
              <span
                class="font-medium text-highlighted"
                data-xk="session-client"
              >{{ clientName(item) }}</span>
              <UBadge
                v-if="item.current"
                color="success"
                variant="subtle"
                :label="t('auth.profile.sessions.current')"
                data-xk="session-current"
              />
            </div>
            <p
              v-if="item.address || item.place"
              class="text-sm break-words text-muted"
              data-xk="session-location"
            >
              <bdi
                v-if="item.address"
                dir="ltr"
              >{{ item.address }}</bdi><template v-if="item.address && item.place">
                ·
              </template><bdi v-if="item.place">{{ item.place }}</bdi>
            </p>
            <p class="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
              <span
                v-for="entry in times(item)"
                :key="entry.key"
              >
                {{ entry.label }}:
                <UTooltip
                  :text="exact(entry.value)"
                  :content="{ side: 'top' }"
                >
                  <time
                    :datetime="entry.value"
                    tabindex="0"
                    class="rounded-sm underline decoration-dotted underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary"
                    :data-xk="`session-${entry.key}`"
                  >{{ shown(entry.value) }}</time>
                </UTooltip>
              </span>
              <span
                v-if="item.rememberedUntil"
                data-xk="session-remembered"
              >{{ t('auth.profile.sessions.remembered', { date: formatInstant(new Date(item.rememberedUntil), false, locale) }) }}</span>
            </p>
          </div>
          <UButton
            v-if="!item.current"
            color="neutral"
            variant="outline"
            icon="i-lucide-log-out"
            :label="t('auth.profile.sessions.end')"
            :aria-label="`${t('auth.profile.sessions.end')}: ${clientName(item)} (${detail(item)})`"
            :disabled="busy"
            class="max-sm:min-h-11"
            data-xk-action="end"
            @click="ask(item)"
          />
        </li>
      </ul>
      <p
        v-if="view.more !== undefined"
        class="text-sm text-muted"
        data-xk="sessions-more"
      >
        {{ t('auth.profile.sessions.more', { count: view.more }) }}
      </p>
      <div class="space-y-3">
        <p
          class="text-sm text-muted"
          data-xk="sessions-not-ended"
        >
          {{ t('auth.profile.sessions.not_ended') }}
          <ULink
            v-if="view.accessHref"
            :to="view.accessHref"
            class="font-medium text-primary underline underline-offset-2"
            data-xk="sessions-access"
          >
            {{ t('auth.profile.sessions.manage_access') }}
          </ULink>
        </p>
        <UButton
          color="error"
          variant="soft"
          icon="i-lucide-log-out"
          :label="t('auth.profile.sessions.end_others')"
          :disabled="busy"
          class="max-sm:min-h-11"
          data-xk-action="end-others"
          @click="ask('others')"
        />
      </div>

      <XitekitDialog
        v-model:open="dialogOpen"
        :title="dialogTitle"
        :description="dialogText"
        @open-auto-focus="focusField"
      >
        <!-- Not a <form>: the slot holds the re-authentication FormBody, itself a form. -->
        <div
          v-if="target"
          ref="dialogBody"
          class="space-y-4"
          data-xk="sessions-dialog"
          :data-xk-dialog="target === 'others' ? 'end-others' : 'end'"
          @keydown.enter="onEnter"
        >
          <div
            v-if="view.reauth !== 'signin'"
            data-xk="sessions-reauth"
          >
            <slot />
          </div>
          <UAlert
            v-if="shownAlert"
            color="error"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            :title="shownAlert"
            role="alert"
            data-xk="sessions-dialog-alert"
          />
          <div class="flex flex-wrap justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              :label="t('ui.action.cancel')"
              :disabled="busy"
              data-xk="sessions-dialog-cancel"
              @click="close"
            />
            <UButton
              color="error"
              icon="i-lucide-log-out"
              :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : dialogTitle"
              :loading="busy"
              :aria-disabled="wait > 0 || undefined"
              data-xk="sessions-dialog-submit"
              @click="submit"
            />
          </div>
        </div>
      </XitekitDialog>
    </div>
  </TooltipProvider>
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="sessions-invalid"
  />
</template>
