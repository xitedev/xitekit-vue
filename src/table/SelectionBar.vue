<script setup lang="ts">
import { useXitekitI18n } from '../context'
import type { RunProgress, SelectionState } from './protocol'

/**
 * The selection line of a `selectable` table: the server's count and the
 * run progress while a run is on its way. With nothing selected and no run
 * it is visually hidden, but stays as the live region that announces the
 * count.
 */
defineProps<{
  selection: SelectionState
  progress?: RunProgress
}>()

const { t } = useXitekitI18n()
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2"
    :class="selection.count === 0 && !progress ? 'sr-only' : undefined"
    data-xk="table-selection"
    :data-xk-count="selection.count"
  >
    <span
      class="text-sm text-muted"
      data-xk="table-selected"
      aria-live="polite"
    >{{ t('ui.table.selected', { count: selection.count }) }}</span>
    <span
      v-if="progress"
      class="text-sm text-muted"
      data-xk="table-run-status"
      aria-live="polite"
    >· {{ t('ui.table.run_progress', { done: progress.done, total: progress.total }) }}</span>
  </div>
</template>
