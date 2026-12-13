<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed, ref, shallowRef } from 'vue'
import { useXitekitI18n } from '../context'
import { instantOptions } from '../datetime'
import { postJson, throttleMessage } from '../http'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import CommandConfirm from '../table/CommandConfirm.vue'
import { useCallFeedback } from '../table/callFeedback'
import { levelAbove, type McpLevel } from './consent'
import { passVisit } from './leaveGuard'
import { defaultDays, levelChoices, mcpTarget, mcpView, readMcpAnswer, type McpCall, type McpConnectionView, type McpTokenView } from './mcp'
import { saveRequest, type CreatedSecret } from './model'
import SecretDialog from './SecretDialog.vue'

/**
 * MCP access of a `profile.mcp` form (D242): the "How to connect" block,
 * the personal tokens, the connected apps and their dialogs. Every action is
 * a plain-JSON POST under the form's own `/_xk/profile/` endpoint. A new or
 * rotated secret lives only in this component's memory, shows once in a
 * dialog that stays until closed, and the page reloads after it closes.
 * The default slot holds the re-authentication field, shown inside the
 * create and raise dialogs.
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
const view = computed(() => mcpView(props.schema))

type Dialog =
  | { kind: 'create' }
  | { kind: 'level'; list: 'tokens'; item: McpTokenView }
  | { kind: 'level'; list: 'connections'; item: McpConnectionView }

const dialog = shallowRef<Dialog>()
const dialogOpen = computed({
  get: () => dialog.value !== undefined,
  set: (open: boolean) => {
    if (!open && busy.value === undefined) {
      closeDialog()
    }
  },
})
const name = ref('')
const level = ref<McpLevel>('read')
const days = ref('30')
const fieldErrors = ref<Record<string, string>>({})
const dialogAlert = ref<string>()
const busy = ref<string>()
const confirmRevoke = shallowRef<{ list: 'tokens' | 'connections'; id: string | number; name: string }>()
const secret = shallowRef<CreatedSecret>()
const rotated = ref(false)
const copied = ref(false)

const choices = computed(() => {
  const current = view.value
  if (current === undefined || dialog.value === undefined) {
    return []
  }
  return levelChoices(current, dialog.value.kind === 'level' ? dialog.value.item.level : undefined)
})
const levelItems = computed(() =>
  choices.value.map((id) => ({ value: id, label: t(`auth.profile.mcp.level.${id}`), description: t(`auth.consent.level.${id}`) })),
)
/** The open dialog's call needs the re-authentication field (create, a raise). */
const needsReauth = computed(() => {
  const open = dialog.value
  return open !== undefined && (open.kind === 'create' || levelAbove(level.value, open.item.level))
})
const reauthField = computed(() => needsReauth.value && view.value !== undefined && view.value.reauth !== 'signin')

function reload(): void {
  passVisit(() => router.visit(window.location.href, { preserveScroll: true, preserveState: false, replace: true }))
}

function date(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return undefined
  }
  try {
    return new Intl.DateTimeFormat(locale.value, instantOptions(false)).format(parsed)
  } catch {
    return new Intl.DateTimeFormat('en', instantOptions(false)).format(parsed)
  }
}

function resetDialog(): void {
  fieldErrors.value = {}
  dialogAlert.value = undefined
  props.setErrors({})
  props.clearSensitive()
}

function openCreate(): void {
  const current = view.value
  if (current === undefined || !current.canCreate || busy.value !== undefined) {
    return
  }
  resetDialog()
  name.value = ''
  level.value = 'read'
  days.value = String(defaultDays(current, 'read'))
  dialog.value = { kind: 'create' }
}

function openLevel(list: 'tokens' | 'connections', item: McpTokenView | McpConnectionView): void {
  const current = view.value
  if (current === undefined || busy.value !== undefined || !item.actions.includes('level')) {
    return
  }
  const options = levelChoices(current, item.level)
  if (options.length === 0) {
    return
  }
  resetDialog()
  level.value = options[0]!
  dialog.value = list === 'tokens' ? { kind: 'level', list, item: item as McpTokenView } : { kind: 'level', list, item: item as McpConnectionView }
}

function closeDialog(): void {
  dialog.value = undefined
  resetDialog()
}

