<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { ExportControl, ExportFormat } from './tableExport'
import { useTableExport } from './useTableExport'

/**
 * The export control of a table (D245), shown only when the actor's schema
 * carries `export`: one button for one format, a format menu for two. The
 * file is downloaded with `fetch` (`useTableExport`) and the table's
 * current query; while it is prepared the button shows a spinner and
 * `ui.table.export.preparing` as its accessible name.
 */
const props = defineProps<{
  endpoint: unknown
  control: ExportControl
  /** Used when the answer names no file: the table id. */
  fallbackName: string
  /** The table's current query pairs (`page` and `perPage` are dropped on the way). */
  pairs: () => [string, string][]
  disabled?: boolean
}>()

const { t } = useXitekitI18n()
const exporter = useTableExport({ endpoint: () => props.endpoint, fallbackName: () => props.fallbackName, control: () => props.control })

const ICONS: Record<ExportFormat, string> = { csv: 'i-lucide-file-text', xlsx: 'i-lucide-file-spreadsheet' }

function run(format: ExportFormat): void {
  void exporter.download(format, props.pairs())
}

const label = computed(() => (exporter.running.value !== undefined ? t('ui.table.export.preparing') : t('ui.table.export.button')))
const single = computed(() => (props.control.formats.length === 1 ? props.control.formats[0] : undefined))
const items = computed<DropdownMenuItem[]>(() =>
  props.control.formats.map((format) => ({ label: t(`ui.table.export.${format}`), icon: ICONS[format], onSelect: () => run(format) })),
)
</script>

<template>
  <UButton
    v-if="single"
    type="button"
    icon="i-lucide-download"
    :label="t('ui.table.export.button')"
    :aria-label="single === 'csv' ? `${label} (${t('ui.table.export.csv')})` : `${label} (${t('ui.table.export.xlsx')})`"
    :ui="{ label: 'hidden sm:inline' }"
    color="neutral"
    variant="outline"
    :loading="exporter.running.value !== undefined"
    :disabled="disabled || exporter.running.value !== undefined || exporter.throttled.value"
    data-xk="table-export"
    :data-xk-format="single"
    @click="run(single)"
  />
  <UDropdownMenu
    v-else
    :items="items"
    :content="{ align: 'end' }"
    :disabled="disabled || exporter.running.value !== undefined || exporter.throttled.value"
  >
    <UButton
      type="button"
      icon="i-lucide-download"
      trailing-icon="i-lucide-chevron-down"
      :label="t('ui.table.export.button')"
      :aria-label="label"
      :ui="{ label: 'hidden sm:inline', trailingIcon: 'hidden sm:inline-flex' }"
      color="neutral"
      variant="outline"
      :loading="exporter.running.value !== undefined"
      :disabled="disabled || exporter.running.value !== undefined || exporter.throttled.value"
      data-xk="table-export"
    />
  </UDropdownMenu>
</template>
