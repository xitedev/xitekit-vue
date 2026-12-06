<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { useXitekitI18n } from '../context'
import type { RunProgress, SelectionState } from './protocol'

/**
 * The compact selection line of a `selectable` table: the server's count,
 * the run progress while a run is on its way, and the button that opens the
 * bulk aside (`BulkAside`), where the selection and the bulk commands are.
 */
defineProps<{
  selection: SelectionState
  progress?: RunProgress
  open: boolean
}>()

const emit = defineEmits<{
  open: []
}>()

const { t } = useXitekitI18n()
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2"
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
    <UButton
      :label="t('ui.table.bulk_actions')"
      icon="i-lucide-list-checks"
      :color="selection.count > 0 ? 'primary' : 'neutral'"
      :variant="selection.count > 0 ? 'soft' : 'outline'"
      size="sm"
      class="ms-auto"
      aria-haspopup="dialog"
      :aria-expanded="open"
      data-xk="table-bulk-open"
      @click="emit('open')"
    >
      <template #trailing>
        <UBadge
          v-if="selection.count > 0"
          :label="String(selection.count)"
          size="sm"
          variant="solid"
          data-xk="table-bulk-count"
        />
      </template>
    </UButton>
  </div>
</template>
