<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { computed, ref, toRef } from 'vue'
import { usePageHeadingTag, useXitekitI18n } from '../context'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import type { Form } from '../spec'
import AuthLinks from './AuthLinks.vue'
import FormBody from './FormBody.vue'
import { formTitle, submitLabel } from './model'
import { useSchemaForm } from './useSchemaForm'

/**
 * Page component for `kind: "form"`. `mode: "page"` renders the form in a
 * card; `mode: "modal"` renders it in a XitekitDialog (modal or drawer),
 * opened on load, with a button to reopen it.
 */
const props = defineProps<{
  schema: Form
  errors?: Record<string, string | string[]>
}>()

const { t, translator } = useXitekitI18n()
const schema = toRef(props, 'schema')
const form = useSchemaForm(
  schema,
  toRef(props, 'errors'),
)

const title = computed(() => formTitle(props.schema, translator.value))
const description = computed(() => props.schema.description)
const open = ref(true)
const canSave = computed(() => props.schema.can?.save !== false)
const formId = computed(() => `xk-form-${props.schema.id}`)
// Reopens a modal form. Without `can.save` a create form (no `model`) has
// nothing the user can do, so there is no button; an edit form opens a
// read-only view, so the button says "Show", not "Edit".
const openButton = computed(() => {
  if (props.schema.model) {
    return canSave.value
      ? { label: t('ui.action.edit'), icon: 'i-lucide-pencil' }
      : { label: t('ui.action.reveal'), icon: 'i-lucide-eye' }
  }
  return canSave.value ? { label: t('ui.action.create'), icon: 'i-lucide-plus' } : undefined
})
// <h1>, or <h2> when the layout already shows the title as the <h1>.
const headingTag = usePageHeadingTag()
</script>

<template>
  <UCard
    v-if="schema.mode === 'page'"
    :data-xk-mode="schema.mode"
    :data-xk-preset="schema.preset"
  >
    <template
      v-if="title || description"
      #header
    >
      <component
        :is="headingTag"
        v-if="title"
        class="text-lg font-semibold text-highlighted"
      >
        {{ title }}
      </component>
      <p
        v-if="description"
        class="mt-1 text-sm text-muted"
      >
        {{ description }}
      </p>
    </template>
    <FormBody
      :schema="schema"
      :values="form.values"
      :errors="form.errors.value"
      :processing="form.processing.value"
      :alert="form.alert.value"
      @update="form.update"
      @submit="form.submit"
    />
    <AuthLinks
      :form="schema"
      class="mt-6"
    />
  </UCard>
  <div
    v-else
    class="space-y-4"
    :data-xk-mode="schema.mode"
  >
    <div class="flex items-center justify-between gap-4">
      <component
        :is="headingTag"
        v-if="title"
        class="text-lg font-semibold text-highlighted"
      >
        {{ title }}
      </component>
      <UButton
        v-if="openButton"
        :label="openButton.label"
        :icon="openButton.icon"
        data-xk="open-dialog"
        @click="open = true"
      />
    </div>
    <XitekitDialog
      v-model:open="open"
      :options="schema.modal"
      :title="title"
      :description="description"
    >
      <FormBody
        :schema="schema"
        :values="form.values"
        :errors="form.errors.value"
        :processing="form.processing.value"
        :alert="form.alert.value"
        :actions="false"
        @update="form.update"
        @submit="form.submit"
      />
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('ui.action.cancel')"
            @click="open = false"
          />
          <UButton
            v-if="canSave"
            type="submit"
            :form="formId"
            :label="submitLabel(schema, translator)"
            :loading="form.processing.value"
            data-xk="submit"
          />
        </div>
      </template>
    </XitekitDialog>
  </div>
</template>
