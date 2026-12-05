<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import { translatableLocales } from '../model'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * A `translatable` text, textarea, rich_text or markdown field (§4.1): its value is
 * `{locale: text}`, one input per locale of `translatable`, in that order,
 * each rendered by the field type's own component under the name
 * `name.<locale>`, so the server's `name.<locale>` errors show on that
 * input. An error on `name` itself shows below them. A change emits the
 * whole object with that locale replaced; locales the field does not list
 * are kept as they came. A locale without a text starts empty.
 */
const props = defineProps<FieldComponentProps & {
  /** The component of the field's type (TextField, TextareaField, RichTextField, MarkdownField). */
  inner: Component
}>()
const emit = defineEmits<FieldComponentEmits>()

const locales = computed(() => translatableLocales(props.field))
const texts = computed<Record<string, unknown>>(() => {
  const value = props.values[props.field.name]
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
})

// One stable field object per locale: an editor reconfigures when its field changes.
const localeFields = computed<Record<string, Field>>(() =>
  Object.fromEntries(locales.value.map((locale) => [locale, { ...props.field, name: `${props.field.name}.${locale}`, translatable: null, help: undefined } as Field])),
)

function localeValues(locale: string): Record<string, unknown> {
  const text = texts.value[locale]
  return { [`${props.field.name}.${locale}`]: typeof text === 'string' ? text : '' }
}

function onUpdate(locale: string, value: unknown): void {
  emit('update', props.field.name, { ...texts.value, [locale]: typeof value === 'string' ? value : '' })
}
</script>

<template>
  <div
    class="space-y-3"
    :data-xk-translatable="field.name"
  >
    <component
      :is="inner"
      v-for="locale in locales"
      :key="locale"
      :field="localeFields[locale]"
      :values="localeValues(locale)"
      :label="`${label} (${locale.toUpperCase()})`"
      :errors="errors"
      :form="form"
      @update="(_name: string, value: unknown) => onUpdate(locale, value)"
    />
    <FieldShell
      :field="field"
      :errors="errors"
    />
  </div>
</template>
