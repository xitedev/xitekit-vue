<script setup lang="ts">
import UError from '@nuxt/ui/components/Error.vue'
import { computed } from 'vue'
import { readSharedProps } from '../spec'
import ErrorMessage from './ErrorMessage.vue'
import XitekitShell from './XitekitShell.vue'

/**
 * Inertia page component for HTTP error pages (404, 403, 500, ...).
 * Page props: `status`, optional `message` (the spec error body text) and `xk`.
 * The document title comes from the head listener (D125), never from Inertia
 * `<Head>`, whose title would replace the root template's default title.
 */
// Page props other than the declared ones (`old`, `values`, a payload under
// another name) are not part of the contract: never fall through to the DOM.
defineOptions({ inheritAttrs: false })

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
      v-slot="{ statusMessage }"
      :status="props.status ?? 500"
      :message="message"
    >
      <!-- The clear button keeps Nuxt UI's localized "Back to home" label. -->
      <UError
        :error="{ statusCode: props.status ?? 500, statusMessage, message: message ?? '' }"
        :clear="{ to: '/' }"
        redirect="/"
        class="min-h-0"
        data-xk="error-page"
      />
    </ErrorMessage>
  </XitekitShell>
</template>
