<script setup lang="ts">
import { inlinePlainText } from '../security/inline'
import UButton from '@nuxt/ui/components/Button.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { BulkCommand, RunProgress, SelectionState } from './protocol'

/**
 * The selection toolbar of a `selectable` table: the server's count, "select
 * all matching rows" (`op: "all"`, offered while fewer rows than `total`
 * are selected), "show selected only" (`toggleShowSelected`), "clear
 * selection", the bulk commands (enabled only with a non-empty selection)
 * and the progress of a run on its way. Every text is escaped.
 */
const props = defineProps<{
  selection: SelectionState
  total?: number
  commands: readonly BulkCommand[]
  /** A selection call or any command is on its way. */
  busy: boolean
  /** Key of the bulk command running in this table, if any. */
  running?: string
  progress?: RunProgress
}>()

const emit = defineEmits<{
  selectAll: []
  clear: []
  toggleShowSelected: []
  run: [command: BulkCommand]
}>()

const { t } = useXitekitI18n()

const canSelectAll = computed(() => props.total !== undefined && props.total > props.selection.count)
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
    <UButton
      v-if="canSelectAll"
      :label="t('ui.table.select_all', { total: total ?? 0 })"
      color="neutral"
      variant="ghost"
      size="sm"
      :disabled="busy"
      data-xk="table-select-all"
      @click="emit('selectAll')"
    />
    <UButton
      v-if="selection.count > 0"
      :label="t('ui.table.clear_selection')"
      color="neutral"
      variant="ghost"
      size="sm"
      :disabled="busy"
      data-xk="table-clear-selection"
      @click="emit('clear')"
    />
    <USwitch
      :model-value="selection.showSelected"
      :label="t('ui.table.show_selected')"
      :disabled="busy || (selection.count === 0 && !selection.showSelected)"
      size="sm"
      data-xk="table-show-selected"
      @update:model-value="emit('toggleShowSelected')"
    />
    <div
      v-if="commands.length > 0"
      class="ms-auto flex flex-wrap items-center gap-2"
      role="group"
      :aria-label="t('ui.table.bulk_actions')"
      data-xk="table-bulk"
    >
      <span
        v-if="progress"
        class="text-sm text-muted"
        data-xk="table-run-progress"
        aria-live="polite"
      >{{ t('ui.table.run_progress', { done: progress.done, total: progress.total }) }}</span>
      <UButton
        v-for="command in commands"
        :key="command.key"
        :label="command.title"
        :icon="command.icon"
        :title="command.description === undefined ? undefined : inlinePlainText(command.description)"
        :class="command.className"
        :color="command.color ?? 'primary'"
        size="sm"
        :loading="running === command.key"
        :disabled="busy || running !== undefined || selection.count === 0"
        :data-xk-bulk="command.key"
        @click="emit('run', command)"
      />
    </div>
  </div>
</template>
