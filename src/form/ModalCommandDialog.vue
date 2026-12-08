<script setup lang="ts">
import { TOAST_ICONS } from '../icons/defaults'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { safeRedirect } from '../security/href'
import type { Form } from '../spec'
import { loadModalForm, modalOptions, type ModalLoad, type ModalRequest } from './modal'
import { formTitle, formProblem, type CreatedSecret, type SaveOutcome } from './model'
import { carryToasts } from '../layouts/actor'
import { resolveField } from '../registry'
import CommandConfirm from '../table/CommandConfirm.vue'
import ModalForm from './ModalForm.vue'
import SecretDialog from './SecretDialog.vue'
import { FORM_CHILD, useFormChild } from './child'
import LeaveConfirm from './LeaveConfirm.vue'
import { leaveConfirm, passVisit } from './leaveGuard'

/**
 * The dialog of a `kind: "modal"` command (D59). Opens for `request`:
 * loads the form (`GET` plain JSON, `key` and `fill`), shows a loading
 * state, then the form, or a message for a failed load (404, 403, 429,
 * anything else) and nothing that could save. After a save it closes,
 * shows the answer's `message` as a toast, then follows the answer's
 * `redirect` (a `localHref`) or emits `refresh` for the place the command
 * was. Closing without a save refreshes nothing. While a save is on its
 * way the dialog does not close; a changed form with `confirmDirtyClose`
 * asks first (`ui.state.unsaved_changes`).
 *
 * `nested` (a form opened from a field of another form, such as an
 * `async_select` `create` / `edit`): after a save it only emits `saved` with
 * the answer; no redirect is followed and nothing is refreshed, so the
 * outer form keeps what was typed. The form inside is one level deeper
 * than the form that opened it, and every call it makes carries the ref's
 * `parent` handle (D73).
 */
const props = defineProps<{
  request?: ModalRequest
  nested?: boolean
}>()

const emit = defineEmits<{
  close: []
  refresh: []
  saved: [outcome: Extract<SaveOutcome, { type: 'saved' }>]
}>()

const { t, translator } = useXitekitI18n()
const { options, registry } = useXitekit()
const outer = useFormChild()
provide(FORM_CHILD, props.nested ? { depth: outer.depth + 1, get parent() { return props.request?.ref.parent } } : { depth: 0 })
const toast = useToast()

const open = ref(false)
const body = ref<{ dirty: boolean; processing: boolean } | null>(null)
/** The "discard changes?" confirmation of `confirmDirtyClose` is showing. */
const askingClose = ref(false)
const discardConfirm = computed(() => (askingClose.value ? leaveConfirm(t) : undefined))
const load = shallowRef<ModalLoad | { state: 'loading' }>({ state: 'loading' })
/** Bumped on every load, so a reloaded form starts from its new values. */
const generation = ref(0)
let controller: AbortController | undefined
/** D74: a created secret on show, and the save whose answer waits for it to close. */
const shown = shallowRef<{ secret: CreatedSecret; outcome: Extract<SaveOutcome, { type: 'saved' }> }>()

// D115 item 2: a loaded form with an unknown field type or discriminating enum shows the error state.
const form = computed<Form | undefined>(() =>
  load.value.state === 'ready' && formProblem(load.value.form, (type) => resolveField(registry, type) !== undefined) === undefined ? load.value.form : undefined,
)
const title = computed(() => (form.value ? formTitle(form.value, translator.value) : undefined) ?? props.request?.title)
const description = computed(() => form.value?.description)
const dialogOptions = computed(() => (form.value ? modalOptions(form.value, props.request?.ref.mode) : props.request?.ref.mode === 'slideover' ? { mode: 'slideover' as const } : undefined))
const failure = computed(() => {
  switch (load.value.state) {
    case 'not_found':
      return t('ui.state.not_found')
    case 'forbidden':
      return t('ui.state.forbidden')
    case 'throttled':
      return load.value.message ?? t('ui.state.error')
    case 'expired':
    case 'error':
      return t('ui.state.error')
    case 'ready':
      return form.value === undefined ? t('ui.state.error') : undefined
    default:
      return undefined
  }
})

