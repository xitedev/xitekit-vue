<script setup lang="ts">
import { computed } from 'vue'
import { readSharedProps } from '../spec'
import ErrorPageBody from './ErrorPageBody.vue'
import { errorStatus } from './errorStatus'
import XitekitShell from './XitekitShell.vue'

/**
 * Inertia page component for HTTP error pages (401, 403, 404, 419, 429,
 * 500, 503, ...) and the renderer's own offline page (status 0).
 *
 * Page props (D127): `status`, `message` (plain text, shown only for
 * client errors a person can act on; the page also works without it),
 * `retryAfter` (seconds, a countdown before "Try again" on 429 and 503), `reference` (an opaque
 * support reference, shown with a copy button) and `xk`. Nothing else from
 * the server is shown: no exception, trace or request detail. The document
 * title comes from the head listener (D125), never from Inertia `<Head>`.
 */
// Page props other than the declared ones (`old`, `values`, a payload under
// another name) are not part of the contract: never fall through to the DOM.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  status?: number
  message?: string
  retryAfter?: number
  reference?: string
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
    <ErrorPageBody
      :status="errorStatus(props.status)"
      :message="message"
      :retry-after="retryAfter"
      :reference="reference"
      :shared="shared"
    />
  </XitekitShell>
</template>
