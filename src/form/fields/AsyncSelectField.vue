<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UInputMenu from '@nuxt/ui/components/InputMenu.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed, defineAsyncComponent, inject, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { selectAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field, Option } from '../../spec'
import { currentValues, isOptionValue, keyValue, loadFieldOptions, minInput, optionKey, pageLimit, readFieldOptions } from '../asyncSelect'
import FieldShell from '../FieldShell.vue'
import { dependencies, FORM_RECORD_CALLS, hasUnsendableKey, type RecordCalls } from '../resolve'
import { parentHeaders, readFormRef, type ModalRequest } from '../modal'
import { childFill, MAX_CHILD_DEPTH, useFormChild } from '../child'
import { sensitiveNames, type SaveOutcome } from '../model'
import { isSafeKey } from '../../security/href'

// Loaded on demand: the dialog's form renders fields, this one included.
const ModalCommandDialog = defineAsyncComponent(() => import('../ModalCommandDialog.vue'))
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "async_select"` (`field.schema.json#/$defs/asyncSelect`): options
 * load from `GET {endpoint}/options/{source.options}` when the menu opens and
 * on each search (250 ms after the last keystroke, once at least
 * `minInputLength` characters are typed), `limit` at a time; "load more"
 * follows `cursor` while `hasMore`. Values keep their JSON type
 * (`asyncSelect.ts`); `selected` labels the current value before anything
 * loads. 401/419 go to `onSessionExpired`; any other failure shows the
 * error state and the next open tries again. `nullable`, `disabled`,
 * `readonly` and masks work as in `select`. `tree` indents by `depth`.
 * `create` opens its form (D59 `formRef`, `fill` `$q` = the search text) in
 * a nested dialog: the saved record (`saveResponse.model` `{key, label}`)
 * becomes the value (added to a `multiple` one). `edit` opens the form of
 * the selected record (`key`) and takes the new label. Neither follows a
 * redirect or reloads the page, so the outer form keeps what was typed.
 */
type AsyncSelectFieldSpec = Extract<Field, { type: 'async_select' }>

const props = defineProps<FieldComponentProps<AsyncSelectFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()
const { options: plugin } = useXitekit()
const child = useFormChild()
// D94: shared with the form, which resets it when it loads again; a field outside one keeps its own.
const recordCalls = inject(FORM_RECORD_CALLS, undefined) ?? reactive<RecordCalls>({ stopped: false, gone: new Set(), load: 0 })

const multiple = computed(() => props.field.multiple === true)
const masked = computed(() => isMasked(props.field.masked))
const searchable = computed(() => props.field.searchable !== false && props.field.search?.enabled !== false)
const min = computed(() => minInput(props.field.minInputLength))

const labels = reactive<Record<string, Option>>({})
for (const option of readFieldOptions(props.field.selected)) {
  labels[optionKey(option.value)] = option
}

const loaded = ref<Option[]>()
const hasMore = ref(false)
/** Why the last "Load more" failed (escaped text); the loaded options stay. */
const moreFailed = ref<string>()
const cursor = ref<string>()
const loading = ref(false)
const failed = ref(false)
/** A 429 (D50): the server's message, shown as escaped text, and no new request before `notBefore`. */
const throttled = ref<{ message?: string; notBefore: number }>()
const term = ref('')
const lastSearch = ref('')
let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined

const values = computed(() => currentValues(props.values[props.field.name], multiple.value))
/**
 * The values of the fields this one depends on (`dependsOn`): sent with
 * every options request. Passwords and their confirmations never go: the
 * options request is a GET, and its query lands in server and proxy logs.
 */
