<script setup lang="ts">
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { Table, TableData } from '../spec'
import { emptyQuery, NO_FEATURES, tableControls } from '../table/query'
import TableView from '../table/TableView.vue'

/**
 * A table without controls: the shared `TableView` with every feature and
 * the commands off. The columns of `table.columns` (actions, checkboxes and
 * drag handles left out) and the rows of `data.rows`; every cell as escaped
 * text, a badge, a safe link, relation items or media.
 */
const props = defineProps<{
  table: Table
  data: TableData
}>()

const { t } = useXitekitI18n()
const controls = computed(() => tableControls(props.table, NO_FEATURES, [t('ui.common.yes'), t('ui.common.no')]))
const query = emptyQuery()
</script>

<template>
  <TableView
    :table="table"
    :data="data"
    :controls="controls"
    :query="query"
    no-commands
  />
</template>
