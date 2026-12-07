<script setup lang="ts">
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UCheckboxGroup from '@nuxt/ui/components/CheckboxGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed } from 'vue'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type CheckboxFieldSpec = Extract<Field, { type: 'checkbox' }>

const props = defineProps<FieldComponentProps<CheckboxFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

// D113: a masked value is the server's mask string; nothing of it is read as a choice.
const masked = computed(() => isMasked(props.field.masked))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})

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
    :label="items.length > 0 || masked ? label : undefined"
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
    <UCheckboxGroup
      v-else-if="items.length > 0"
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
