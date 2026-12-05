<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, reactive, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import { fromInput, isDate, rangeParts, toInput } from '../temporal'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "datetime"` (`field.schema.json#/$defs/datetime`): a native date
 * input (`YYYY-MM-DD` on the wire), or with `time: true` a
 * `datetime-local` input in the browser's time zone, sent as a canonical
 * UTC instant (`temporal.ts`). `mode: "range"` edits `{from, to}` with two
 * inputs. `min` / `max` (dates) bound the inputs; `allowClear` adds a clear
 * button (the value becomes `null`). The CLDR `format` / `timeFormat`
 * patterns are not applied: the browser shows the date in the user's
 * locale. Text that does not parse is not sent: the last valid value stays
 * and the input says it is invalid. A masked field shows its mask,
 * readonly.
 */
type DateTimeFieldSpec = Extract<Field, { type: 'datetime' }>

const props = defineProps<FieldComponentProps<DateTimeFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const withTime = computed(() => props.field.time === true)
const range = computed(() => props.field.mode === 'range')
const masked = computed(() => isMasked(props.field.masked))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true)
const extraAttrs = computed(() => fieldAttrs(props.field))
const inputType = computed(() => (withTime.value ? 'datetime-local' : 'date'))
const bound = (value: unknown): string | undefined => (isDate(value) ? (withTime.value ? `${value}T00:00` : value) : undefined)

/** Text in each input that did not parse (kept on screen, not sent). */
const invalidText = reactive<{ single?: string; from?: string; to?: string }>({})
watch(
  () => props.values[props.field.name],
  () => {
    delete invalidText.single
    delete invalidText.from
    delete invalidText.to
  },
)

const single = computed(() => invalidText.single ?? toInput(props.values[props.field.name], withTime.value))
const parts = computed(() => rangeParts(props.values[props.field.name]))
const from = computed(() => invalidText.from ?? toInput(parts.value.from, withTime.value))
const to = computed(() => invalidText.to ?? toInput(parts.value.to, withTime.value))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})

const hasValue = computed(() => {
  const value = props.values[props.field.name]
  return range.value ? parts.value.from != null || parts.value.to != null : value !== null && value !== undefined && value !== ''
})
const clearable = computed(() => props.field.allowClear === true && !locked.value && hasValue.value)

function onSingle(text: unknown): void {
  const value = fromInput(text, withTime.value)
  if (value === undefined) {
    invalidText.single = String(text)
    return
  }
  emit('update', props.field.name, value)
}

function onRange(side: 'from' | 'to', text: unknown): void {
  const value = fromInput(text, withTime.value)
  if (value === undefined) {
    invalidText[side] = String(text)
    return
  }
  const next: Record<string, unknown> = {}
  const other = side === 'from' ? 'to' : 'from'
  const otherValue = fromInput(other === 'from' ? from.value : to.value, withTime.value)
  if (value !== null) {
    next[side] = value
  }
  if (otherValue !== null && otherValue !== undefined) {
    next[other] = otherValue
  }
  emit('update', props.field.name, Object.keys(next).length === 0 ? null : next)
}

function onClear(): void {
  emit('update', props.field.name, null)
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="range ? [field.name, `${field.name}.from`, `${field.name}.to`] : undefined"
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
      class="flex w-full flex-wrap items-center gap-2"
      :data-xk-datetime="field.name"
    >
      <template v-if="range">
        <UInput
          v-bind="extraAttrs"
          :id="`xk-${form.id}-${field.name}`"
          :model-value="from"
          :name="`${field.name}[from]`"
          :type="inputType"
          :min="bound(field.min)"
          :max="bound(field.max)"
          :disabled="field.disabled"
          :readonly="field.readonly || undefined"
          :required="field.required"
          :aria-label="`${label}: ${t('ui.filter.from')}`"
          :aria-invalid="invalid || invalidText.from !== undefined || undefined"
          class="min-w-40 flex-1"
          data-xk-range="from"
          @update:model-value="onRange('from', $event)"
        />
        <UInput
          :model-value="to"
          :name="`${field.name}[to]`"
          :type="inputType"
          :min="bound(field.min)"
          :max="bound(field.max)"
          :disabled="field.disabled"
          :readonly="field.readonly || undefined"
          :aria-label="`${label}: ${t('ui.filter.to')}`"
          :aria-invalid="invalid || invalidText.to !== undefined || undefined"
          class="min-w-40 flex-1"
          data-xk-range="to"
          @update:model-value="onRange('to', $event)"
        />
      </template>
      <UInput
        v-else
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="single"
        :name="field.name"
        :type="inputType"
        :min="bound(field.min)"
        :max="bound(field.max)"
        :step="withTime ? 1 : undefined"
        :placeholder="field.placeholder ?? undefined"
        :disabled="field.disabled"
        :readonly="field.readonly || undefined"
        :required="field.required"
        :aria-invalid="invalid || invalidText.single !== undefined || undefined"
        class="w-full"
        @update:model-value="onSingle"
      />
      <UButton
        v-if="clearable"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.clear')"
        data-xk="datetime-clear"
        @click="onClear"
      />
    </div>
  </FieldShell>
</template>
