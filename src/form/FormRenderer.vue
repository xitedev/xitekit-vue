<script setup lang="ts">
import { submitIcon } from '../icons/defaults'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { computed, inject, nextTick, onMounted, ref, toRef, watch } from 'vue'
import { LAYOUT_HEADING_KEY, usePageContext, usePageHeadingTag, useXitekit, useXitekitI18n } from '../context'
import { resolveField } from '../registry'
import { isDevBuild } from '../dev'
import InlineText from '../components/InlineText.vue'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { pageChrome } from '../layouts/chrome'
import { isAuthPreset, isFormSchema, type Form } from '../spec'
import AuthLinks from './AuthLinks.vue'
import AuthProviders from './AuthProviders.vue'
import BrowserResend from './BrowserResend.vue'
import CodeResend from './CodeResend.vue'
import { rememberNumberForm } from './codeTrail'
import FormBody from './FormBody.vue'
import { duplicateInputNames, formDescription, formTitle, hasWellFormedFields, isCodePage, isNumberForm, isRendered, submitLabel, formProblem } from './model'
import { useSchemaForm } from './useSchemaForm'
import LeaveConfirm from './LeaveConfirm.vue'
import TwoFactorSettings from './TwoFactorSettings.vue'
import SocialSettings from './SocialSettings.vue'
import ConsentPage from './ConsentPage.vue'
import McpSettings from './McpSettings.vue'
import SessionSettings from './SessionSettings.vue'

/**
 * Page component for `kind: "form"`. `mode: "page"` renders the form in a
 * card; `mode: "modal"` renders it in a XitekitDialog (modal or drawer),
 * opened on load, with a button to reopen it. A payload that is not a form
 * (no `fields` list, or an entry that is not a field object with a `type`
 * and a `name`) shows `ui.state.error` and nothing that could submit.
 * So does a form whose input names repeat (D28, fail closed): the renderer
 * cannot tell which input a value or an error belongs to. Development builds
 * warn with the repeated names.
 */
const props = defineProps<{
  schema: Form
  errors?: Record<string, string | string[]>
}>()

const { t, translator } = useXitekitI18n()
const wellFormed = computed(() => isFormSchema(props.schema) && hasWellFormedFields(props.schema))
const duplicates = computed(() => (wellFormed.value ? duplicateInputNames(props.schema) : []))
const { registry } = useXitekit()
// D115 item 2: an unknown field type or an unknown enum that decides what a field shows or how the form submits fails closed.
const unknown = computed(() => (wellFormed.value ? formProblem(props.schema, (type) => resolveField(registry, type) !== undefined) : undefined))
const valid = computed(() => wellFormed.value && duplicates.value.length === 0 && unknown.value === undefined)

watch(
  duplicates,
  (names) => {
    if (names.length > 0 && isDevBuild()) {
      // Development builds only: the payload breaks D28; nothing is rendered.
      console.warn(
        `xitekit: invalid payload: form ${JSON.stringify(String(props.schema.id))} repeats the input name(s) ` +
          `${names.map((name) => JSON.stringify(name)).join(', ')}; input names must be unique, ` +
          `including <name>_confirmation of a field with confirmation: true (D28). The form is not rendered.`,
      )
    }
  },
  { immediate: true },
)
// An invalid payload never reaches the form logic: it gets an empty,
// unsavable form, and the template shows an error instead.
const schema = computed<Form>(() =>
  valid.value ? props.schema : ({ $v: 1, kind: 'form', id: 'invalid', mode: 'page', endpoint: '/invalid', fields: [], can: { save: false } } as unknown as Form),
)
const form = useSchemaForm(
  schema,
  toRef(props, 'errors'),
  // Defined below; read only when a rule runs.
  { hidden: () => hiddenFields.value },
)

const title = computed(() => formTitle(props.schema, translator.value))
// `auth.*` presets sit on the auth layout's open page, not in a card.
const authPreset = computed(() => isAuthPreset(props.schema.preset))
// A short page form of single-column fields would stretch across the panel: it keeps a reading
// width. Column spans (`size` 1–11), many fields or wide editors keep the full width.
const WIDE_FIELDS = new Set(['rich_text', 'markdown', 'key_value', 'media_gallery', 'component'])
const NARROW_MAX_FIELDS = 8
const narrowPage = computed(() => {
  const fields = form.schema.value.fields.filter((field) => isRendered(field))
  return (
    fields.length <= NARROW_MAX_FIELDS &&
    fields.every((field) => !WIDE_FIELDS.has(field.type) && !(typeof field.size === 'number' && field.size >= 1 && field.size <= 11))
  )
})
const description = computed(() => formDescription(props.schema, translator.value))

