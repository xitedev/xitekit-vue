<script setup lang="ts">
import { computed } from 'vue'
import { useXitekit } from '../context'
import { resolveColumnComponent } from '../registry'
import { isMasked } from '../security/masked'
import type { Cell, Column } from '../spec'
import type { CellView } from './cells'
import TableCell from './TableCell.vue'

/**
 * A `type: "component"` column cell (§8.2): the host component registered
 * under the column's `component` name (`defineRegistry({ columnComponents })`)
 * with copies of the column `props` and the cell `props`. A masked cell, or
 * a name nobody registered, shows the cell as text (`text` / `formatted`)
 * like any other cell.
 */
const props = defineProps<{
  column: Partial<Column> & Pick<Column, 'type'>
  cell: Cell | undefined
  view: CellView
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
  <component
    :is="component"
    v-if="component"
    :props="columnProps"
    :cell-props="cellProps"
    :column="copies.column"
    :cell="copies.cell"
    :class="view.className"
    data-xk="cell-component"
  />
  <TableCell
    v-else
    :view="view"
  />
</template>
