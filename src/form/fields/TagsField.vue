<script setup lang="ts">
import UInput from '@nuxt/ui/components/Input.vue'
import UInputMenu from '@nuxt/ui/components/InputMenu.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { itemErrorKeys } from '../model'
import { itemLimit, nextTags, stringList } from '../stringList'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "tags"` (D60): a set of labels, sent as a string array (`[]` when
 * empty). `suggestions` are offered while typing; a new label is accepted
 * unless `allowCreate` is `false`. Labels are trimmed, empty ones and
 * duplicates dropped, and nothing is added past `maxItems` (or 1000).
 * Errors under `<name>` and `<name>.<index>` show on the field. A masked
 * field shows its mask, readonly. Labels are escaped text.
 */
type TagsFieldSpec = Extract<Field, { type: 'tags' }>

const props = defineProps<FieldComponentProps<TagsFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const current = computed(() => stringList(props.values[props.field.name]))
const masked = computed(() => isMasked(props.field.masked))
const items = computed(() => {
  const suggestions = Array.isArray(props.field.suggestions) ? props.field.suggestions.filter((item) => typeof item === 'string' && item !== '') : []
  return [...new Set([...suggestions, ...current.value])]
})
const full = computed(() => current.value.length >= itemLimit(props.field))
// `always`: a typed label that only contains a suggestion ("vi" for "vip") is still offered as new (D60 compares exactly).
const createItem = computed(() => (props.field.allowCreate !== false && !full.value ? 'always' : false))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : current.value.join(', ')
})
const errorKeys = computed(() => itemErrorKeys(props.field.name, props.errors))
// `tags.<index>` is the index as sent: name the label when the value still has it there.
const errorLabels = computed(() =>
  Object.fromEntries(errorKeys.value.slice(1).map((key) => [key, current.value[Number(key.slice(props.field.name.length + 1))] ?? key.slice(props.field.name.length + 1)])),
)

function onUpdate(value: unknown): void {
  emit('update', props.field.name, nextTags(props.field, current.value, Array.isArray(value) ? value : []))
}

function onCreate(item: string): void {
  onUpdate([...current.value, item])
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="errorKeys"
    :error-labels="errorLabels"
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
    <UInputMenu
      v-else
      :id="`xk-${form.id}-${field.name}`"
      :model-value="current"
      :items="items"
      multiple
      :create-item="createItem"
      open-on-click
      :placeholder="field.placeholder ?? undefined"
      :disabled="field.disabled || field.readonly"
      :required="field.required"
      :name="field.name"
      :aria-invalid="invalid || undefined"
      class="w-full"
      :data-xk-tags="field.name"
      @update:model-value="onUpdate"
      @create="onCreate"
    >
      <template #empty>
        {{ t('ui.form.no_options') }}
      </template>
    </UInputMenu>
  </FieldShell>
</template>