const dependencyValues = computed(() => {
  // D74: masked and `sensitive` sources never travel either.
  const secret = new Set([...sensitiveNames(props.form), ...props.form.fields.filter((field) => isMasked(field.masked) || (field as { sensitive?: unknown }).sensitive === true).map((field) => field.name)])
  return Object.fromEntries(dependencies(props.field).filter((name) => !secret.has(name)).map((name) => [name, props.values[name]]))
})
function resetOptions(): void {
  controller?.abort()
  loading.value = false
  loaded.value = undefined
  hasMore.value = false
  cursor.value = undefined
  moreFailed.value = undefined
}

// Options loaded for other dependency values are stale: the next open loads afresh.
watch(() => JSON.stringify(dependencyValues.value), resetOptions)
const current = computed(() => {
  const keys = values.value.map(optionKey)
  return multiple.value ? keys : keys[0]
})

const tooShort = computed(() => min.value > 0 && Array.from(term.value.trim()).length < min.value)

const items = computed(() => {
  const list = (loaded.value ?? []).map((option) => ({
    value: optionKey(option.value),
    label: option.label,
    description: option.description,
    disabled: option.disabled === true,
    depth: props.field.tree === true ? (option.depth ?? 0) : 0,
  }))
  for (const value of values.value) {
    const key = optionKey(value)
    if (!list.some((item) => item.value === key)) {
      const known = labels[key]
      list.push({ value: key, label: known?.label ?? String(value), description: known?.description, disabled: false, depth: 0 })
    }
  }
  return list
})

// A searchable `multiple` value reads as tags with a remove button each,
// searched in the field itself; otherwise the select (with its search box
// when searchable).
const tags = computed(() => multiple.value && searchable.value)
const menuProps = computed(() =>
  tags.value
    ? { openOnClick: true, 'data-xk': 'async-select-tags' }
    : { searchInput: searchable.value ? { placeholder: t('ui.search.placeholder') } : false },
)

const clearable = computed(() => props.field.nullable === true && props.field.disabled !== true && props.field.readonly !== true && values.value.length > 0)
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
})

/** The options source the calls go to; a `404` under the key stops it (D94). */
const optionsName = computed(() => String(props.field.source?.options ?? props.field.name))

function refuseOptions(): void {
  loading.value = false
  failed.value = true
  loaded.value = undefined
  hasMore.value = false
  cursor.value = undefined
  moreFailed.value = undefined
}

async function load(more = false): Promise<void> {
  if (throttled.value !== undefined && Date.now() < throttled.value.notBefore) {
    return
  }
  controller?.abort()
  if (tooShort.value) {
    loading.value = false
    loaded.value = []
    hasMore.value = false
    return
  }
  // D94: never asked again without the record's key, nor after a refusal under it.
  if (recordCalls.stopped || recordCalls.gone.has(optionsName.value) || hasUnsendableKey(props.form)) {
    refuseOptions()
    return
  }
  const key = props.form.model?.key
  const load = recordCalls.load
  const request = new AbortController()
  controller = request
  loading.value = true
  try {
    const result = await loadFieldOptions(
      props.form.endpoint,
      props.field.source?.options,
      { search: term.value.trim(), limit: pageLimit(props.field.limit), cursor: more ? cursor.value : undefined, key, values: dependencyValues.value },
      { signal: request.signal, headers: parentHeaders(child.parent) },
    )
    if (request.signal.aborted) {
      return
    }
    loading.value = false
    if (key !== undefined && load === recordCalls.load && result.state === 'error' && result.reason === 'status') {
      if (result.status === 403 || result.status === 404) {
        if (result.status === 403) {
          recordCalls.stopped = true
        } else {
          recordCalls.gone.add(optionsName.value)
        }
        // D94 item 6: the error state without items, "Load more" included.
        refuseOptions()
        return
      }
    }
    throttled.value = result.state === 'throttled' ? { message: result.message, notBefore: result.notBefore } : undefined
    if (result.state === 'ready') {
      failed.value = false
      moreFailed.value = undefined
      for (const option of result.items) {
        labels[optionKey(option.value)] = option
      }
      loaded.value = more ? [...(loaded.value ?? []), ...result.items] : result.items
      hasMore.value = result.hasMore && result.cursor !== undefined
      cursor.value = result.cursor
      return
    }
    if (more) {
      // A failed next page keeps what is loaded and its cursor: "Load more" can try again.
      moreFailed.value = result.state === 'throttled' ? (result.message ?? t('ui.state.error')) : t('ui.state.error')
      if (result.state === 'expired') {
        plugin.onSessionExpired(result.status)
      }
      return
    }
    failed.value = true
    loaded.value = undefined
    hasMore.value = false
    if (result.state === 'expired') {
      plugin.onSessionExpired(result.status)
    }
  } catch {
    if (!request.signal.aborted) {
      loading.value = false
      failed.value = true
      loaded.value = undefined
    }
  }
}

