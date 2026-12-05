<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { selectAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field, Option } from '../../spec'
import { currentValues, keyValue, loadFieldOptions, minInput, optionKey, pageLimit, readFieldOptions } from '../asyncSelect'
import FieldShell from '../FieldShell.vue'
import { dependencies } from '../resolve'
import { readFormRef, type ModalRequest } from '../modal'
import ModalCommandDialog from '../ModalCommandDialog.vue'
import type { SaveOutcome } from '../model'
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
const cursor = ref<string>()
const loading = ref(false)
const failed = ref(false)
/** A 429 (D50): the server's message, shown as escaped text, and no new request before `notBefore`. */
const throttled = ref<{ message?: string; notBefore: number }>()
const term = ref('')
let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined

const values = computed(() => currentValues(props.values[props.field.name], multiple.value))
/** The values of the fields this one depends on (`dependsOn`): sent with every options request. */
const dependencyValues = computed(() => Object.fromEntries(dependencies(props.field).map((name) => [name, props.values[name]])))
// Options loaded for other dependency values are stale: the next open loads afresh.
watch(
  () => JSON.stringify(dependencyValues.value),
  () => {
    controller?.abort()
    loading.value = false
    loaded.value = undefined
    hasMore.value = false
    cursor.value = undefined
  },
)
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

const clearable = computed(() => props.field.nullable === true && props.field.disabled !== true && props.field.readonly !== true && values.value.length > 0)
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
})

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
  const request = new AbortController()
  controller = request
  loading.value = true
  try {
    const result = await loadFieldOptions(
      props.form.endpoint,
      props.field.source?.options,
      { search: term.value.trim(), limit: pageLimit(props.field.limit), cursor: more ? cursor.value : undefined, values: dependencyValues.value },
      { signal: request.signal },
    )
    if (request.signal.aborted) {
      return
    }
    loading.value = false
    throttled.value = result.state === 'throttled' ? { message: result.message, notBefore: result.notBefore } : undefined
    if (result.state === 'ready') {
      failed.value = false
      for (const option of result.items) {
        labels[optionKey(option.value)] = option
      }
      loaded.value = more ? [...(loaded.value ?? []), ...result.items] : result.items
      hasMore.value = result.hasMore && result.cursor !== undefined
      cursor.value = result.cursor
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
  term.value = next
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
const createRef = computed(() => (locked.value ? undefined : readFormRef(props.field.create)))
const editRef = computed(() => (locked.value || multiple.value || values.value.length !== 1 ? undefined : readFormRef(props.field.edit)))
const dialog = shallowRef<{ request: ModalRequest; editing: boolean }>()

function openCreate(): void {
  if (createRef.value) {
    dialog.value = { request: { ref: createRef.value, search: term.value, title: t('ui.action.create') }, editing: false }
  }
}

function openEdit(): void {
  const key = values.value[0]
  if (editRef.value && (typeof key === 'string' || typeof key === 'number')) {
    dialog.value = { request: { ref: editRef.value, key, title: t('ui.action.edit') }, editing: true }
  }
}

function onSaved(outcome: Extract<SaveOutcome, { type: 'saved' }>): void {
  const editing = dialog.value?.editing === true
  dialog.value = undefined
  const model = outcome.model
  // Options already loaded may miss or mislabel the record: the next open loads afresh.
  loaded.value = undefined
  if (model === undefined) {
    return
  }
  labels[optionKey(model.key)] = { value: model.key, label: model.label }
  if (editing) {
    return
  }
  if (multiple.value) {
    const keys = values.value.map(optionKey)
    emit('update', props.field.name, keys.includes(optionKey(model.key)) ? values.value : [...values.value, model.key])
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
    <div
      v-else
      class="flex w-full items-center gap-1"
    >
      <USelectMenu
        v-bind="selectAttrs(field)"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="current as never"
        :items="items"
        value-key="value"
        label-key="label"
        description-key="description"
        :multiple="multiple"
        :search-input="searchable ? { placeholder: t('ui.search.placeholder') } : false"
        :ignore-filter="true"
        :loading="loading"
        :placeholder="field.placeholder ?? t('ui.form.select_placeholder')"
        :disabled="field.disabled || field.readonly"
        :required="field.required"
        :name="field.name"
        :aria-invalid="invalid || undefined"
        class="w-full"
        :data-xk-async-select="field.name"
        @update:open="onOpen"
        @update:search-term="onSearchTerm"
        @update:model-value="onUpdate"
      >
        <template #item-label="{ item }">
          <span :style="item.depth > 0 ? { paddingInlineStart: `${item.depth}rem` } : undefined">{{ item.label }}</span>
        </template>
        <template #empty>
          {{ failed ? (throttled?.message ?? t('ui.state.error')) : t('ui.form.no_options') }}
        </template>
        <template
          v-if="hasMore && !loading"
          #content-bottom
        >
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            block
            data-xk="async-select-more"
            @click="load(true)"
          >
            {{ t('ui.form.load_more') }}
          </UButton>
        </template>
      </USelectMenu>
      <UButton
        v-if="editRef"
        icon="i-lucide-pencil"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="`${t('ui.action.edit')}: ${items.find((item) => item.value === current)?.label ?? ''}`"
        data-xk="async-select-edit"
        @click="openEdit"
      />
      <UButton
        v-if="createRef"
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.create')"
        data-xk="async-select-create"
        @click="openCreate"
      />
      <UButton
        v-if="clearable"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.clear')"
        data-xk="select-clear"
        @click="onClear"
      />
    </div>
    <ModalCommandDialog
      v-if="dialog"
      :request="dialog.request"
      nested
      @saved="onSaved"
      @close="dialog = undefined"
    />
  </FieldShell>
</template>
