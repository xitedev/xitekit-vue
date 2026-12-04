<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import { computed } from 'vue'
import FieldShell from '../FieldShell.vue'
import { translatableLocales } from '../model'
import type { FieldComponentProps } from '../types'

/**
 * Visible notice for a field the renderer cannot edit: no component is
 * registered for its type, or it is `translatable` and the built-in component
 * for its type is not (its value is `{locale: text}`). It emits nothing, so
 * the value goes back to the server exactly as it came. Errors on `name` and
 * on `name.<locale>` are shown under the notice.
 */
const props = withDefaults(defineProps<FieldComponentProps & {
  reason?: 'unregistered' | 'translatable'
}>(), {
  reason: 'unregistered',
})

const errorKeys = computed(() => [
  props.field.name,
  ...translatableLocales(props.field).map((locale) => `${props.field.name}.${locale}`),
])
const title = computed(() =>
  props.reason === 'translatable'
    ? `xitekit: translatable "${props.field.type}" fields are not supported yet`
    : `xitekit: no component registered for field type "${props.field.type}"`,
)
const description = computed(() =>
  props.reason === 'translatable'
    ? 'The value is sent back unchanged. Register a field component that supports translatable values to edit it.'
    : 'Register one with createXitekit({ registry: defineRegistry({ fields: { ... } }) }).',
)
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :error-keys="errorKeys"
    :errors="errors"
  >
    <UAlert
      color="warning"
      variant="subtle"
      icon="i-lucide-puzzle"
      :title="title"
      :description="description"
      data-xk="unsupported-field"
      :data-xk-field-type="field.type"
      :data-xk-reason="reason"
    />
  </FieldShell>
</template>
