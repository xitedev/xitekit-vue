<script setup lang="ts">
import { computed } from 'vue'
import { useXitekit } from '../context'
import { resolveColumnComponent } from '../registry'
import { isMasked } from '../security/masked'
import type { Cell, Column } from '../spec'
import type { CellFilter, CellView } from './cells'
import CellDecorations from './CellDecorations.vue'
import TableCell from './TableCell.vue'

/**
 * A `type: "component"` column cell (§8.2): the host component registered
 * under the column's `component` name (`defineRegistry({ columnComponents })`)
 * with copies of the column `props` and the cell `props`. A masked cell, or
 * a name nobody registered, shows the cell as text (`text` / `formatted`)
 * like any other cell. Decorations are drawn next to the component.
 */
const props = defineProps<{
  column: Partial<Column> & Pick<Column, 'type'>
  cell: Cell | undefined
  view: CellView
  quickFilter?: (filter: CellFilter, label?: string) => void
}>()

const { registry } = useXitekit()

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (JSON.parse(JSON.stringify(value)) as Record<string, unknown>) : {}
}

const component = computed(() => (props.view.masked || isMasked((props.column as { masked?: unknown }).masked) ? undefined : resolveColumnComponent(registry, (props.column as { component?: unknown }).component)))
const columnProps = computed(() => record((props.column as { props?: unknown }).props))
const cellProps = computed(() => record((props.cell as { props?: unknown } | undefined)?.props))
const copies = computed(() => ({ column: record(props.column) as unknown as Column, cell: record(props.cell) as Cell }))
</script>

<template>
  <span
    v-if="component"
    :class="['inline-flex flex-wrap items-center gap-1', view.className]"
    :title="view.tooltip"
    data-xk="cell-component"
  >
    <component
      :is="component"
      :props="columnProps"
      :cell-props="cellProps"
      :column="copies.column"
      :cell="copies.cell"
    />
    <CellDecorations
      v-if="view.copy !== undefined || view.popover || view.filter"
      :view="view"
      :quick-filter="quickFilter"
    />
  </span>
  <TableCell
    v-else
    :view="view"
    :quick-filter="quickFilter"
  />
</template>