async function fetchForm(request: ModalRequest): Promise<void> {
  controller?.abort()
  const current = new AbortController()
  controller = current
  load.value = { state: 'loading' }
  try {
    const result = await loadModalForm(request, current.signal)
    if (controller !== current) {
      return
    }
    if (result.state === 'expired') {
      options.onSessionExpired(result.status)
    }
    generation.value += 1
    load.value = result
  } catch {
    // Aborted: closed, or another load started.
  }
}

/** The next close is a save or a confirmed discard: no question asked. */
let discarding = false

function stopLoad(): void {
  controller?.abort()
  controller = undefined
}

// A new request object for the same command (a host that rebuilds props) is not a new load.
watch(
  () => (props.request === undefined ? undefined : JSON.stringify([props.request.ref, props.request.key ?? null, props.request.search ?? null, props.request.fill ?? null])),
  (identity) => {
    askingClose.value = false
    if (identity === undefined || props.request === undefined) {
      stopLoad()
      open.value = false
      return
    }
    open.value = true
    void fetchForm(props.request)
  },
  { immediate: true },
)

// Every way of closing (cancel, Escape, a click outside, the close button) comes here.
watch(open, (value) => {
  if (value || props.request === undefined) {
    return
  }
  if (!discarding) {
    // A save on its way finishes in the dialog: its toast, redirect or refresh must not be lost.
    if (body.value?.processing === true) {
      open.value = true
      return
    }
    if (form.value?.modal?.confirmDirtyClose === true && body.value?.dirty === true) {
      open.value = true
      askingClose.value = true
      return
    }
  }
  discarding = false
  stopLoad()
  // A secret on show holds the close back: the host must not unmount it.
  if (shown.value === undefined) {
    emit('close')
  }
})

function discard(): void {
  askingClose.value = false
  discarding = true
  open.value = false
}

onScopeDispose(stopLoad)

function saved(outcome: Extract<SaveOutcome, { type: 'saved' }>): void {
  // Saved: nothing is left to discard, and the dialog may close while `processing` still reads true.
  discarding = true
  open.value = false
  const { secret, ...rest } = outcome
  if (secret !== undefined) {
    // D74: the secret first; the answer goes back to the parent, the redirect or refresh, after it closes.
    shown.value = { secret, outcome: rest }
    return
  }
  finish(outcome)
}

function secretClosed(): void {
  const outcome = shown.value?.outcome
  shown.value = undefined
  if (outcome !== undefined) {
    finish(outcome)
  }
  emit('close')
}

function finish(outcome: Extract<SaveOutcome, { type: 'saved' }>): void {
  const added = outcome.message ? toast.add({ title: outcome.message, color: 'success', icon: TOAST_ICONS.success }) : undefined
  if (props.nested) {
    emit('saved', outcome)
    return
  }
  const redirect = outcome.redirect === undefined ? undefined : safeRedirect(outcome.redirect)
  if (redirect !== undefined) {
    // The message stays through the redirect, even to another actor's page (impersonation).
    passVisit(() => router.visit(redirect, carryToasts([added])))
    return
  }
  emit('refresh')
}

function reload(): void {
  if (props.request !== undefined) {
    void fetchForm(props.request)
  }
}
</script>

<template>
  <XitekitDialog
    v-model:open="open"
    :options="dialogOptions"
    :title="title"
    :description="description"
    inline-description
  >
    <div
      v-if="load.state === 'loading'"
      class="py-6 text-center text-sm text-muted"
      data-xk="modal-loading"
    >
      {{ t('ui.state.loading') }}
    </div>
    <div
      v-else-if="failure !== undefined"
      class="space-y-4"
    >
      <UAlert
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="failure"
        role="alert"
        data-xk="modal-error"
        :data-xk-state="load.state"
      />
      <div class="flex justify-end">
        <UButton
          color="neutral"
          variant="ghost"
          :label="t('ui.action.close')"
          data-xk="modal-cancel"
          @click="open = false"
        />
      </div>
    </div>
    <ModalForm
      v-else-if="form"
      ref="body"
      :key="generation"
      :form="form"
      @saved="saved"
      @cancel="open = false"
      @reload="reload"
    />
  </XitekitDialog>
  <CommandConfirm
    :confirm="discardConfirm"
    @confirm="discard"
    @cancel="askingClose = false"
  />
  <SecretDialog
    :secret="shown?.secret"
    @close="secretClosed"
  />
  <LeaveConfirm v-if="!nested" />
</template>
