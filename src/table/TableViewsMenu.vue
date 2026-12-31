<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import { computed, ref, shallowRef, useId } from 'vue'
import { useXitekitI18n } from '../context'
import { getJson, postJson, type JsonAnswer } from '../http'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { normalizeErrors } from '../spec'
import { useCallFeedback } from './callFeedback'
import CommandConfirm from './CommandConfirm.vue'
import type { CommandConfirm as Confirm } from './commands'
import { readIgnored } from './ignored'
import { isSendableName, readViewList, readViewSaveResponse, trimName, viewTarget, viewsTarget, type SavedView, type ViewPair, type ViewsControl } from './views'

/**
 * The saved views menu of a table (D246): the actor's own views (loaded
 * each time the menu opens, `no-store`), apply, save the current state,
 * rename, mark or unmark as default, delete with a confirmation.
 *
 * Applying emits the view's `state`; the table turns it into its usual
 * query (`queryFromViewState`), so the server checks every pair again and
 * reports dropped ones through the `meta.ignored` notice. A save answers
 * with the pairs it dropped (`meta.ignored`), shown in a toast with the
 * same messages. Views are kept in memory only, never in web storage; names
 * are escaped text. A view that is gone (`404`: deleted elsewhere, another
 * session) reloads the list.
 */
