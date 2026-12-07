<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { confirmGrace } from './confirmGrace'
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
 *
 * D87: a default confirmation (`implicit`, a one-click action without
 * `confirm`) asks `ui.confirm.run` with the command's title, and for a bulk
 * run `ui.confirm.selected` with the count. Focus starts on cancel for a
 * `danger` confirmation, on confirm otherwise. The confirm button ignores
 * clicks for 300 ms after the dialog opens and clicks whose press began
 * before that, so a double click on the command cannot confirm it, and it
 * answers once per opening.
 */
const props = defineProps<{
  confirm?: CommandConfirm
  /** The command's icon, on the confirm button. */
  icon?: string
  /** The command's title, for the default message (D87). */
  command?: string
  /** The selected rows of a bulk run, for the default message (D87). */
  selected?: number
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const { t } = useXitekitI18n()

const open = computed(() => props.confirm !== undefined)
const shown = useLastDefined(() => props.confirm)
const shownCommand = useLastDefined(() => (props.confirm === undefined ? undefined : (props.command ?? '')))
const shownSelected = useLastDefined(() => (props.confirm === undefined ? undefined : (props.selected ?? -1)))

const message = computed(() => {
  if (shown.value?.implicit !== true) {
    return shown.value?.message || undefined
  }
  const run = t('ui.confirm.run', { command: shownCommand.value ?? '' })
  const count = shownSelected.value ?? -1
  return count >= 0 ? `${run} ${t('ui.confirm.selected', { count: String(count) })}` : run
})

let openedAt = 0
let answered = false
/** A pointer press on the confirm button began within the grace time. */
let earlyPress = false
/** A key held since before the dialog (auto-repeat) reached the confirm button. */
let keyHeld = false
const cancelButton = ref<{ $el: HTMLElement } | null>(null)
const confirmButton = ref<{ $el: HTMLElement } | null>(null)

watch(
  open,
  (value) => {
    if (value) {
      openedAt = performance.now()
      answered = false
      earlyPress = false
      keyHeld = false
    }
  },
  { immediate: true, flush: 'sync' },
)

function settled(): boolean {
  return performance.now() - openedAt >= confirmGrace.ms
}

function onPress(): void {
  earlyPress = !settled()
}

function onKey(event: KeyboardEvent): void {
  keyHeld = event.repeat || !settled()
}

function onConfirm(event: MouseEvent): void {
  // `detail === 0`: a click made by the keyboard or by assistive technology, which has no pointer press.
  const fresh = settled() && (event.detail === 0 ? !keyHeld : !earlyPress)
  earlyPress = false
  if (!fresh || answered || !open.value) {
    return
  }
  answered = true
  emit('confirm')
}

function onCancel(): void {
  answered = true
  emit('cancel')
}

function onOpen(value: boolean): void {
  if (!value) {
    onCancel()
  }
}

function focusStart(event: Event): void {
  const target = shown.value?.danger ? cancelButton.value : confirmButton.value
  const element = target?.$el
  if (element instanceof HTMLElement) {
    event.preventDefault()
    element.focus()
  }
}
</script>

<template>
  <XitekitDialog
    :open="open"
    :title="shown?.title ?? t('ui.confirm.title')"
    :description="message"
    :options="{ maxWidth: 'md' }"
    @update:open="onOpen"
    @open-auto-focus="focusStart"
  >
    <template #footer>
      <div
        class="flex w-full justify-end gap-2"
        data-xk="command-confirm"
      >
        <UButton
          ref="cancelButton"
          :label="shown?.cancelLabel ?? t('ui.action.cancel')"
          color="neutral"
          variant="outline"
          data-xk="command-confirm-cancel"
          @click="onCancel"
        />
        <UButton
          ref="confirmButton"
          :label="shown?.confirmLabel ?? t('ui.action.confirm')"
          :color="shown?.danger ? 'error' : 'primary'"
          :icon="icon"
          data-xk="command-confirm-ok"
          @pointerdown="onPress"
          @keydown="onKey"
          @keyup="keyHeld = false"
          @click="onConfirm"
        />
      </div>
    </template>
  </XitekitDialog>
</template>