function onOpen(open: boolean): void {
  if (open && (loaded.value === undefined || failed.value)) {
    void load()
  }
}

function onSearchTerm(next: string): void {
  if (next !== term.value) {
    // The cursor belongs to the previous search: never send it with this one.
    hasMore.value = false
    cursor.value = undefined
    moreFailed.value = undefined
  }
  term.value = next
  // The menu clears its search when it closes; `create` fills `$q` from the last real search.
  if (next.trim() !== '') {
    lastSearch.value = next.trim()
  }
  clearTimeout(timer)
  timer = setTimeout(() => void load(), 250)
}

function onUpdate(next: unknown): void {
  if (multiple.value) {
    const keys = Array.isArray(next) ? next : []
    emit('update', props.field.name, keys.flatMap((key) => {
      const value = keyValue(key)
      return value === undefined ? [] : [value]
    }))
    return
  }
  emit('update', props.field.name, keyValue(next) ?? null)
}

const locked = computed(() => props.field.disabled === true || props.field.readonly === true || masked.value)
// D73 item 2: a form at the deepest level opens no child, whatever its refs say.
const childAllowed = computed(() => !locked.value && child.depth < MAX_CHILD_DEPTH)
const createRef = computed(() => (childAllowed.value ? readFormRef(props.field.create, true) : undefined))
/** The one selected value `edit` can load (a key of the spec pattern). */
const editable = computed(() => {
  const key = values.value[0]
  return !multiple.value && values.value.length === 1 && (typeof key === 'string' || typeof key === 'number') && isSafeKey(key) ? key : undefined
})
const editRef = computed(() => (!childAllowed.value || editable.value === undefined ? undefined : readFormRef(props.field.edit, true)))
// Nuxt UI's tags menu counts its hidden inputs as group siblings, so alone it would lose its end corners.
const grouped = computed(() => editRef.value !== undefined || createRef.value !== undefined || clearable.value)
const currentLabel = computed(() => items.value.find((item) => item.value === current.value)?.label)
const dialog = shallowRef<{ request: ModalRequest; edited?: string | number }>()

function openCreate(): void {
  if (createRef.value) {
    dialog.value = { request: { ref: createRef.value, search: lastSearch.value, fill: childFill(createRef.value, props.form, props.values), title: `${t('ui.action.create')}: ${props.label}` } }
  }
}

function openEdit(): void {
  if (editRef.value && editable.value !== undefined) {
    dialog.value = { request: { ref: editRef.value, key: editable.value, fill: childFill(editRef.value, props.form, props.values), title: `${t('ui.action.edit')}: ${currentLabel.value ?? props.label}` }, edited: editable.value }
  }
}

