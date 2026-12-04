<script setup lang="ts">
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type BooleanFieldSpec = Extract<Field, { type: 'boolean' }>

defineProps<FieldComponentProps<BooleanFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
</script>

<template>
  <FieldShell
    :field="field"
    :errors="errors"
  >
    <UCheckbox
      v-if="field.variant === 'checkbox'"
      :model-value="values[field.name] === true"
      :name="field.name"
      :label="label"
      :required="field.required"
      :disabled="field.disabled || field.readonly"
      @update:model-value="emit('update', field.name, $event === true)"
    />
    <USwitch
      v-else
      :model-value="values[field.name] === true"
      :name="field.name"
      :label="label"
      :required="field.required"
      :disabled="field.disabled || field.readonly"
      @update:model-value="emit('update', field.name, $event === true)"
    />
  </FieldShell>
</template>
