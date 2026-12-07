<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import InlineText from '../components/InlineText.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { isMasked } from '../security/masked'
import type { Field } from '../spec'

/**
 * Label, help and server error around one field input. Help is inline text
 * (§8.2): `<b>`, `<i>` and safe `<a href>`, everything else escaped.
 */
const props = defineProps<{
  field: Field
  label?: string
  /**
   * Error keys shown on this field (default: `field.name`). The first message
   * of each key is shown; a nested key (`title.uk` on the field `title`) is
   * prefixed with its last part (`uk: ...`).
   */
  errorKeys?: readonly string[]
  /** A prefix for a nested key's messages in place of its last part (a tag's label for `tags.1`). */
  errorLabels?: Readonly<Record<string, string>>
  errors: Readonly<Record<string, readonly string[]>>
  /** Short text beside the label, read with the input (the characters left). */
  hint?: string
}>()
const { t } = useXitekitI18n()
// Field types without a native control that carries `required` (editors,
// lists, uploads, custom components): screen readers hear it from the label.
const NO_NATIVE_REQUIRED = new Set(['file', 'media_gallery', 'rich_text', 'markdown', 'key_value', 'text_list', 'component'])
// A masked value is a mask: said in words to screen readers. Required is
// announced by the input's own `required` where it has one.
const spoken = computed(() => [
  ...(props.field.required === true && NO_NATIVE_REQUIRED.has(props.field.type) ? [t('ui.form.required')] : []),
  ...(isMasked(props.field.masked) ? [t('ui.a11y.masked_value')] : []),
])

const error = computed(() => {
  const messages: string[] = []
  for (const key of props.errorKeys ?? [props.field.name]) {
    const message = props.errors[key]?.[0]
    if (!message) {
      continue
    }
    const nested = key.startsWith(`${props.field.name}.`)
    const prefix = nested ? `${props.errorLabels?.[key] ?? key.slice(props.field.name.length + 1)}: ` : ''
    if (!messages.includes(prefix + message)) {
      messages.push(prefix + message)
    }
  }
  return messages.length > 0 ? messages.join(' ') : undefined
})
const motion = useMotion()
</script>

<template>
  <UFormField
    :name="field.name"
    :label="label"
    :help="field.help ?? undefined"
    :hint="hint"
    :required="field.required"
    :error="error"
    :class="field.class"
    :ui="{ error: motion(MOTION.rise) }"
    :data-xk-field="field.name"
  >
    <template
      v-if="label && spoken.length > 0"
      #label
    >
      {{ label }}<span
        class="sr-only"
        data-xk="field-spoken"
      > ({{ spoken.join(', ') }})</span>
    </template>
    <template
      v-if="field.help"
      #help
    >
      <InlineText :text="field.help" />
    </template>
    <slot :invalid="error !== undefined" />
  </UFormField>
</template>
