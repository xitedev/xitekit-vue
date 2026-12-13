<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import type { CreatedSecret } from './model'

/**
 * A secret created by a save, shown once (D74, docs/security.md §5): its
 * label, the value as selectable text (never a form control, kept out of
 * session-replay tools), a copy button and `ui.secret.notice`. Only the
 * close button closes it (no Escape, no click outside); the parent drops
 * the value on `close`.
 */
const props = defineProps<{
  secret?: CreatedSecret
  /** The warning above the value; `ui.secret.notice` by default (D242: `auth.profile.mcp.secret_once`). */
  notice?: string
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useXitekitI18n()
const open = ref(props.secret !== undefined)
const copied = ref(false)

watch(
  () => props.secret,
  (secret) => {
    open.value = secret !== undefined
    copied.value = false
  },
)

// Only the close button closes it: Escape or a click outside reopens it at once.
let explicit = false
watch(open, (value) => {
  if (value || props.secret === undefined) {
    return
  }
  if (!explicit) {
    open.value = true
    return
  }
  explicit = false
  emit('close')
})

function close(): void {
  explicit = true
  open.value = false
}

async function copy(): Promise<void> {
  if (props.secret === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(props.secret.value)
    copied.value = true
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <XitekitDialog
    v-model:open="open"
    :options="{ closeOnEscape: false, closeOnClickAway: false }"
    :dismissible="false"
    :close="false"
    :title="secret?.label"
  >
    <div
      v-if="secret"
      class="space-y-4"
      data-xk="secret"
    >
      <UAlert
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="notice ?? t('ui.secret.notice')"
      />
      <div class="flex items-start gap-2 rounded-md border border-default bg-elevated/50 p-3">
        <code
          class="min-w-0 flex-1 font-mono text-sm break-all select-all ph-no-capture rr-block fs-exclude"
          data-private
          data-hj-suppress
          data-sentry-block
          data-dd-privacy="hidden"
          data-clarity-mask="true"
          data-openreplay-obscured
          data-xk="secret-value"
        >{{ secret.value }}</code>
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          :label="copied ? t('ui.action.copied') : t('ui.action.copy')"
          data-xk="secret-copy"
          @click="copy"
        />
      </div>
      <div class="flex justify-end">
        <UButton
          :label="t('ui.action.close')"
          data-xk="secret-close"
          @click="close"
        />
      </div>
    </div>
  </XitekitDialog>
</template>
