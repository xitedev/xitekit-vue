<script setup lang="ts">
import { computed } from 'vue'
import { useXitekitI18n } from '../context'

// Renderless: resolves translated texts for an HTTP status inside the shell.
const props = defineProps<{
  status: number
  message?: string
}>()

const { t } = useXitekitI18n()

const statusMessage = computed(() => {
  if (props.status === 404) {
    return t('ui.state.not_found')
  }
  if (props.status === 403) {
    return t('ui.state.forbidden')
  }
  if (props.status === 409) {
    return t('ui.state.conflict')
  }
  return t('ui.state.error')
})
</script>

<template>
  <slot
    :status-message="statusMessage"
    :home="t('ui.action.back')"
  />
</template>