// D76 sign-in challenge: with both `code` and `recovery_code` one input shows
// at a time, starting with `code`; the hidden one is sent as "".
const fieldNames = computed(() => new Set(props.schema.fields?.map((field) => field.name) ?? []))
const twoFactorToggle = computed(() => props.schema.preset === 'auth.twofactor' && fieldNames.value.has('code') && fieldNames.value.has('recovery_code'))
const useRecovery = ref(false)
// A reused component starts the next challenge with `code` again.
watch([() => props.schema.id, twoFactorToggle], () => {
  useRecovery.value = false
})
// D76 item 5, D138: a device is remembered only after a TOTP code, so the box
// shows and may be true only while the code input is the one shown (a
// challenge without a `code` field never offers it).
const codeShown = computed(() => {
  const code = props.schema.fields?.find((field) => field.name === 'code')
  return code !== undefined && isRendered(code) && (code as { inputType?: string }).inputType !== 'hidden' && !(twoFactorToggle.value && useRecovery.value)
})
const rememberBlocked = computed(() => props.schema.preset === 'auth.twofactor' && fieldNames.value.has('remember_device') && !codeShown.value)
const hiddenFields = computed(() => {
  const hidden = !twoFactorToggle.value ? [] : useRecovery.value ? ['code'] : ['recovery_code']
  return rememberBlocked.value ? [...hidden, 'remember_device'] : hidden
})
// Also when new values arrive while blocked (a host that reuses the component).
watch(
  () => rememberBlocked.value && form.values.remember_device !== false,
  (bad) => {
    if (bad) {
      form.update('remember_device', false)
    }
  },
  { immediate: true },
)
function toggleRecovery(): void {
  useRecovery.value = !useRecovery.value
  form.update(useRecovery.value ? 'code' : 'recovery_code', '')
  const shown = useRecovery.value ? 'recovery_code' : 'code'
  void nextTick(() => document.querySelector<HTMLInputElement>(`[data-xk-form="${CSS.escape(String(props.schema.id))}"] input[name="${shown}"]`)?.focus())
}
// D76 settings: no generic submit; the actions post their own JSON calls.
const twoFactorSettings = computed(() => props.schema.preset === 'profile.twofactor')
// D215 settings: no generic submit either.
const socialSettings = computed(() => props.schema.preset === 'profile.social')
/** D256: a mailed code confirms a new browser; the page asks for another one itself. */
const browserPage = computed(() => props.schema.preset === 'auth.browser')
// D241, D242: no generic submit; the decision and the token actions are their own calls.
const consentPage = computed(() => props.schema.preset === 'auth.consent')
const mcpSettings = computed(() => props.schema.preset === 'profile.mcp')
/** D254: the sign-in list; the re-authentication field shows inside its dialog. */
const sessionSettings = computed(() => props.schema.preset === 'profile.sessions')
// After every settings call: passwords, and a one-time code typed for re-authentication.
function clearTwoFactorInputs(): void {
  form.clearSensitive()
  for (const field of form.schema.value.fields) {
    if (field.name === 'code' || (field as { autocomplete?: string }).autocomplete === 'one-time-code') {
      form.update(field.name, '')
    }
  }
}
function clearBrowserCode(): void {
  clearTwoFactorInputs()
  form.errors.value = {}
}
const open = ref(true)
const canSave = computed(() => props.schema.can?.save !== false)
const formId = computed(() => `xk-form-${props.schema.id}`)
// Reopens a modal form. Without `can.save` a create form (no `model`) has
// nothing the user can do, so there is no button; an edit form opens a
// read-only view, so the button says "Show", not "Edit".
const openButton = computed(() => {
  if (props.schema.model) {
    return canSave.value
      ? { label: t('ui.action.edit'), icon: 'i-lucide-pencil' }
      : { label: t('ui.action.reveal'), icon: 'i-lucide-eye' }
  }
  return canSave.value ? { label: t('ui.action.create'), icon: 'i-lucide-plus' } : undefined
})
// <h1>, or <h2> when the layout already shows the title as the <h1>.
const headingTag = usePageHeadingTag()
// A layout that shows the title (the last breadcrumb) is not echoed by the card.
const layoutShowsTitle = inject(LAYOUT_HEADING_KEY, false)
const cardTitle = computed(() => (layoutShowsTitle ? undefined : title.value))
// Cancel goes where the page's back link goes, else to the nearest linked crumb.
const { shared } = usePageContext()
// D109 code pages: "Send a new code" goes back to the number form.
const codePage = computed(() => valid.value && isCodePage(props.schema))
const codeBackHref = computed(() => pageChrome(props.schema, shared.value).back?.href)
onMounted(() => {
  if (valid.value && isNumberForm(props.schema)) {
    rememberNumberForm(window.location.pathname + window.location.search)
  }
})
const cancelHref = computed(() => {
  const chrome = pageChrome(props.schema, shared.value)
  return chrome.back?.href ?? [...chrome.breadcrumbs].reverse().find((crumb) => crumb.href !== undefined)?.href
})
</script>

