<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import { isTime } from '../temporal'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "time"` (`field.schema.json#/$defs/time`): a native time input.
 * The value is `HH:MM`, or `HH:MM:SS` with `seconds: true`; empty is `null`.
 * A browser that adds or drops seconds is normalized to the field's form.
 * `allowClear` adds a clear button. A value of another shape shows empty and
 * is not rewritten until the user picks a time. A masked field shows its
 * mask, readonly.
 */
type TimeFieldSpec = Extract<Field, { type: 'time' }>

const props = defineProps<FieldComponentProps<TimeFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const seconds = computed(() => props.field.seconds === true)
const masked = computed(() => isMasked(props.field.masked))
const extraAttrs = computed(() => fieldAttrs(props.field))
const invalidText = ref<string>()
watch(
  () => props.values[props.field.name],
  () => {
    invalidText.value = undefined
  },
)

const text = computed(() => {
  if (invalidText.value !== undefined) {
    return invalidText.value
  }
  const value = props.values[props.field.name]
  return isTime(value, seconds.value) ? value : ''
})
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})
const clearable = computed(
  () => props.field.allowClear === true && props.field.disabled !== true && props.field.readonly !== true && text.value !== '',
)

function onInput(value: unknown): void {
  if (value === '' || value === null || value === undefined) {
    emit('update', props.field.name, null)
    return
  }
  const raw = String(value)
  const normalized = seconds.value ? (isTime(raw) ? `${raw}:00` : raw) : isTime(raw, true) ? raw.slice(0, 5) : raw
  if (!isTime(normalized, seconds.value)) {
    invalidText.value = raw
    return
  }
  emit('update', props.field.name, normalized)
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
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
    <div
      v-else
      class="flex w-full items-center gap-1"
    >
      <UInput
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="text"
        :name="field.name"
        type="time"
        :step="seconds ? 1 : 60"
        :placeholder="field.placeholder ?? undefined"
        :disabled="field.disabled"
        :readonly="field.readonly || undefined"
        :required="field.required"
        :aria-invalid="invalid || invalidText !== undefined || undefined"
        class="w-full"
        :ui="clearable ? { trailing: 'pe-1' } : undefined"
        @update:model-value="onInput"
      >
        <template
          v-if="clearable"
          #trailing
        >
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="link"
            size="sm"
            :aria-label="t('ui.action.clear')"
            data-xk="time-clear"
            @click="emit('update', field.name, null)"
          />
        </template>
      </UInput>
    </div>
  </FieldShell>
</template>
