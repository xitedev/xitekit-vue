<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import XitekitDialog from '../overlays/XitekitDialog.vue'
import type { CommandConfirm } from './commands'

/**
 * The confirmation of a command (`confirm`, `common.schema.json#/$defs/confirm`),
 * shown before anything is sent. Every text is escaped; without its own
 * texts the dialog uses `ui.confirm.title`, `ui.action.confirm` and
 * `ui.action.cancel`. A `danger` confirmation has an error-colored confirm
 * button. Closing the dialog any way other than the confirm button
 * (cancel, Escape, a click outside) emits `cancel`: nothing is sent.
 */
const props = defineProps<{
  confirm?: CommandConfirm
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const { t } = useXitekitI18n()

const open = computed(() => props.confirm !== undefined)

function onOpen(value: boolean): void {
  if (!value) {
    emit('cancel')
  }
}
</script>

<template>
  <XitekitDialog
    :open="open"
    :title="confirm?.title ?? t('ui.confirm.title')"
    :description="confirm?.message || undefined"
    :options="{ maxWidth: 'md' }"
    @update:open="onOpen"
  >
    <template #footer>
      <div
        class="flex w-full justify-end gap-2"
        data-xk="command-confirm"
      >
        <UButton
          :label="confirm?.cancelLabel ?? t('ui.action.cancel')"
          color="neutral"
          variant="outline"
          data-xk="command-confirm-cancel"
          @click="emit('cancel')"
        />
        <UButton
          :label="confirm?.confirmLabel ?? t('ui.action.confirm')"
          :color="confirm?.danger ? 'error' : 'primary'"
          data-xk="command-confirm-ok"
          @click="emit('confirm')"
        />
      </div>
    </template>
  </XitekitDialog>
</template>
