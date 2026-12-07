<script setup lang="ts">
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { statusMessageKey } from './errorStatus'

// Renderless: resolves translated texts for an HTTP status inside the shell.
const props = defineProps<{
  status: number
  message?: string
}>()

const { t } = useXitekitI18n()

const statusMessage = computed(() => t(statusMessageKey(props.status)))
</script>

<template>
  <slot :status-message="statusMessage" />
</template>
