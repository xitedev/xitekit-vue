<script setup lang="ts">
import UInput from '@nuxt/ui/components/Input.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import { computed } from 'vue'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type RadioFieldSpec = Extract<Field, { type: 'radio' }>

const props = defineProps<FieldComponentProps<RadioFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

// D113: a masked value is the server's mask string; nothing of it is read as a choice.
const masked = computed(() => isMasked(props.field.masked))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})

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
    <UInput
      v-if="masked"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="maskText"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <URadioGroup
      v-else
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