<template>
  <UAlert
    v-if="!valid"
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="form-invalid"
    :data-xk-reason="duplicates.length > 0 ? 'duplicate-names' : unknown"
  />
  <div
    v-else-if="schema.mode === 'page' && authPreset"
    class="space-y-6"
    :data-xk-mode="schema.mode"
    :data-xk-preset="schema.preset"
  >
    <div
      v-if="title || description"
      class="space-y-1.5"
    >
      <component
        :is="headingTag"
        v-if="title"
        class="xk-accent-text w-fit max-w-full text-2xl font-semibold tracking-tight text-highlighted"
      >
        {{ title }}
      </component>
      <p
        v-if="description"
        class="text-sm text-muted"
      >
        <InlineText :text="description" />
      </p>
    </div>
    <ConsentPage
      v-if="consentPage"
      :schema="form.schema.value"
      :values="form.values"
      :wait="form.wait.value"
      :set-errors="(errors) => (form.errors.value = errors)"
      :set-alert="(alert) => (form.alert.value = alert)"
      :clear-sensitive="clearTwoFactorInputs"
      :throttle="form.throttle"
    >
      <template #default="{ hidden }">
        <FormBody
          :schema="form.schema.value"
          :values="form.values"
          :errors="form.errors.value"
          :check-step="form.checkStep"
          :refused="form.refusals.value"
          :processing="form.processing.value"
          :wait="form.wait.value"
          :alert="form.alert.value"
          :hidden="hidden"
          :actions="false"
          @update="form.update"
          @blur="form.blur"
        />
      </template>
    </ConsentPage>
    <FormBody
      v-else
      :schema="form.schema.value"
      :values="form.values"
      :errors="form.errors.value"
      :check-step="form.checkStep"
      :refused="form.refusals.value"
      :processing="form.processing.value"
      :wait="form.wait.value"
      :alert="form.alert.value"
      :hidden="hiddenFields"
      @update="form.update"
      @blur="form.blur"
      @submit="form.submit"
    />
    <UButton
      v-if="twoFactorToggle"
      type="button"
      variant="link"
      color="primary"
      class="px-0 max-sm:min-h-11"
      :label="t(useRecovery ? 'auth.twofactor.use_code' : 'auth.twofactor.use_recovery')"
      data-xk="twofactor-toggle"
      @click="toggleRecovery"
    />
    <CodeResend
      v-if="codePage"
      :back-href="codeBackHref"
    />
    <BrowserResend
      v-if="browserPage"
      :schema="form.schema.value"
      :processing="form.processing.value"
      :clear="clearBrowserCode"
    />
    <AuthProviders :form="schema" />
    <AuthLinks
      :form="schema"
      class="border-t border-default pt-5"
    />
  </div>
  <!-- overflow-clip, not hidden: a hidden overflow would trap the sticky action bar. -->
  <UCard
    v-else-if="schema.mode === 'page'"
    :ui="{ root: narrowPage ? 'overflow-clip w-full max-w-2xl' : 'overflow-clip' }"
    :data-xk-mode="schema.mode"
    :data-xk-preset="schema.preset"
  >
    <template
      v-if="cardTitle || description"
      #header
    >
      <component
        :is="headingTag"
        v-if="cardTitle"
        class="text-lg font-semibold text-highlighted"
      >
        {{ cardTitle }}
      </component>
      <p
        v-if="description"
        :class="['text-sm text-muted', cardTitle ? 'mt-1' : undefined]"
      >
        <InlineText :text="description" />
      </p>
    </template>
    <TwoFactorSettings
      v-if="twoFactorSettings"
      :schema="form.schema.value"
      :values="form.values"
      :wait="form.wait.value"
      :set-errors="(errors) => (form.errors.value = errors)"
      :set-alert="(alert) => (form.alert.value = alert)"
      :clear-sensitive="clearTwoFactorInputs"
      :throttle="form.throttle"
    >
      <FormBody
        :schema="form.schema.value"
        :values="form.values"
        :errors="form.errors.value"
        :check-step="form.checkStep"
        :refused="form.refusals.value"
        :processing="form.processing.value"
        :wait="form.wait.value"
        :alert="form.alert.value"
        :actions="false"
        @update="form.update"
        @blur="form.blur"
      />
    </TwoFactorSettings>
    <SocialSettings
      v-else-if="socialSettings"
      :schema="form.schema.value"
      :values="form.values"
      :wait="form.wait.value"
      :set-errors="(errors) => (form.errors.value = errors)"
      :set-alert="(alert) => (form.alert.value = alert)"
      :clear-sensitive="clearTwoFactorInputs"
      :throttle="form.throttle"
    >
      <FormBody
        :schema="form.schema.value"
        :values="form.values"
        :errors="form.errors.value"
        :check-step="form.checkStep"
        :refused="form.refusals.value"
        :processing="form.processing.value"
        :wait="form.wait.value"
        :alert="form.alert.value"
        :actions="false"
        @update="form.update"
        @blur="form.blur"
      />
    </SocialSettings>
    <McpSettings
      v-else-if="mcpSettings"
      :schema="form.schema.value"
      :values="form.values"
      :wait="form.wait.value"
      :set-errors="(errors) => (form.errors.value = errors)"
      :clear-sensitive="clearTwoFactorInputs"
      :throttle="form.throttle"
    >
      <FormBody
        :schema="form.schema.value"
        :values="form.values"
        :errors="form.errors.value"
        :check-step="form.checkStep"
        :refused="form.refusals.value"
        :processing="form.processing.value"
        :wait="form.wait.value"
        :actions="false"
        @update="form.update"
        @blur="form.blur"
      />
    </McpSettings>
    <SessionSettings
      v-else-if="sessionSettings"
      :schema="form.schema.value"
      :values="form.values"
      :wait="form.wait.value"
      :set-errors="(errors) => (form.errors.value = errors)"
      :clear-sensitive="clearTwoFactorInputs"
      :throttle="form.throttle"
    >
      <FormBody
        :schema="form.schema.value"
        :values="form.values"
        :errors="form.errors.value"
        :check-step="form.checkStep"
        :refused="form.refusals.value"
        :processing="form.processing.value"
        :wait="form.wait.value"
        :actions="false"
        @update="form.update"
        @blur="form.blur"
      />
    </SessionSettings>
    <FormBody
      v-else
      :schema="form.schema.value"
      :values="form.values"
      :errors="form.errors.value"
      :check-step="form.checkStep"
      :refused="form.refusals.value"
      :processing="form.processing.value"
      :wait="form.wait.value"
      :alert="form.alert.value"
      :sticky="schema.preset === undefined"
      :cancel-href="cancelHref"
      @update="form.update"
      @blur="form.blur"
      @submit="form.submit"
    />
    <AuthLinks
      :form="schema"
      class="mt-6"
    />
    <LeaveConfirm />
  </UCard>
  <div
    v-else
    class="space-y-4"
    :data-xk-mode="schema.mode"
  >
    <div class="flex items-center justify-between gap-4">
      <component
        :is="headingTag"
        v-if="title"
        class="text-lg font-semibold text-highlighted"
      >
        {{ title }}
      </component>
      <UButton
        v-if="openButton"
        :label="openButton.label"
        :icon="openButton.icon"
        data-xk="open-dialog"
        @click="open = true"
      />
    </div>
    <XitekitDialog
      v-model:open="open"
      :options="schema.modal"
      :title="title"
      :description="description"
      inline-description
    >
      <FormBody
        :schema="form.schema.value"
        :values="form.values"
        :errors="form.errors.value"
        :check-step="form.checkStep"
        :refused="form.refusals.value"
        :processing="form.processing.value"
        :wait="form.wait.value"
        :alert="form.alert.value"
        :actions="false"
        @update="form.update"
        @blur="form.blur"
        @submit="form.submit"
      />
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('ui.action.cancel')"
            @click="open = false"
          />
          <UButton
            v-if="canSave"
            type="submit"
            :form="formId"
            :icon="submitIcon(schema)"
            :label="form.wait.value > 0 ? t('ui.form.retry_in', { seconds: form.wait.value }) : submitLabel(schema, translator)"
            :loading="form.processing.value"
            :aria-disabled="form.wait.value > 0 || undefined"
            data-xk="submit"
          />
        </div>
      </template>
    </XitekitDialog>
    <LeaveConfirm />
  </div>
</template>
