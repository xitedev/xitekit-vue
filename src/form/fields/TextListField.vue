<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, nextTick, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import { itemErrorKeys } from '../model'
import { itemLimit, stringList } from '../stringList'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "text_list"` (D60): an ordered list of short texts, sent as a
 * string array as edited (`[]` when empty; duplicates and order kept, the
 * server trims and drops empty items). One input per item with move up,
 * move down (the order is significant) and remove buttons, and an add button (`addLabel`, else `ui.form.add_item`) until
 * `maxItems` (or 1000). An error under `<name>.<index>` shows under that
 * item (its input marked invalid); one under `<name>`, or for an index the
 * list no longer has, on the field. A masked field shows its mask, readonly.
 */
type TextListFieldSpec = Extract<Field, { type: 'text_list' }>

const props = defineProps<FieldComponentProps<TextListFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const items = computed(() => stringList(props.values[props.field.name]))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true || isMasked(props.field.masked))
const masked = computed(() => isMasked(props.field.masked))
const canAdd = computed(() => !locked.value && items.value.length < itemLimit(props.field))
// Errors of indexes the list does not show (an item removed since) stay on the field.
const fieldErrorKeys = computed(() => itemErrorKeys(props.field.name, props.errors).filter((key, at) => at === 0 || Number(key.slice(props.field.name.length + 1)) >= items.value.length))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : items.value.join(', ')
})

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

function move(index: number, by: -1 | 1): void {
  const to = index + by
  if (to < 0 || to >= items.value.length) {
    return
  }
  const next = [...items.value]
  ;[next[index], next[to]] = [next[to], next[index]]
  emit('update', props.field.name, next)
  // Focus follows the moved item, on the same button while it can move further.
  void nextTick(() => {
    const rows = list.value?.querySelectorAll('[data-xk="text-list-item"]')
    const row = rows?.[to]
    const same = row?.querySelector<HTMLButtonElement>(`[data-xk="text-list-move-${by < 0 ? 'up' : 'down'}"]`)
    const other = row?.querySelector<HTMLButtonElement>(`[data-xk="text-list-move-${by < 0 ? 'down' : 'up'}"]`)
    ;(same && !same.disabled ? same : other)?.focus()
  })
}

const list = ref<HTMLElement | null>(null)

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
      ref="list"
      class="w-full space-y-2"
      :data-xk-text-list="field.name"
    >
      <UFormField
        v-for="(item, index) in items"
        :key="index"
        :name="`${field.name}.${index}`"
        :error="itemError(index)"
        data-xk="text-list-item"
      >
        <div class="flex items-center gap-1">
          <UInput
            :id="index === 0 ? `xk-${form.id}-${field.name}` : `xk-${form.id}-${field.name}-${index}`"
            :model-value="item"
            :name="`${field.name}[${index}]`"
            :placeholder="field.placeholder ?? undefined"
            :disabled="field.disabled"
            :readonly="locked || undefined"
            :aria-label="`${label} ${index + 1}`"
            class="w-full"
            @update:model-value="set(index, $event)"
          />
          <template v-if="!locked && items.length > 1">
            <UButton
              icon="i-lucide-arrow-up"
              color="neutral"
              variant="ghost"
              size="sm"
              :disabled="index === 0"
              :aria-label="`${t('ui.table.move_up')}: ${item || index + 1}`"
              data-xk="text-list-move-up"
              @click="move(index, -1)"
            />
            <UButton
              icon="i-lucide-arrow-down"
              color="neutral"
              variant="ghost"
              size="sm"
              :disabled="index === items.length - 1"
              :aria-label="`${t('ui.table.move_down')}: ${item || index + 1}`"
              data-xk="text-list-move-down"
              @click="move(index, 1)"
            />
          </template>
          <UButton
            v-if="!locked"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="`${t('ui.form.remove_item')} ${index + 1}`"
            data-xk="text-list-remove"
            @click="remove(index)"
          />
        </div>
      </UFormField>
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
