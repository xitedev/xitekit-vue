<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UForm from '@nuxt/ui/components/Form.vue'
import { computed, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { isDevBuild } from '../dev'
import { resolveField } from '../registry'
import { isMasked } from '../security/masked'
import type { Field, Form, NormalizedErrors } from '../spec'
import { isBuiltInField } from './fields/builtin'
import TranslatableField from './fields/TranslatableField.vue'
import UnsupportedField from './fields/UnsupportedField.vue'
import { fieldLabel, isRendered, submitLabel, supportsTranslatable, translatableLocales, unlabelledPresetFields, unshownErrorMessages } from './model'
import { waitsForDependencies } from './resolve'
import type { FormAlert } from './useSchemaForm'

const props = withDefaults(defineProps<{
  schema: Form
  values: Record<string, unknown>
  errors: NormalizedErrors
  processing: boolean
  alert?: FormAlert
  /** Render the submit button (dialogs put it in their footer instead). */
  actions?: boolean
}>(), {
  alert: undefined,
  actions: true,
})

const emit = defineEmits<{
  update: [name: string, value: unknown]
  submit: []
}>()

const { registry } = useXitekit()
const { t, translator } = useXitekitI18n()

// Tailwind needs literal class names.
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

const readonly = computed(() => props.schema.can?.save === false)

const fields = computed(() =>
  props.schema.fields.filter(isRendered).map((field: Field) => {
    const registered = resolveField(registry, field.type)
    const builtIn = isBuiltInField(registered)
    // The built-in text, textarea, rich_text and markdown components edit a translatable value
    // (`{locale: text}`) one locale at a time. Other built-in components edit
    // plain values only: their translatable fields are shown as unsupported
    // and sent back untouched, as is a translatable value that is not an
    // object, instead of an input whose first keystroke replaces it.
    const translatable = builtIn && translatableLocales(field).length > 0
    const value = props.values[field.name]
    const editable = translatable && supportsTranslatable(field) && (value === undefined || value === null || (typeof value === 'object' && !Array.isArray(value)))
    const reason = registered === undefined
      ? 'unregistered'
      : translatable && !editable ? 'translatable' : undefined
    // Without `can.save` nothing can be saved, so nothing is editable
    // either. A masked field is readonly (spec `masked`), whatever the
    // component: a toggle that is silently not saved is worse than none.
    // A field that waits for its dependencies (`disableUntilDependenciesSet`)
    // is disabled until each of them has a value.
    let shown: Field = readonly.value || isMasked(field.masked) ? ({ ...field, readonly: true } as Field) : field
    if (waitsForDependencies(field, props.values)) {
      shown = { ...shown, disabled: true } as Field
    }
    return {
      field: shown,
      component: reason ? UnsupportedField : editable ? TranslatableField : registered!,
      extra: reason ? { reason } : editable ? { inner: registered } : {},
      rendering: reason ? 'unsupported' as const : builtIn ? 'builtin' as const : 'host' as const,
      label: fieldLabel(field, translator.value),
      span: SPANS[field.size ?? 12] ?? SPANS[12],
    }
  }),
)
const submitText = computed(() => submitLabel(props.schema, translator.value))

// D29: an application field on a preset form without `label` and without a
// dictionary row is labelled with its humanized name; development builds
// say so, once per form and set of names (the page still renders).
const unlabelled = computed(() => unlabelledPresetFields(props.schema, translator.value).join('\u0000'))
watch(
  unlabelled,
  (joined) => {
    if (joined !== '' && isDevBuild()) {
      const names = joined.split('\u0000').map((name) => JSON.stringify(name)).join(', ')
      console.warn(
        `xitekit: preset form ${JSON.stringify(String(props.schema.id))} has field(s) ${names} without \`label\` ` +
          `and without a dictionary row (auth.field.<name>, ui.password.*); labelled with the field name (D29).`,
      )
    }
  },
  { immediate: true },
)

// Errors no rendered field shows (a hidden `token` input, a field the server
// hid, `values.email`, an unknown key) would otherwise vanish: the form would
// just look reset. Their messages go into the form alert, as escaped text.
const unshown = computed(() => unshownErrorMessages(fields.value, props.errors))
const alerts = computed<(FormAlert & { messages?: string[] })[]>(() => {
  const messages = unshown.value
  if (messages.length === 0) {
    return props.alert ? [props.alert] : []
  }
  if (props.alert?.color === 'error') {
    return [{ ...props.alert, messages }]
  }
  // A warning (conflict, saved but not redirected) stays as it is.
  return [...(props.alert ? [props.alert] : []), { color: 'error', title: t('ui.state.error'), messages }]
})
</script>

<template>
  <UForm
    :id="`xk-form-${schema.id}`"
    :state="values"
    :validate-on="[]"
    class="space-y-6"
    :data-xk-form="schema.id"
    @submit="emit('submit')"
  >
    <UAlert
      v-for="(entry, index) in alerts"
      :key="index"
      :color="entry.color"
      variant="subtle"
      :title="entry.title"
      :description="entry.description"
      role="alert"
      data-xk="form-alert"
      :data-xk-level="entry.color"
    >
      <template
        v-if="entry.messages"
        #description
      >
        <p v-if="entry.description">
          {{ entry.description }}
        </p>
        <ul
          class="list-disc ps-4"
          data-xk="form-alert-messages"
        >
          <li
            v-for="message in entry.messages"
            :key="message"
          >
            {{ message }}
          </li>
        </ul>
      </template>
    </UAlert>
    <div class="grid grid-cols-12 gap-4">
      <div
        v-for="entry in fields"
        :key="entry.field.name"
        :class="['col-span-12', entry.span]"
      >
        <component
          :is="entry.component"
          :field="entry.field"
          :values="values"
          :label="entry.label"
          :errors="errors"
          :form="schema"
          v-bind="entry.extra"
          @update="(name: string, value: unknown) => emit('update', name, value)"
        />
      </div>
    </div>
    <div
      v-if="actions && !readonly"
      class="flex justify-end"
    >
      <UButton
        type="submit"
        :label="submitText"
        :icon="schema.submit?.icon"
        :loading="processing"
        :block="schema.preset !== undefined"
        data-xk="submit"
      />
    </div>
  </UForm>
</template>
