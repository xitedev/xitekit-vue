<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { useLastDefined } from './lastDefined'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import type { CommandConfirm } from './commands'

/**
 * The confirmation of a command (`confirm`, `common.schema.json#/$defs/confirm`),
 * shown before anything is sent. Every text is escaped; without its own
 * texts the dialog uses `ui.confirm.title`, `ui.action.confirm` and
 * `ui.action.cancel`. A `danger` confirmation has an error-colored confirm
 * button. Closing the dialog any way other than the confirm button
 * (cancel, Escape, a click outside) emits `cancel`: nothing is sent.
 *
 * `open` follows the `confirm` prop, but the texts and the danger color come
 * from the last confirmation shown: the modal keeps its content mounted
 * during the close animation, and the server's texts must not switch to
 * the defaults while it fades out.
 */
const props = defineProps<{
  confirm?: CommandConfirm
  /** The command's icon, on the confirm button. */
  icon?: string
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const { t } = useXitekitI18n()

const open = computed(() => props.confirm !== undefined)
const shown = useLastDefined(() => props.confirm)

function onOpen(value: boolean): void {
  if (!value) {
    emit('cancel')
  }
}
</script>

<template>
  <XitekitDialog
    :open="open"
    :title="shown?.title ?? t('ui.confirm.title')"
    :description="shown?.message || undefined"
    :options="{ maxWidth: 'md' }"
    @update:open="onOpen"
  >
    <template #footer>
      <div
        class="flex w-full justify-end gap-2"
        data-xk="command-confirm"
      >
        <UButton
          :label="shown?.cancelLabel ?? t('ui.action.cancel')"
          color="neutral"
          variant="outline"
          data-xk="command-confirm-cancel"
          @click="emit('cancel')"
        />
        <UButton
          :label="shown?.confirmLabel ?? t('ui.action.confirm')"
          :color="shown?.danger ? 'error' : 'primary'"
          :icon="icon"
          data-xk="command-confirm-ok"
          @click="emit('confirm')"
        />
      </div>
    </template>
  </XitekitDialog>
</template>
