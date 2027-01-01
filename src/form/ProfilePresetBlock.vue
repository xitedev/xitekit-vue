<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import { computed, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { isDevBuild } from '../dev'
import { isFormSchema, schemaValue, type Form } from '../spec'
import FormRenderer from './FormRenderer.vue'

/**
 * One profile settings block (`profile.mcp`, `profile.sessions`, `profile.twofactor` or `profile.social`) for an
 * application's own page. The form comes from the server exactly as for a xitekit page, and the
 * block posts to the form's own endpoints, so the server keeps every guard. A form of another
 * preset fails closed: an error, nothing that could submit.
 */
const props = defineProps<{
  form: Form
  preset: 'profile.mcp' | 'profile.sessions' | 'profile.twofactor' | 'profile.social'
  errors?: Record<string, string | string[]>
}>()

const { t } = useXitekitI18n()
const matches = computed(() => isFormSchema(props.form) && props.form.preset === props.preset && props.form.mode === 'page')

watch(
  matches,
  (ok) => {
    if (!ok && isDevBuild()) {
      // Development builds only: the application passed the wrong form; nothing is rendered.
      console.warn(
        `xitekit: the ${props.preset} block got ${JSON.stringify(String(schemaValue(props.form, 'preset') ?? schemaValue(props.form, 'kind') ?? 'no form'))}; ` +
          `pass the server's ${props.preset} page form. The block is not rendered.`,
      )
    }
  },
  { immediate: true },
)
</script>

<template>
  <FormRenderer
    v-if="matches"
    :schema="form"
    :errors="errors"
  />
  <UAlert
    v-else
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('ui.state.error')"
    role="alert"
    data-xk="form-invalid"
    data-xk-reason="preset-mismatch"
  />
</template>
