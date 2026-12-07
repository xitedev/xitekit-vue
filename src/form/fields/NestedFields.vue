<script setup lang="ts">
import { computed } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { resolveField } from '../../registry'
import type { Field, Form } from '../../spec'
import { fieldLabel, isRendered } from '../model'

/**
 * The children of a group or of one repeater row (D121, D122). Each child is
 * rendered by its own field component under its dotted path (`address.city`,
 * `lines.0.sku`): input ids stay unique and the server's dotted error keys
 * land on the child as they are. `readonly` and `disabled` of the container
 * apply to every child.
 */
const props = defineProps<{
  fields: readonly Field[]
  /** Dotted path of the container value (`address`, `lines.0`). */
  path: string
  value: Readonly<Record<string, unknown>>
  errors: Readonly<Record<string, readonly string[]>>
  form: Form
  readonly?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ update: [child: string, value: unknown] }>()

const { registry } = useXitekit()
const { translator } = useXitekitI18n()

const SPANS: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
  7: 'sm:col-span-7',
  8: 'sm:col-span-8',
  9: 'sm:col-span-9',
  10: 'sm:col-span-10',
  11: 'sm:col-span-11',
  12: 'sm:col-span-12',
}

const children = computed(() =>
  props.fields.filter((child) => isRendered(child)).map((child) => {
    const name = `${props.path}.${child.name}`
    const shown = { ...child, name, ...(props.readonly ? { readonly: true } : {}), ...(props.disabled ? { disabled: true } : {}) } as Field
    return {
      child,
      name,
      field: shown,
      component: resolveField(registry, child.type),
      label: fieldLabel(child, translator.value),
      values: { [name]: props.value[child.name] },
      span: SPANS[child.size ?? 12] ?? SPANS[12],
    }
  }),
)

function update(entry: { child: Field; name: string }, name: string, value: unknown): void {
  if (name === entry.name) {
    emit('update', entry.child.name, value)
  }
}
</script>

<template>
  <div class="grid grid-cols-12 gap-4">
    <div
      v-for="entry in children"
      :key="entry.name"
      :class="['col-span-12', entry.span]"
    >
      <component
        :is="entry.component"
        v-if="entry.component"
        :field="entry.field"
        :values="entry.values"
        :label="entry.label"
        :errors="errors"
        :form="form"
        @update="(name: string, value: unknown) => update(entry, name, value)"
      />
    </div>
  </div>
</template>