function chooseLevel(value: unknown): void {
  const chosen = choices.value.find((id) => id === value)
  if (chosen === undefined) {
    return
  }
  level.value = chosen
  const current = view.value
  if (current !== undefined && dialog.value?.kind === 'create') {
    const max = current.limits.maxDays[chosen]
    const typed = Number(days.value)
    if (!Number.isInteger(typed) || typed < 1 || typed > max) {
      days.value = String(defaultDays(current, chosen))
    }
  }
}

function askRevoke(list: 'tokens' | 'connections', item: McpTokenView | McpConnectionView): void {
  if (busy.value !== undefined || !item.actions.includes('revoke')) {
    return
  }
  confirmRevoke.value = { list, id: item.id, name: 'name' in item ? item.name : item.client.name }
}

function revokeConfirmed(): void {
  const target = confirmRevoke.value
  confirmRevoke.value = undefined
  if (target !== undefined) {
    void call({ kind: 'revoke', list: target.list, id: target.id }, {}, target.name)
  }
}

function submitDialog(): void {
  const open = dialog.value
  if (open === undefined) {
    return
  }
  const values = needsReauth.value ? saveRequest(props.schema, props.values, {}).values : {}
  if (busy.value !== undefined || !checkDialog(values)) {
    return
  }
  if (open.kind === 'create') {
    void call({ kind: 'create', level: level.value }, { values, name: name.value, level: level.value, days: Number(days.value) })
  } else if (open.list === 'tokens') {
    void call({ kind: 'token-level', id: open.item.id, from: open.item.level, to: level.value }, { values, level: level.value })
  } else {
    void call({ kind: 'connection-level', id: open.item.id, to: level.value }, { values, level: level.value })
  }
}

// What the server would refuse anyway is checked first: an empty password must not count toward the throttle.
function checkDialog(values: Record<string, unknown>): boolean {
  const current = view.value
  if (current === undefined || dialog.value === undefined) {
    return false
  }
  const own: Record<string, string> = {}
  if (dialog.value.kind === 'create') {
    if (name.value.trim() === '') {
      own.name = t('ui.form.required')
    }
    const typed = Number(days.value)
    if (!Number.isInteger(typed) || typed < 1 || typed > current.limits.maxDays[level.value]) {
      own.days = `1–${current.limits.maxDays[level.value]}`
    }
  }
  const missing: NormalizedErrors = {}
  if (reauthField.value) {
    for (const field of props.schema.fields) {
      if ((field.name === 'code' || (field as { autocomplete?: unknown }).autocomplete === 'current-password') && values[field.name] === '') {
        missing[field.name] = [t('ui.form.required')]
      }
    }
  }
  fieldErrors.value = own
  props.setErrors(missing)
  return Object.keys(own).length === 0 && Object.keys(missing).length === 0
}

// Inside an open dialog the message shows there; otherwise as a toast.
function fail(message: string): void {
  if (dialog.value !== undefined) {
    dialogAlert.value = message
  } else {
    feedback.fail(message)
  }
}