function onSaved(outcome: Extract<SaveOutcome, { type: 'saved' }>): void {
  const edited = dialog.value?.edited
  dialog.value = undefined
  // Options already loaded may miss or mislabel the record: the next open loads afresh.
  resetOptions()
  const model = outcome.model
  if (model === undefined || locked.value) {
    return
  }
  if (edited !== undefined) {
    // The answer's key may differ in JSON type only (`"3"` and `3`): the label goes to the value shown.
    if (String(model.key) === String(edited)) {
      labels[optionKey(edited)] = { value: edited, label: model.label }
    }
    return
  }
  if (!isOptionValue(model.key) || (typeof model.key === 'number' && !Number.isSafeInteger(model.key))) {
    return
  }
  lastSearch.value = ''
  labels[optionKey(model.key)] = { value: model.key, label: model.label }
  if (multiple.value) {
    const present = values.value.some((value) => String(value) === String(model.key))
    emit('update', props.field.name, present ? values.value : [...values.value, model.key])
    return
  }
  emit('update', props.field.name, model.key)
}

function onClear(): void {
  emit('update', props.field.name, multiple.value ? [] : null)
}

onBeforeUnmount(() => {
  controller?.abort()
  clearTimeout(timer)
})
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UInput
      v-if="masked"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="maskText"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <UFieldGroup
      v-else
      class="w-full"
      data-xk="select-group"
    >
      <component
        :is="tags ? UInputMenu : USelectMenu"
        v-bind="{ ...selectAttrs(field), ...menuProps }"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="current as never"
        :items="items"
        value-key="value"
        label-key="label"
        description-key="description"
        :multiple="multiple"
        :ignore-filter="true"
        :loading="loading"
        :placeholder="field.placeholder ?? t('ui.form.select_placeholder')"
        :disabled="field.disabled || field.readonly"
        :required="field.required"
        :name="field.name"
        :aria-invalid="invalid || undefined"
        :class="['min-w-0 flex-1', tags && !grouped ? 'rounded-e-md!' : undefined]"
        :data-xk-async-select="field.name"
        @update:open="onOpen"
        @update:search-term="onSearchTerm"
        @update:model-value="onUpdate"
      >
        <template #item-label="{ item }">
          <span
            v-if="field.tree === true"
            class="flex min-w-0 items-center gap-1.5"
            :style="item.depth > 0 ? { paddingInlineStart: `${(item.depth - 1) * 1.25}rem` } : undefined"
          >
            <span
              v-if="item.depth > 0"
              class="mb-1.5 size-2.5 shrink-0 rounded-es-sm border-b border-s border-accented"
              aria-hidden="true"
            />
            <span :class="['truncate', item.depth === 0 ? 'font-medium text-highlighted' : undefined]">{{ item.label }}</span>
          </span>
          <template v-else>
            {{ item.label }}
          </template>
        </template>
        <template #empty>
          {{ failed ? (throttled?.message ?? t('ui.state.error')) : t('ui.form.no_options') }}
        </template>
        <template
          v-if="hasMore"
          #content-bottom
        >
          <p
            v-if="moreFailed"
            class="px-2 pt-1 text-xs text-error"
            role="status"
            data-xk="async-select-more-error"
          >
            {{ moreFailed }}
          </p>
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            block
            :loading="loading"
            :disabled="loading"
            data-xk="async-select-more"
            @click="load(true)"
          >
            {{ t('ui.form.load_more') }}
          </UButton>
        </template>
      </component>
      <UButton
        v-if="editRef"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
        :aria-label="`${t('ui.action.edit')}: ${currentLabel ?? label}`"
        data-xk="async-select-edit"
        @click="openEdit"
      />
      <UButton
        v-if="createRef"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        :aria-label="`${t('ui.action.create')}: ${label}`"
        data-xk="async-select-create"
        @click="openCreate"
      />
      <UButton
        v-if="clearable"
        icon="i-lucide-x"
        color="neutral"
        variant="outline"
        :aria-label="t('ui.action.clear')"
        data-xk="select-clear"
        @click="onClear"
      />
    </UFieldGroup>
  </FieldShell>
  <ModalCommandDialog
    v-if="dialog"
    :request="dialog.request"
    nested
    @saved="onSaved"
    @close="dialog = undefined"
  />
</template>
