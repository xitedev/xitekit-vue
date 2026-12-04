<script setup lang="ts">
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed } from 'vue'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type RadioFieldSpec = Extract<Field, { type: 'radio' }>

const props = defineProps<FieldComponentProps<RadioFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

const items = computed(() =>
  props.field.options.map((option) => ({
    label: option.label,
    value: String(option.value),
    description: option.description,
    disabled: option.disabled,
  })),
)
// Radio values travel as their original JSON type; the DOM only has strings.
function original(value: unknown): unknown {
  return props.field.options.find((option) => String(option.value) === value)?.value ?? value
}
const current = computed(() => {
  const value = props.values[props.field.name]
  return value === undefined || value === null ? undefined : String(value)
})
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
  >
    <URadioGroup
      :model-value="current"
      :items="items"
      :name="field.name"
      :orientation="field.inline ? 'horizontal' : 'vertical'"
      :disabled="field.disabled || field.readonly"
      :required="field.required"
      @update:model-value="emit('update', field.name, original($event))"
    />
  </FieldShell>
</template>
