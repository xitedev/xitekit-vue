<script setup lang="ts">
import InlineText from '../components/InlineText.vue'
import type { ModalOptions } from '../spec'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, reactive, shallowRef, watch } from 'vue'
import { useXitekitI18n } from '../context'
import FormBody from '../form/FormBody.vue'
import { initialValues, isSubmitted, sensitiveNames } from '../form/model'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import type { Form, NormalizedErrors } from '../spec'
import { useLastDefined } from './lastDefined'
import type { BulkCommand } from './protocol'

/**
 * The parameters of a bulk command (`fields`), asked before it runs. The
 * fields render with the form field registry (`FormBody`), in a form of
 * their own that starts empty (password inputs always do); the values of
 * the fields the client sends (`isSubmitted`) go to `submit`. `errors` are
 * the 422 answer of the run: field messages under their fields, the rest in
 * the alert; password inputs are cleared with each answer. Closing the dialog any other way than the run button sends
 * nothing.
 */
const props = defineProps<{
  command?: BulkCommand
  errors: NormalizedErrors
  processing: boolean
  endpoint: string
}>()

const emit = defineEmits<{
  submit: [values: Record<string, unknown>]
  cancel: []
}>()

const { t } = useXitekitI18n()
const shown = useLastDefined(() => props.command)
const open = computed(() => props.command !== undefined)

const form = computed<Form | undefined>(() =>
  shown.value === undefined
    ? undefined
    : ({ $v: 1, kind: 'form', id: `bulk.${shown.value.key}`, endpoint: props.endpoint, fields: shown.value.fields } as unknown as Form),
)
const values = reactive<Record<string, unknown>>({})
const formErrors = shallowRef<NormalizedErrors>({})

watch(
  () => props.command,
  (command) => {
    for (const key of Object.keys(values)) {
      delete values[key]
    }
    if (command !== undefined && form.value !== undefined) {
      Object.assign(values, initialValues(form.value))
    }
  },
  { immediate: true },
)

watch(
  () => props.errors,
  (errors) => {
    formErrors.value = errors
    // A refused run never keeps a password typed into its fields.
    if (form.value !== undefined) {
      for (const name of sensitiveNames(form.value)) {
        if (name in values) {
          values[name] = ''
        }
      }
    }
  },
  { immediate: true },
)

function update(name: string, value: unknown): void {
  values[name] = value
}

function submit(): void {
  if (!form.value || props.processing) {
    return
  }
  const out: Record<string, unknown> = {}
  for (const field of form.value.fields) {
    if (isSubmitted(field) && field.name in values) {
      out[field.name] = values[field.name]
    }
  }
  emit('submit', out)
}

function onOpen(value: boolean): void {
  if (!value) {
    emit('cancel')
  }
}
// `size` (1–12 grid columns) as a dialog width; `lg` without one.
const WIDTHS: NonNullable<ModalOptions['maxWidth']>[] = ['sm', 'sm', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl']

function dialogWidth(size: number | undefined): NonNullable<ModalOptions['maxWidth']> {
  return size === undefined ? 'lg' : (WIDTHS[size - 1] ?? 'lg')
}
</script>

<template>
  <XitekitDialog
    :open="open"
    :title="shown?.title"
    :options="{ maxWidth: dialogWidth(shown?.size) }"
    @update:open="onOpen"
  >
    <div data-xk="bulk-fields">
      <p
        v-if="shown?.description"
        class="mb-4 text-sm text-muted"
        data-xk="bulk-description"
      >
        <InlineText :text="shown.description" />
      </p>
      <FormBody
        v-if="form"
        :schema="form"
        :values="values"
        :errors="formErrors"
        :processing="processing"
        :actions="false"
        @update="update"
        @submit="submit"
      />
    </div>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          :label="t('ui.action.cancel')"
          color="neutral"
          variant="outline"
          data-xk="bulk-fields-cancel"
          @click="emit('cancel')"
        />
        <UButton
          :label="shown?.title ?? t('ui.action.submit')"
          :icon="shown?.icon"
          :loading="processing"
          data-xk="bulk-fields-submit"
          @click="submit"
        />
      </div>
    </template>
  </XitekitDialog>
</template>
