<script setup lang="ts">
import InlineText from '../components/InlineText.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, nextTick, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useXitekitI18n } from '../context'
import FormBody from '../form/FormBody.vue'
import { initialValues, isSubmitted, sensitiveNames } from '../form/model'
import type { Form, NormalizedErrors } from '../spec'
import type { BulkCommand } from './protocol'

/**
 * The parameters of a bulk command (`fields`), asked in the bulk aside
 * before it runs. The fields render with the form field registry
 * (`FormBody`), in a form of their own that starts empty (password inputs
 * always do); the values of the fields the client sends (`isSubmitted`) go
 * to `submit`. `errors` are the 422 answer of the run: field messages under
 * their fields, the rest in the alert; password inputs are cleared with each
 * answer. Leaving the step any other way than the run button sends nothing.
 */
const props = defineProps<{
  command: BulkCommand
  errors: NormalizedErrors
  processing: boolean
  endpoint: string
  /** The run cannot start now (empty selection, another command on its way). */
  blocked?: boolean
}>()

const emit = defineEmits<{
  submit: [values: Record<string, unknown>]
  cancel: []
}>()

const { t } = useXitekitI18n()
const form = computed<Form>(
  () => ({ $v: 1, kind: 'form', id: `bulk.${props.command.key}`, endpoint: props.endpoint, fields: props.command.fields }) as unknown as Form,
)
const values = reactive<Record<string, unknown>>({})
const formErrors = shallowRef<NormalizedErrors>({})

watch(
  () => props.command,
  () => {
    for (const key of Object.keys(values)) {
      delete values[key]
    }
    Object.assign(values, initialValues(form.value))
  },
  { immediate: true },
)

watch(
  () => props.errors,
  (errors) => {
    formErrors.value = errors
    // A refused run never keeps a password typed into its fields.
    for (const name of sensitiveNames(form.value)) {
      if (name in values) {
        values[name] = ''
      }
    }
  },
  { immediate: true },
)

function update(name: string, value: unknown): void {
  values[name] = value
}

const root = ref<HTMLElement>()
// Entering the step moves focus to its first field (or the back button), so the change is announced.
onMounted(() => {
  void nextTick(() => {
    const target = root.value?.querySelector<HTMLElement>('form input:not([type="hidden"]), form textarea, form [contenteditable="true"], form button') ?? root.value?.querySelector<HTMLElement>('[data-xk="bulk-fields-cancel"]')
    target?.focus()
  })
})

function submit(): void {
  if (props.processing || props.blocked) {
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

</script>

<template>
  <div
    ref="root"
    class="space-y-4"
    data-xk="bulk-fields"
  >
    <div class="flex items-center gap-2">
      <UButton
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.back')"
        data-xk="bulk-fields-cancel"
        @click="emit('cancel')"
      />
      <h3 class="truncate font-semibold text-highlighted">
        {{ command.title }}
      </h3>
    </div>
    <p
      v-if="command.description"
      class="text-sm text-muted"
      data-xk="bulk-description"
    >
      <InlineText :text="command.description" />
    </p>
    <FormBody
      :schema="form"
      :values="values"
      :errors="formErrors"
      :processing="processing"
      :actions="false"
      @update="update"
      @submit="submit"
    />
    <div class="flex justify-end gap-2">
      <UButton
        :label="t('ui.action.back')"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      />
      <UButton
        :label="command.title"
        :icon="command.icon"
        :color="command.color ?? 'primary'"
        :loading="processing"
        :disabled="blocked && !processing"
        data-xk="bulk-fields-submit"
        @click="submit"
      />
    </div>
  </div>
</template>
