<script setup lang="ts">
import UFormField from '@nuxt/ui/components/FormField.vue'
import { computed } from 'vue'
import type { Field } from '../spec'

/**
 * Label, help and server error around one field input. Help is plain text:
 * the restricted inline markup of §8.2 is shown escaped for now.
 */
const props = defineProps<{
  field: Field
  label?: string
  /** Error keys shown on this field, e.g. `password` and `password_confirmation`. */
  errorKeys?: readonly string[]
  errors: Readonly<Record<string, readonly string[]>>
}>()

const error = computed(() => {
  for (const key of props.errorKeys ?? [props.field.name]) {
    const message = props.errors[key]?.[0]
    if (message) {
      return message
    }
  }
  return undefined
})
</script>

<template>
  <UFormField
    :name="field.name"
    :label="label"
    :help="field.help ?? undefined"
    :required="field.required"
    :error="error"
    :class="field.class"
    :data-xk-field="field.name"
  >
    <slot :invalid="error !== undefined" />
  </UFormField>
</template>