async function call(target: McpCall, body: Record<string, unknown>, label?: string): Promise<void> {
  if (busy.value !== undefined) {
    return
  }
  // The re-authentication throttle holds back create and raises; revoke and lowering stay available.
  const reauthenticates = target.kind === 'create' || (target.kind === 'token-level' && levelAbove(target.to, target.from)) || (target.kind === 'connection-level' && needsReauth.value)
  if (reauthenticates && props.wait > 0) {
    fail(t('ui.form.retry_in', { seconds: props.wait }))
    return
  }
  const url = mcpTarget(props.schema.endpoint, target)
  if (url === undefined) {
    props.clearSensitive()
    fail(t('ui.state.error'))
    return
  }
  busy.value = target.kind
  fieldErrors.value = {}
  dialogAlert.value = undefined
  props.setErrors({})
  let leaving = false
  try {
    const answer = await postJson(url, body)
    props.clearSensitive()
    if (answer === 'network') {
      fail(`${t('ui.state.error')} ${t('ui.action.retry')}`)
      return
    }
    if (answer.status === 422) {
      const errors = answer.json ? normalizeErrors((answer.body as { errors?: unknown } | null)?.errors ?? answer.body) : {}
      const own: Record<string, string> = {}
      const rest: NormalizedErrors = {}
      for (const [key, messages] of Object.entries(errors)) {
        if (key === 'name' || key === 'level' || key === 'days') {
          own[key] = messages[0] ?? t('ui.state.error')
        } else {
          rest[key] = messages
        }
      }
      fieldErrors.value = own
      props.setErrors(rest)
      // A message under a key no shown input carries (`request`, or a password on a call without the field).
      const shown = reauthField.value ? new Set(props.schema.fields.map((field) => field.name)) : new Set<string>()
      const unshown = Object.entries(rest).find(([key]) => !shown.has(key))?.[1]?.[0]
      if (Object.keys(errors).length === 0 || (own.level !== undefined && dialog.value === undefined) || unshown !== undefined) {
        fail(unshown ?? own.level ?? t('ui.state.error'))
      }
      return
    }
    if (answer.status === 429) {
      props.throttle(answer.retryAfter)
      fail(throttleMessage(answer) ?? t('ui.state.error'))
      return
    }
    if (answer.status === 403 || answer.status === 404 || answer.status === 409) {
      // The offered actions are recomputed on every call: this page is stale.
      feedback.failAnswer(answer)
      leaving = true
      closeDialog()
      reload()
      return
    }
    if (answer.status !== 200) {
      feedback.failAnswer(answer)
      return
    }
    const read = readMcpAnswer(answer.body, target)
    leaving = true
    closeDialog()
    if (read?.type === 'secret') {
      // Shown once; the page reloads when the dialog closes.
      rotated.value = target.kind === 'token-level'
      copied.value = false
      secret.value = { label: read.token.name, value: read.secret }
      return
    }
    if (read?.type === 'revoked') {
      feedback.notify(t('auth.profile.mcp.revoked', { name: label ?? '' }), 'success')
    } else if (read === undefined) {
      // Not this call's answer (a secret where none belongs included): show nothing of it.
      feedback.failGeneric()
    }
    reload()
  } finally {
    if (!leaving) {
      busy.value = undefined
    }
  }
}

function onEnter(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement && !event.isComposing) {
    event.preventDefault()
    submitDialog()
  }
}

function secretClosed(): void {
  secret.value = undefined
  reload()
}

async function copyUrl(): Promise<void> {
  if (view.value === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(view.value.mcpUrl)
    copied.value = true
  } catch {
    copied.value = false
  }
}

const dialogTitle = computed(() => {
  const open = dialog.value
  if (open === undefined) {
    return undefined
  }
  if (open.kind === 'create') {
    return t('auth.profile.mcp.create')
  }
  return `${t('auth.profile.mcp.change_level')}: ${open.list === 'tokens' ? open.item.name : open.item.client.name}`
})
const submitLabel = computed(() => (dialog.value?.kind === 'create' ? t('auth.profile.mcp.create') : t('auth.profile.mcp.change_level')))
const levelColor = (id: McpLevel) => (id === 'full' ? 'error' : id === 'write' ? 'warning' : 'neutral')
</script>

