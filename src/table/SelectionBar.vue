<script setup lang="ts">
import { useXitekitI18n } from '../context'
import type { RunProgress, SelectionState } from './protocol'

/**
 * The live region of a `selectable` table, visually hidden: it announces
 * the server's count and the run progress. On screen the count is the badge
 * of the Bulk actions button, and the progress is in the aside (the button
 * spins while a run is on its way).
 */
defineProps<{
  selection: SelectionState
  progress?: RunProgress
}>()

const { t } = useXitekitI18n()
</script>

<template>
  <div
    class="sr-only"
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
