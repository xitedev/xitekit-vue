<script setup lang="ts">
import UTextarea from '@nuxt/ui/components/Textarea.vue'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type TextareaFieldSpec = Extract<Field, { type: 'textarea' }>

defineProps<FieldComponentProps<TextareaFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UTextarea
      :id="`xk-${form.id}-${field.name}`"
      :model-value="typeof values[field.name] === 'string' ? (values[field.name] as string) : ''"
      :name="field.name"
      :rows="field.rows"
      :placeholder="field.placeholder ?? undefined"
      :required="field.required"
      :disabled="field.disabled"
      :readonly="field.readonly || field.masked || undefined"
      :maxlength="field.maxLength"
      :aria-invalid="invalid || undefined"
      v-bind="field.attrs"
      class="w-full"
      @update:model-value="emit('update', field.name, $event)"
    />
  </FieldShell>
</template>