<template>
  <div
    v-if="view"
    class="space-y-6"
    data-xk="mcp"
    :data-xk-form="schema.id"
    :data-xk-max-level="view.maxLevel"
  >
    <section
      class="space-y-2 rounded-lg border border-default p-4"
      data-xk="mcp-connect"
    >
      <h3 class="font-medium text-highlighted">
        {{ t('auth.profile.mcp.how_to_connect') }}
      </h3>
      <p class="text-sm text-muted">
        {{ t('auth.profile.mcp.url') }}
      </p>
      <div class="flex items-start gap-2 rounded-md bg-elevated/50 p-2">
        <code
          class="min-w-0 flex-1 font-mono text-sm break-all select-all"
          data-xk="mcp-url"
        >{{ view.mcpUrl }}</code>
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          :label="copied ? t('ui.action.copied') : t('ui.action.copy')"
          data-xk="mcp-url-copy"
          @click="copyUrl"
        />
      </div>
    </section>

    <section
      class="space-y-3"
      data-xk="mcp-tokens"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-medium text-highlighted">
            {{ t('auth.profile.mcp.tokens') }}
          </h3>
          <p class="text-sm text-muted">
            {{ t('auth.profile.mcp.limit', { count: view.limits.tokens }) }}
          </p>
        </div>
        <UButton
          v-if="view.canCreate"
          icon="i-lucide-plus"
          :label="t('auth.profile.mcp.create')"
          :disabled="busy !== undefined"
          class="max-sm:min-h-11"
          data-xk-action="create"
          @click="openCreate"
        />
      </div>
      <p
        v-if="view.tokens.length === 0"
        class="text-sm text-muted"
        data-xk="mcp-tokens-empty"
      >
        {{ t('auth.profile.mcp.empty_tokens') }}
      </p>
      <ul
        v-else
        class="divide-y divide-default rounded-lg border border-default"
      >
        <li
          v-for="token in view.tokens"
          :key="`${typeof token.id}:${token.id}`"
          class="flex flex-wrap items-center gap-3 p-3"
          data-xk="mcp-token"
          :data-xk-level="token.level"
        >
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-medium text-highlighted">{{ token.name }}</span>
              <UBadge
                :color="levelColor(token.level)"
                variant="subtle"
                :label="t(`auth.profile.mcp.level.${token.level}`)"
              />
            </div>
            <p class="text-sm text-muted">
              {{ t('auth.profile.mcp.prefix') }} <code
                class="font-mono"
                data-xk="mcp-token-prefix"
              >{{ token.prefix }}…</code>
            </p>
            <p class="text-xs text-muted">
              {{ t('auth.profile.mcp.created') }}: {{ date(token.createdAt) }} ·
              {{ t('auth.profile.mcp.last_used') }}: {{ date(token.lastUsedAt) ?? t('auth.profile.mcp.never_used') }} ·
              {{ t('auth.profile.mcp.expires') }}: {{ date(token.expiresAt) }}
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="token.actions.includes('level') && levelChoices(view, token.level).length > 0"
              color="neutral"
              variant="outline"
              icon="i-lucide-sliders-horizontal"
              :label="t('auth.profile.mcp.change_level')"
              :aria-label="`${t('auth.profile.mcp.change_level')}: ${token.name}`"
              :disabled="busy !== undefined"
              class="max-sm:min-h-11"
              data-xk-action="level"
              @click="openLevel('tokens', token)"
            />
            <UButton
              v-if="token.actions.includes('revoke')"
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              :label="t('auth.profile.mcp.revoke')"
              :aria-label="`${t('auth.profile.mcp.revoke')}: ${token.name}`"
              :disabled="busy !== undefined"
              class="max-sm:min-h-11"
              data-xk-action="revoke"
              @click="askRevoke('tokens', token)"
            />
          </div>
        </li>
      </ul>
    </section>

    <section
      class="space-y-3"
      data-xk="mcp-connections"
    >
      <h3 class="font-medium text-highlighted">
        {{ t('auth.profile.mcp.connections') }}
      </h3>
      <p
        v-if="view.connections.length === 0"
        class="text-sm text-muted"
        data-xk="mcp-connections-empty"
      >
        {{ t('auth.profile.mcp.empty_connections') }}
      </p>
      <ul
        v-else
        class="divide-y divide-default rounded-lg border border-default"
      >
        <li
          v-for="connection in view.connections"
          :key="`${typeof connection.id}:${connection.id}`"
          class="flex flex-wrap items-center gap-3 p-3"
          data-xk="mcp-connection"
          :data-xk-level="connection.level"
        >
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-medium text-highlighted">{{ connection.client.name }}</span>
              <UBadge
                :color="levelColor(connection.level)"
                variant="subtle"
                :label="t(`auth.profile.mcp.level.${connection.level}`)"
              />
              <UBadge
                :color="connection.client.verified ? 'success' : 'warning'"
                variant="outline"
                :icon="connection.client.verified ? 'i-lucide-badge-check' : 'i-lucide-circle-alert'"
                :label="t(connection.client.verified ? 'auth.profile.mcp.verified' : 'auth.profile.mcp.unverified')"
                data-xk="mcp-connection-badge"
              />
            </div>
            <p class="text-sm text-muted">
              {{ connection.client.clientHost }}
            </p>
            <p class="text-xs text-muted">
              {{ t('auth.profile.mcp.created') }}: {{ date(connection.createdAt) }} ·
              {{ t('auth.profile.mcp.last_used') }}: {{ date(connection.lastUsedAt) ?? t('auth.profile.mcp.never_used') }} ·
              {{ t('auth.profile.mcp.expires') }}: {{ date(connection.expiresAt) }}
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="connection.actions.includes('level') && levelChoices(view, connection.level).length > 0"
              color="neutral"
              variant="outline"
              icon="i-lucide-sliders-horizontal"
              :label="t('auth.profile.mcp.change_level')"
              :aria-label="`${t('auth.profile.mcp.change_level')}: ${connection.client.name}`"
              :disabled="busy !== undefined"
              class="max-sm:min-h-11"
              data-xk-action="level"
              @click="openLevel('connections', connection)"
            />
            <UButton
              v-if="connection.actions.includes('revoke')"
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              :label="t('auth.profile.mcp.revoke')"
              :aria-label="`${t('auth.profile.mcp.revoke')}: ${connection.client.name}`"
              :disabled="busy !== undefined"
              class="max-sm:min-h-11"
              data-xk-action="revoke"
              @click="askRevoke('connections', connection)"
            />
          </div>
        </li>
      </ul>
    </section>

    <XitekitDialog
      v-model:open="dialogOpen"
      :title="dialogTitle"
    >
      <!-- Not a <form>: the slot holds the re-authentication FormBody, itself a form. -->
      <div
        v-if="dialog"
        class="space-y-4"
        data-xk="mcp-dialog"
        :data-xk-dialog="dialog.kind"
        @keydown.enter="onEnter"
      >
        <UFormField
          v-if="dialog.kind === 'create'"
          :label="t('auth.profile.mcp.name')"
          :error="fieldErrors.name"
          required
        >
          <UInput
            v-model="name"
            name="name"
            autocomplete="off"
            maxlength="80"
            class="w-full"
            data-xk="mcp-name"
          />
        </UFormField>
        <UFormField :error="fieldErrors.level">
          <URadioGroup
            :model-value="level"
            :items="levelItems"
            :legend="t('auth.profile.mcp.level')"
            variant="card"
            data-xk="mcp-level"
            @update:model-value="chooseLevel"
          />
        </UFormField>
        <UFormField
          v-if="dialog.kind === 'create'"
          :label="t('auth.profile.mcp.days')"
          :error="fieldErrors.days"
          :hint="`1–${view.limits.maxDays[level]}`"
        >
          <UInput
            v-model="days"
            name="days"
            type="number"
            min="1"
            :max="String(view.limits.maxDays[level])"
            step="1"
            inputmode="numeric"
            class="w-full"
            data-xk="mcp-days"
          />
        </UFormField>
        <div
          v-if="reauthField"
          data-xk="mcp-reauth"
        >
          <slot />
        </div>
        <UAlert
          v-if="dialogAlert"
          color="error"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="dialogAlert"
          role="alert"
          data-xk="mcp-dialog-alert"
        />
        <div class="flex justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('ui.action.cancel')"
            :disabled="busy !== undefined"
            @click="closeDialog"
          />
          <UButton
            :icon="dialog.kind === 'create' ? 'i-lucide-plus' : 'i-lucide-sliders-horizontal'"
            :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : submitLabel"
            :loading="busy !== undefined"
            :aria-disabled="wait > 0 || undefined"
            data-xk="mcp-dialog-submit"
            @click="submitDialog"
          />
        </div>
      </div>
    </XitekitDialog>

    <CommandConfirm
      :confirm="confirmRevoke ? { message: t('auth.profile.mcp.revoke_confirm', { name: confirmRevoke.name }), confirmLabel: t('auth.profile.mcp.revoke'), danger: true } : undefined"
      icon="i-lucide-trash-2"
      @confirm="revokeConfirmed"
      @cancel="confirmRevoke = undefined"
    />
    <SecretDialog
      :secret="secret"
      :notice="t(rotated ? 'auth.profile.mcp.secret_rotated' : 'auth.profile.mcp.secret_once')"
      @close="secretClosed"
    />
  </div>
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="mcp-invalid"
  />
</template>
