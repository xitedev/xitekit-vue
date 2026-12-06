<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import { recoveryCodesText } from './twoFactor'

/**
 * D76 recovery codes, shown once like a created secret (D74 §5): the codes
 * as selectable text, `auth.profile.twofactor.recovery_notice`, copy and a
 * download built in the browser from a Blob (the user's explicit choice;
 * nothing is uploaded or stored). Only the close button closes it; the
 * parent drops the codes on `close`.
 */
const props = defineProps<{
  codes?: readonly string[]
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useXitekitI18n()
const open = ref(props.codes !== undefined)
const copied = ref(false)
const copyFailed = ref(false)

watch(
  () => props.codes,
  (codes) => {
    open.value = codes !== undefined
    copied.value = false
    copyFailed.value = false
  },
)

let explicit = false
watch(open, (value) => {
  if (value || props.codes === undefined) {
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
  if (props.codes === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(recoveryCodesText(props.codes))
    copied.value = true
    copyFailed.value = false
  } catch {
    copied.value = false
    copyFailed.value = true
  }
}

function download(): void {
  if (props.codes === undefined) {
    return
  }
  const url = URL.createObjectURL(new Blob([recoveryCodesText(props.codes)], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'recovery-codes.txt'
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  // Safari may cancel a download whose URL is revoked at once.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
</script>

<template>
  <XitekitDialog
    v-model:open="open"
    :options="{ closeOnEscape: false, closeOnClickAway: false, maxWidth: 'md' }"
    :dismissible="false"
    :close="false"
    :title="t('auth.profile.twofactor')"
  >
    <div
      v-if="codes"
      class="space-y-4"
      data-xk="recovery-codes"
    >
      <UAlert
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="t('auth.profile.twofactor.recovery_notice')"
      />
      <ul
        class="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-md border border-default bg-elevated/50 p-3 font-mono text-sm select-all ph-no-capture rr-block"
        data-private
        data-hj-suppress
        data-xk="recovery-codes-list"
      >
        <li
          v-for="(code, index) in codes"
          :key="index"
        >
          {{ code }}
        </li>
      </ul>
      <p
        class="text-sm text-error"
        role="status"
        data-xk="recovery-codes-copy-failed"
      >
        {{ copyFailed ? t('ui.state.error') : '' }}
      </p>
      <div class="flex flex-wrap justify-end gap-2">
        <UButton
          color="neutral"
          variant="outline"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          :label="copied ? t('ui.action.copied') : t('ui.action.copy')"
          class="max-sm:min-h-11"
          data-xk="recovery-codes-copy"
          @click="copy"
        />
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-download"
          :label="t('auth.profile.twofactor.download')"
          class="max-sm:min-h-11"
          data-xk="recovery-codes-download"
          @click="download"
        />
        <UButton
          :label="t('ui.action.close')"
          class="max-sm:min-h-11"
          data-xk="recovery-codes-close"
          @click="close"
        />
      </div>
    </div>
  </XitekitDialog>
</template>
