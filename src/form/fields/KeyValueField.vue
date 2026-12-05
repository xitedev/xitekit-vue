<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { keyValueObject, keyValueRows, repeatedKeyRows, sameKeyValue, type KeyValueRow } from '../keyValue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "key_value"`: an object of string keys to string values, edited as
 * rows of a key and a value input (`keyLabel` / `valueLabel`, else
 * `ui.form.key` / `ui.form.value`; `keyPlaceholder`, `valuePlaceholder`),
 * with remove buttons and an add button (`addLabel`, else
 * `ui.form.add_item`). A row without a key is not sent; of repeated keys the
 * last row wins, and the repeated keys are marked invalid. An error under
 * `<name>.<key>` shows under the row with that key; `<name>` and any other
 * nested key on the field. A masked field shows its mask, readonly.
 */
type KeyValueFieldSpec = Extract<Field, { type: 'key_value' }>

const props = defineProps<FieldComponentProps<KeyValueFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true || masked.value)
const rows = ref<KeyValueRow[]>(keyValueRows(props.values[props.field.name]))
const repeated = computed(() => repeatedKeyRows(rows.value))
const keyLabel = computed(() => props.field.keyLabel || t('ui.form.key'))
const valueLabel = computed(() => props.field.valueLabel || t('ui.form.value'))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})

// A value from outside (a resolve patch, a reset) replaces the rows; the
// value the rows themselves produced does not.
watch(
  () => props.values[props.field.name],
  (value) => {
    if (!sameKeyValue(rows.value, value)) {
      rows.value = keyValueRows(value)
    }
  },
)

const prefix = computed(() => `${props.field.name}.`)
const rowKeys = computed(() => new Set(rows.value.map((row) => row.key).filter((key) => key !== '')))
const fieldErrorKeys = computed(() => [
  props.field.name,
  ...Object.keys(props.errors).filter((key) => key.startsWith(prefix.value) && !rowKeys.value.has(key.slice(prefix.value.length))),
])

function rowError(row: KeyValueRow): string | undefined {
  return row.key === '' ? undefined : props.errors[prefix.value + row.key]?.[0] || undefined
}

function commit(next: KeyValueRow[]): void {
  rows.value = next
  emit('update', props.field.name, keyValueObject(next))
}

function set(index: number, part: 'key' | 'value', value: unknown): void {
  commit(rows.value.map((row, at) => (at === index ? { ...row, [part]: typeof value === 'string' ? value : '' } : row)))
}

function remove(index: number): void {
  commit(rows.value.filter((_, at) => at !== index))
}

function add(): void {
  if (!locked.value) {
    rows.value = [...rows.value, { key: '', value: '' }]
  }
}
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="fieldErrorKeys"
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
      class="w-full space-y-2"
      :data-xk-key-value="field.name"
    >
      <div
        v-if="rows.length > 0"
        class="grid grid-cols-[1fr_1fr_auto] gap-2 text-sm font-medium text-muted"
        aria-hidden="true"
      >
        <span>{{ keyLabel }}</span>
        <span>{{ valueLabel }}</span>
        <span class="w-8" />
      </div>
      <UFormField
        v-for="(row, index) in rows"
        :key="index"
        :name="`${field.name}.${row.key}`"
        :error="rowError(row)"
        data-xk="key-value-row"
      >
        <div class="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
          <UInput
            :id="index === 0 ? `xk-${form.id}-${field.name}` : `xk-${form.id}-${field.name}-${index}-key`"
            :model-value="row.key"
            :placeholder="field.keyPlaceholder ?? undefined"
            :disabled="field.disabled"
            :readonly="locked || undefined"
            :aria-label="`${keyLabel} ${index + 1}`"
            :aria-invalid="repeated.has(index) || rowError(row) !== undefined || undefined"
            :data-xk-repeated="repeated.has(index) ? '' : undefined"
            data-xk="key-value-key"
            @update:model-value="set(index, 'key', $event)"
          />
          <UInput
            :model-value="row.value"
            :placeholder="field.valuePlaceholder ?? undefined"
            :disabled="field.disabled"
            :readonly="locked || undefined"
            :aria-label="`${valueLabel} ${index + 1}`"
            data-xk="key-value-value"
            @update:model-value="set(index, 'value', $event)"
          />
          <UButton
            v-if="!locked"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="`${t('ui.form.remove_item')} ${index + 1}`"
            data-xk="key-value-remove"
            @click="remove(index)"
          />
          <span
            v-else
            class="w-8"
          />
        </div>
      </UFormField>
      <UButton
        v-if="!locked"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="field.addLabel || t('ui.form.add_item')"
        data-xk="key-value-add"
        @click="add"
      />
    </div>
  </FieldShell>
</template>
