<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import UTable from '@nuxt/ui/components/Table.vue'
import { computed, h } from 'vue'
import { useXitekitI18n } from '../context'
import type { Row, Table, TableData } from '../spec'
import { cellView } from './cells'
import { readonlyColumns } from './model'
import TableCell from './TableCell.vue'

/**
 * The first page of a table, read-only: the columns of `table.columns`
 * (actions, checkboxes and drag handles left out), the rows of `data.rows`,
 * every cell as escaped text, a badge or a safe display link. No search,
 * sort, filter, pagination, selection or commands (the `table` kind).
 */
const props = defineProps<{
  table: Table
  data: TableData
}>()

const { t, locale } = useXitekitI18n()

const columns = computed<TableColumn<Row>[]>(() =>
  readonlyColumns(props.table).map((column) => ({
    id: column.name,
    header: typeof column.title === 'string' ? column.title : '',
    cell: ({ row }) => h(TableCell, { view: cellView(column, row.original.cells[column.name], locale.value) }),
  })),
)
</script>

<template>
  <UTable
    :data="data.rows"
    :columns="columns"
    :empty="t('ui.state.empty')"
    :data-xk-table="table.id"
  />
</template>
