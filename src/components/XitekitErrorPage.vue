<script setup lang="ts">
import UError from '@nuxt/ui/components/Error.vue'
import { computed } from 'vue'
import { readSharedProps } from '../spec'
import ErrorMessage from './ErrorMessage.vue'
import XitekitShell from './XitekitShell.vue'

/**
 * Inertia page component for HTTP error pages (404, 403, 500, ...).
 * Page props: `status`, optional `message` (the spec error body text) and `xk`.
 */
const props = defineProps<{
  status?: number
  message?: string
  xk?: unknown
  /** Inertia always sends `errors`; declared so it does not fall through. */
  errors?: Record<string, string | string[]>
}>()

const shared = computed(() => readSharedProps(props.xk))
</script>

<template>
  <XitekitShell
    layout="error"
    :shared="shared"
  >
    <ErrorMessage
      v-slot="{ statusMessage, home }"
      :status="props.status ?? 500"
      :message="message"
    >
      <UError
        :error="{ statusCode: props.status ?? 500, statusMessage, message: message ?? '' }"
        :clear="{ label: home, to: '/' }"
        redirect="/"
        class="min-h-0"
        data-xk="error-page"
      />
    </ErrorMessage>
  </XitekitShell>
</template>
