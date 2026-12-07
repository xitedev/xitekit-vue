<script setup lang="ts">
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'
import { computed } from 'vue'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type BooleanFieldSpec = Extract<Field, { type: 'boolean' }>

const props = defineProps<FieldComponentProps<BooleanFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

// D113: a masked value is the server's mask string; nothing of it is read as a choice.
const masked = computed(() => isMasked(props.field.masked))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})
</script>

<template>
  <FieldShell
    :field="field"
    :label="masked ? label : undefined"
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
    <UCheckbox
      v-else-if="field.variant === 'checkbox'"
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
