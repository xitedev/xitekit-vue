<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { STRING_ITEM_MAX, itemLimit, stringList } from '../stringList'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "text_list"` (D60): an ordered list of short texts, sent as a
 * string array as edited (`[]` when empty; duplicates and order kept, the
 * server trims and drops empty items). One input per item with a remove
 * button, and an add button (`addLabel`, else `ui.form.add_item`) until
 * `maxItems` (or 1000). An error under `<name>.<index>` shows under that
 * item; one under `<name>` on the field.
 */
type TextListFieldSpec = Extract<Field, { type: 'text_list' }>

const props = defineProps<FieldComponentProps<TextListFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const items = computed(() => stringList(props.values[props.field.name]))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true || isMasked(props.field.masked))
const canAdd = computed(() => !locked.value && items.value.length < itemLimit(props.field))

function itemError(index: number): string | undefined {
  return props.errors[`${props.field.name}.${index}`]?.[0] || undefined
}

function set(index: number, value: unknown): void {
  const next = [...items.value]
  next[index] = typeof value === 'string' ? value : ''
  emit('update', props.field.name, next)
}

function remove(index: number): void {
  emit('update', props.field.name, items.value.filter((_, at) => at !== index))
}

function add(): void {
  if (canAdd.value) {
    emit('update', props.field.name, [...items.value, ''])
  }
}
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
  >
    <div
      class="w-full space-y-2"
      :data-xk-text-list="field.name"
    >
      <div
        v-for="(item, index) in items"
        :key="index"
        data-xk="text-list-item"
      >
        <div class="flex items-center gap-1">
          <UInput
            :id="index === 0 ? `xk-${form.id}-${field.name}` : undefined"
            :model-value="item"
            :name="`${field.name}[${index}]`"
            :placeholder="field.placeholder ?? undefined"
            :disabled="field.disabled"
            :readonly="locked || undefined"
            :maxlength="STRING_ITEM_MAX"
            :aria-label="`${label} ${index + 1}`"
            :aria-invalid="itemError(index) !== undefined || undefined"
            class="w-full"
            @update:model-value="set(index, $event)"
          />
          <UButton
            v-if="!locked"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('ui.form.remove_item')"
            data-xk="text-list-remove"
            @click="remove(index)"
          />
        </div>
        <p
          v-if="itemError(index)"
          class="mt-1 text-sm text-error"
          data-xk="text-list-error"
        >
          {{ itemError(index) }}
        </p>
      </div>
      <UButton
        v-if="canAdd"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="field.addLabel || t('ui.form.add_item')"
        data-xk="text-list-add"
        @click="add"
      />
    </div>
  </FieldShell>
</template>
