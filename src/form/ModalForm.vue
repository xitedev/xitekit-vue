<script setup lang="ts">
import { submitIcon } from '../icons/defaults'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, ref, toRef } from 'vue'
import { useXitekitI18n } from '../context'
import type { Form } from '../spec'
import FormBody from './FormBody.vue'
import { submitLabel, type SaveOutcome } from './model'
import { useSchemaForm } from './useSchemaForm'

/**
 * The form of a modal command (D59), loaded and valid: the fields, then
 * cancel and save. Saves with the JSON form protocol; a 422 or 409 keeps it
 * open (a 409 offers to load the form again), a save is handed up.
 */
const props = defineProps<{
  form: Form
}>()

const emit = defineEmits<{
  saved: [outcome: Extract<SaveOutcome, { type: 'saved' }>]
  cancel: []
  reload: []
}>()

const { t, translator } = useXitekitI18n()
const schema = toRef(props, 'form')
const noErrors = ref<Record<string, string | string[]>>()
const state = useSchemaForm(schema, noErrors, { onSaved: (outcome) => emit('saved', outcome) })
const canSave = computed(() => props.form.can?.save !== false)
// The values as loaded: the dialog asks before closing a changed form (`confirmDirtyClose`).
const loaded = JSON.stringify(state.values)
const dirty = computed(() => state.uploading.value || JSON.stringify(state.values) !== loaded)

defineExpose({ dirty, processing: state.processing })
</script>

<template>
  <div
    class="space-y-6"
    data-xk="modal-form"
  >
    <FormBody
      :schema="state.schema.value"
      :values="state.values"
      :errors="state.errors.value"
      :processing="state.processing.value"
      :wait="state.wait.value"
      :alert="state.alert.value"
      :actions="false"
      @update="state.update"
      @submit="state.submit"
    />
    <div class="flex w-full justify-end gap-2">
      <UButton
        v-if="state.alert.value?.reload"
        color="neutral"
        variant="outline"
        icon="i-lucide-refresh-cw"
        :label="t('ui.action.refresh')"
        data-xk="modal-reload"
        @click="emit('reload')"
      />
      <UButton
        color="neutral"
        variant="ghost"
        :label="t('ui.action.cancel')"
        :disabled="state.processing.value"
        data-xk="modal-cancel"
        @click="emit('cancel')"
      />
      <UButton
        v-if="canSave"
        type="button"
        :icon="submitIcon(form)"
        :label="state.wait.value > 0 ? t('ui.form.retry_in', { seconds: state.wait.value }) : submitLabel(form, translator)"
        :loading="state.processing.value"
        :aria-disabled="state.wait.value > 0 || undefined"
        data-xk="submit"
        @click="state.submit"
      />
    </div>
  </div>
</template>
