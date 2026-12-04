<script setup lang="ts">
import UTextarea from '@nuxt/ui/components/Textarea.vue'
import { computed } from 'vue'
import type { Field } from '../../spec'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type TextareaFieldSpec = Extract<Field, { type: 'textarea' }>

const props = defineProps<FieldComponentProps<TextareaFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

// Allowlisted server attrs (`fieldAttrs`), never a UTextarea prop, none on
// a masked field. Bound before the explicit bindings so those win.
const extraAttrs = computed(() => fieldAttrs(props.field))
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UTextarea
      v-bind="extraAttrs"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="typeof values[field.name] === 'string' ? (values[field.name] as string) : ''"
      :name="field.name"
      :rows="field.rows"
      :placeholder="field.placeholder ?? undefined"
      :required="field.required"
      :disabled="field.disabled"
      :readonly="field.readonly || isMasked(field.masked) || undefined"
      :maxlength="field.maxLength"
      :aria-invalid="invalid || undefined"
      class="w-full"
      @update:model-value="emit('update', field.name, $event)"
    />
  </FieldShell>
</template>
