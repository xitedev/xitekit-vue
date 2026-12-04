<script setup lang="ts">
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UCheckboxGroup from '@nuxt/ui/components/CheckboxGroup.vue'
import { computed } from 'vue'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type CheckboxFieldSpec = Extract<Field, { type: 'checkbox' }>

const props = defineProps<FieldComponentProps<CheckboxFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

const items = computed(() =>
  (props.field.options ?? []).map((option) => ({
    label: option.label,
    value: String(option.value),
    description: option.description,
    disabled: option.disabled,
  })),
)
// Option values travel as their original JSON type; the DOM only has strings.
const selected = computed(() => {
  const value = props.values[props.field.name]
  return Array.isArray(value) ? value.map((item) => String(item)) : []
})

function original(list: unknown): unknown[] {
  const strings = Array.isArray(list) ? list.map(String) : []
  return props.field.options?.filter((option) => strings.includes(String(option.value))).map((option) => option.value) ?? []
}
</script>

<template>
  <FieldShell
    :field="field"
    :label="items.length > 0 ? label : undefined"
    :errors="errors"
  >
    <UCheckboxGroup
      v-if="items.length > 0"
      :model-value="selected"
      :items="items"
      :name="field.name"
      :disabled="field.disabled || field.readonly"
      @update:model-value="emit('update', field.name, original($event))"
    />
    <UCheckbox
      v-else
      :model-value="values[field.name] === true"
      :name="field.name"
      :label="label"
      :disabled="field.disabled || field.readonly"
      @update:model-value="emit('update', field.name, $event === true)"
    />
  </FieldShell>
</template>