const props = defineProps<{
  endpoint: unknown
  control: ViewsControl
  /** The table's current state, as a save sends it. */
  state: () => ViewPair[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  apply: [state: ViewPair[]]
}>()

const { t } = useXitekitI18n()
const feedback = useCallFeedback()

const open = ref(false)
const views = shallowRef<SavedView[]>([])
const loading = ref(false)
const failed = ref(false)
/** A write is on its way: one at a time. */
const busy = ref(false)
let loadId = 0

/** A write starts: a list load still on its way is older than it and is dropped. */
function beginWrite(): void {
  busy.value = true
  loadId += 1
  loading.value = false
}

async function load(): Promise<void> {
  const target = viewsTarget(props.endpoint)
  if (target === undefined) {
    failed.value = true
    return
  }
  const id = ++loadId
  loading.value = true
  failed.value = false
  const answer = await getJson(target, { cache: 'no-store' })
  if (id !== loadId) {
    return
  }
  loading.value = false
  const list = answer !== 'network' && answer.status === 200 ? readViewList(answer.body) : undefined
  if (list === undefined) {
    failed.value = true
    if (answer !== 'network' && answer.status !== 200) {
      feedback.failAnswer(answer)
    }
    return
  }
  views.value = list
}

function onOpen(value: boolean): void {
  open.value = value
  if (value) {
    void load()
  }
}

function apply(view: SavedView): void {
  if (props.disabled || busy.value) {
    return
  }
  open.value = false
  emit('apply', view.state)
}

// ---- save / rename dialog ---------------------------------------------------
const dialog = ref<{ mode: 'save' } | { mode: 'rename'; view: SavedView }>()
const dialogOpen = computed({
  get: () => dialog.value !== undefined,
  set: (value: boolean) => {
    if (!value && !busy.value) {
      dialog.value = undefined
    }
  },
})
const name = ref('')
const makeDefault = ref(false)
const nameErrors = ref<string[]>([])
const formErrors = ref<string[]>([])
const nameId = `xk-view-name-${useId()}`
const limitReached = computed(() => views.value.length >= props.control.max)

function startSave(): void {
  open.value = false
  name.value = ''
  makeDefault.value = false
  nameErrors.value = []
  formErrors.value = []
  dialog.value = { mode: 'save' }
}

function startRename(view: SavedView): void {
  open.value = false
  name.value = view.name
  nameErrors.value = []
  formErrors.value = []
  dialog.value = { mode: 'rename', view }
}

function showIgnored(meta: unknown): void {
  const ignored = readIgnored(meta)
  if (ignored.length > 0) {
    feedback.notify(
      t('ui.table.ignored.title'),
      'warning',
      ignored
        .slice(0, 5)
        .map((entry) => t(`ui.table.ignored.${entry.reason}`, { param: entry.label }))
        .join(' '),
    )
  }
}

/** A `422` of a view write: messages under `name` stay in the dialog, the rest above the fields. Returns whether it was one. */
function showInvalid(answer: JsonAnswer | 'network'): boolean {
  if (answer === 'network' || answer.status !== 422) {
    return false
  }
  const errors = normalizeErrors(answer.body)
  nameErrors.value = errors.name ?? []
  formErrors.value = Object.entries(errors)
    .filter(([key]) => key !== 'name')
    .flatMap(([key, list]) => (key === 'state' ? [t('ui.table.views.state_invalid')] : list))
  if (nameErrors.value.length === 0 && formErrors.value.length === 0) {
    formErrors.value = [t('ui.state.error')]
  }
  return true
}

async function submit(): Promise<void> {
  const current = dialog.value
  if (current === undefined || busy.value) {
    return
  }
  if (!isSendableName(name.value)) {
    nameErrors.value = [t('ui.table.views.name_invalid')]
    return
  }
  const target = current.mode === 'save' ? viewsTarget(props.endpoint) : viewTarget(props.endpoint, current.view.id)
  if (target === undefined) {
    feedback.failGeneric()
    return
  }
  beginWrite()
  nameErrors.value = []
  formErrors.value = []
  const body = current.mode === 'save' ? { name: trimName(name.value), state: props.state(), ...(makeDefault.value ? { default: true } : {}) } : { name: trimName(name.value) }
  const answer = await postJson(target, body, { method: current.mode === 'save' ? 'POST' : 'PUT', cache: 'no-store', prompt: true })
  busy.value = false
  if (showInvalid(answer)) {
    return
  }
  const saved = answer !== 'network' && (answer.status === 200 || answer.status === 201) ? readViewSaveResponse(answer.body) : undefined
  if (saved === undefined) {
    dialog.value = undefined
    feedback.failAnswer(answer === 'network' || answer.status >= 300 ? answer : { status: 500, body: undefined, json: false })
    return
  }
  dialog.value = undefined
  feedback.notify(t('ui.table.views.saved'), 'success')
  showIgnored(saved.meta)
}

// ---- default / delete -------------------------------------------------------
async function setDefault(view: SavedView, value: boolean): Promise<void> {
  const target = viewTarget(props.endpoint, view.id)
  if (target === undefined || busy.value) {
    return
  }
  beginWrite()
  const answer = await postJson(target, { default: value }, { method: 'PUT', cache: 'no-store', prompt: true })
  busy.value = false
  if (answer !== 'network' && answer.status === 200 && readViewSaveResponse(answer.body) !== undefined) {
    feedback.notify(t('ui.table.views.saved'), 'success')
    await load()
    return
  }
  feedback.failAnswer(answer)
  if (answer !== 'network' && answer.status === 404) {
    await load()
  }
}

const deleting = shallowRef<SavedView>()
const deleteConfirm = computed<Confirm | undefined>(() =>
  deleting.value === undefined
    ? undefined
    : { message: t('ui.table.views.delete_confirm', { name: deleting.value.name }), danger: true, confirmLabel: t('ui.table.views.delete') },
)

function startDelete(view: SavedView): void {
  open.value = false
  deleting.value = view
}

async function confirmDelete(): Promise<void> {
  const view = deleting.value
  deleting.value = undefined
  const target = view === undefined ? undefined : viewTarget(props.endpoint, view.id)
  if (target === undefined || busy.value) {
    return
  }
  beginWrite()
  const answer = await postJson(target, undefined, { method: 'DELETE', cache: 'no-store', prompt: true })
  busy.value = false
  if (answer !== 'network' && answer.status === 204) {
    views.value = views.value.filter((item) => item.id !== view!.id)
    return
  }
  feedback.failAnswer(answer)
  if (answer !== 'network' && answer.status === 404) {
    await load()
  }
}

function itemsOf(view: SavedView): DropdownMenuItem[][] {
  return [
    [
      { label: t('ui.table.views.rename'), icon: 'i-lucide-pencil', onSelect: () => startRename(view) },
      view.default
        ? { label: t('ui.table.views.clear_default'), icon: 'i-lucide-star-off', onSelect: () => void setDefault(view, false) }
        : { label: t('ui.table.views.make_default'), icon: 'i-lucide-star', onSelect: () => void setDefault(view, true) },
    ],
    [{ label: t('ui.table.views.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => startDelete(view) }],
  ]
}
</script>

<template>
  <UPopover
    :open="open"
    :content="{ align: 'end' }"
    @update:open="onOpen"
  >
    <UButton
      type="button"
      icon="i-lucide-bookmark"
      :label="t('ui.table.views.menu')"
      :aria-label="t('ui.table.views.menu')"
      :ui="{ label: 'hidden sm:inline' }"
      color="neutral"
      :variant="open ? 'soft' : 'outline'"
      :disabled="disabled"
      :loading="busy"
      data-xk="table-views"
    />
    <template #content>
      <div
        class="w-72 max-w-[calc(100vw-2rem)] p-1"
        data-xk="table-views-menu"
        :aria-busy="loading ? 'true' : undefined"
      >
        <p
          v-if="loading && views.length === 0"
          class="flex items-center gap-2 px-2 py-3 text-sm text-muted"
        >
          <UIcon
            name="i-lucide-loader-circle"
            class="size-4 animate-spin"
          />{{ t('ui.state.loading') }}
        </p>
        <p
          v-else-if="failed"
          class="px-2 py-3 text-sm text-error"
          role="alert"
          data-xk="table-views-error"
        >
          {{ t('ui.state.error') }}
        </p>
        <p
          v-else-if="views.length === 0"
          class="px-2 py-3 text-sm text-muted"
          data-xk="table-views-empty"
        >
          {{ t('ui.table.views.empty') }}
        </p>
        <ul
          v-else
          class="max-h-72 overflow-y-auto"
        >
          <li
            v-for="view in views"
            :key="view.id"
            class="flex items-center gap-1"
            data-xk="table-view"
            :data-xk-default="view.default ? 'true' : undefined"
          >
            <UButton
              type="button"
              :icon="view.default ? 'i-lucide-star' : 'i-lucide-bookmark'"
              :label="view.name"
              color="neutral"
              variant="ghost"
              class="min-w-0 flex-1"
              :ui="{ label: 'truncate' }"
              :disabled="busy || disabled"
              data-xk="table-view-apply"
              @click="apply(view)"
            >
              <template
                v-if="view.default"
                #trailing
              >
                <span class="ms-auto shrink-0 text-xs text-muted">{{ t('ui.table.views.default') }}</span>
              </template>
            </UButton>
            <UDropdownMenu
              :items="itemsOf(view)"
              :content="{ align: 'end' }"
            >
              <UButton
                type="button"
                icon="i-lucide-ellipsis"
                color="neutral"
                variant="ghost"
                size="sm"
                square
                :disabled="busy || disabled"
                :aria-label="`${t('ui.table.more_actions')}: ${view.name}`"
                data-xk="table-view-menu"
              />
            </UDropdownMenu>
          </li>
        </ul>
        <div class="mt-1 border-t border-default pt-1">
          <UButton
            type="button"
            icon="i-lucide-bookmark-plus"
            :label="t('ui.table.views.save')"
            color="primary"
            variant="ghost"
            block
            class="justify-start"
            :disabled="busy || disabled || loading || failed || limitReached"
            :title="limitReached ? t('ui.table.views.limit', { max: String(control.max) }) : undefined"
            data-xk="table-views-save"
            @click="startSave"
          />
          <p
            v-if="limitReached && !loading"
            class="px-2 pb-1 text-xs text-muted"
            data-xk="table-views-limit"
          >
            {{ t('ui.table.views.limit', { max: String(control.max) }) }}
          </p>
        </div>
      </div>
    </template>
  </UPopover>
  <XitekitDialog
    v-model:open="dialogOpen"
    :title="dialog?.mode === 'rename' ? t('ui.table.views.rename') : t('ui.table.views.save')"
    :options="{ maxWidth: 'md' }"
  >
    <form
      class="space-y-4"
      data-xk="table-view-form"
      novalidate
      @submit.prevent="submit"
    >
      <ul
        v-if="formErrors.length > 0"
        class="space-y-1 text-sm text-error"
        role="alert"
      >
        <li
          v-for="(message, index) in formErrors"
          :key="index"
        >
          {{ message }}
        </li>
      </ul>
      <UFormField
        :label="t('ui.table.views.name')"
        :error="nameErrors.length > 0 ? nameErrors.join(' ') : undefined"
        required
      >
        <UInput
          :id="nameId"
          v-model="name"
          name="name"
          autocomplete="off"
          :maxlength="120"
          class="w-full"
          autofocus
          data-xk="table-view-name"
        />
      </UFormField>
      <UCheckbox
        v-if="dialog?.mode === 'save'"
        v-model="makeDefault"
        :label="t('ui.table.views.make_default')"
        data-xk="table-view-default"
      />
    </form>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          type="button"
          :label="t('ui.action.cancel')"
          color="neutral"
          variant="outline"
          :disabled="busy"
          data-xk="table-view-cancel"
          @click="dialogOpen = false"
        />
        <UButton
          type="button"
          icon="i-lucide-check"
          :label="t('ui.action.save')"
          :loading="busy"
          data-xk="table-view-submit"
          @click="submit"
        />
      </div>
    </template>
  </XitekitDialog>
  <CommandConfirm
    :confirm="deleteConfirm"
    icon="i-lucide-trash-2"
    @confirm="confirmDelete"
    @cancel="deleting = undefined"
  />
</template>
