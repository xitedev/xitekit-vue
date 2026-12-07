<script setup lang="ts">
import { computed } from 'vue'
import InlineText from '../../components/InlineText.vue'
import type { Field } from '../../spec'
import { isRendered } from '../model'
import { strayNestedErrors, type NestedField } from '../nested'
import type { FieldComponentEmits, FieldComponentProps } from '../types'
import NestedFields from './NestedFields.vue'

/**
 * `type: "group"` (D121): a fieldset of child fields whose value is one
 * object keyed by the child names. Errors use dotted paths
 * (`address.city`); a message on the group itself shows under its legend.
 */
const props = defineProps<FieldComponentProps<Field>>()
const emit = defineEmits<FieldComponentEmits>()

const group = computed(() => props.field as unknown as NestedField)
const value = computed<Record<string, unknown>>(() => {
  const current = props.values[props.field.name]
  return typeof current === 'object' && current !== null && !Array.isArray(current) ? (current as Record<string, unknown>) : {}
})
// Its own message, plus nested ones no child input shows (`lines.0`, a gone row).
const ownError = computed(() => {
  const messages = [...(props.errors[props.field.name] ?? []), ...strayNestedErrors(props.field as unknown as NestedField, props.values[props.field.name], props.errors, isRendered)]
  return messages.length > 0 ? [...new Set(messages)].join(' ') : undefined
})
const errorId = computed(() => `xk-${props.form.id}-${props.field.name}-error`)

function update(child: string, next: unknown): void {
  emit('update', props.field.name, { ...value.value, [child]: next })
}
</script>

<template>
  <fieldset
    class="space-y-3 rounded-lg border border-default p-4"
    :data-xk-field="field.name"
    data-xk-field-type="group"
    :aria-describedby="ownError ? errorId : undefined"
  >
    <legend
      v-if="label"
      class="px-1 text-sm font-medium text-highlighted"
    >
      {{ label }}
    </legend>
    <p
      v-if="field.help"
      class="text-sm text-muted"
    >
      <InlineText :text="field.help" />
    </p>
    <NestedFields
      :fields="group.fields"
      :path="field.name"
      :value="value"
      :errors="errors"
      :form="form"
      :readonly="field.readonly === true"
      :disabled="field.disabled === true"
      @update="update"
    />
    <p
      v-if="ownError"
      :id="errorId"
      class="text-sm text-error"
      data-xk="field-error"
    >
      {{ ownError }}
    </p>
  </fieldset>
</template>
