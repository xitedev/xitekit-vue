<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { selectAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { selectItems, selectKey, selectKeys, selectOptions, selectValue, selectValues } from '../select'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "select"` (`field.schema.json#/$defs/select`): static `options`, a
 * single value or a list (`multiple`), a search box (`searchable`) and a
 * clear button (`nullable`: single values clear to `null`, lists to `[]`;
 * a real button next to the menu with the `ui.action.clear` label, so it
 * can be reached by keyboard).
 * Values keep their JSON type (`select.ts`). `disabled` and `readonly`
 * disable the menu; a masked field shows its mask as readonly text (it is
 * never sent, FormBody makes it readonly). Labels, descriptions and the
 * placeholder are escaped text; `field.attrs` are bound on the menu's
 * trigger as D63 allows (`selectAttrs`).
 */
type SelectFieldSpec = Extract<Field, { type: 'select' }>

const props = defineProps<FieldComponentProps<SelectFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const options = computed(() => selectOptions(props.field.options))
const items = computed(() => selectItems(options.value))
const multiple = computed(() => props.field.multiple === true)
const masked = computed(() => isMasked(props.field.masked))
const current = computed(() => {
  const value = props.values[props.field.name]
  return multiple.value ? selectKeys(options.value, value) : selectKey(options.value, value)
})
const clearable = computed(() => {
  if (props.field.nullable !== true || props.field.disabled === true || props.field.readonly === true) {
    return false
  }
  const value = current.value
  return Array.isArray(value) ? value.length > 0 : value !== undefined
})
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
})

function onUpdate(value: unknown): void {
  emit('update', props.field.name, multiple.value ? selectValues(options.value, value) : selectValue(options.value, value))
}

function onClear(): void {
  emit('update', props.field.name, multiple.value ? [] : null)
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
    <UFieldGroup
      v-else
      class="w-full"
      data-xk="select-group"
    >
      <USelectMenu
        v-bind="selectAttrs(field)"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="current as never"
        :items="items"
        value-key="value"
        label-key="label"
        description-key="description"
        :multiple="multiple"
        :search-input="field.searchable === true ? { placeholder: t('ui.search.placeholder') } : false"
        :placeholder="field.placeholder ?? t('ui.form.select_placeholder')"
        :disabled="field.disabled || field.readonly"
        :required="field.required"
        :name="field.name"
        :aria-invalid="invalid || undefined"
        class="min-w-0 flex-1"
        :data-xk-select="field.name"
        @update:model-value="onUpdate"
      >
        <template #empty>
          {{ t('ui.form.no_options') }}
        </template>
      </USelectMenu>
      <UButton
        v-if="clearable"
        icon="i-lucide-x"
        color="neutral"
        variant="outline"
        :aria-label="t('ui.action.clear')"
        data-xk="select-clear"
        @click="onClear"
      />
    </UFieldGroup>
  </FieldShell>
</template>
