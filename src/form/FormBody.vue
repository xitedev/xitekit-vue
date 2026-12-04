<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UForm from '@nuxt/ui/components/Form.vue'
import { computed } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { resolveField } from '../registry'
import type { Field, Form, NormalizedErrors } from '../spec'
import { isBuiltInField } from './fields/builtin'
import UnsupportedField from './fields/UnsupportedField.vue'
import { fieldLabel, isRendered, submitLabel, translatableLocales } from './model'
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
const { translator } = useXitekitI18n()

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
    // The built-in components edit plain values only. A translatable value is
    // `{locale: text}`: shown as unsupported and sent back untouched, instead
    // of an empty input whose first keystroke replaces the object by a string.
    const reason = registered === undefined
      ? 'unregistered'
      : builtIn && translatableLocales(field).length > 0 ? 'translatable' : undefined
    return {
      // Without `can.save` nothing can be saved, so nothing is editable
      // either. A masked field is readonly (spec `masked`), whatever the
      // component: a toggle that is silently not saved is worse than none.
      field: readonly.value || field.masked === true ? ({ ...field, readonly: true } as Field) : field,
      component: reason ? UnsupportedField : registered!,
      extra: reason ? { reason } : {},
      label: fieldLabel(field, translator.value),
      span: SPANS[field.size ?? 12] ?? SPANS[12],
    }
  }),
)
const submitText = computed(() => submitLabel(props.schema, translator.value))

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
      v-if="alert"
      :color="alert.color"
      variant="subtle"
      :title="alert.title"
      :description="alert.description"
      role="alert"
      data-xk="form-alert"
      :data-xk-level="alert.color"
    />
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
