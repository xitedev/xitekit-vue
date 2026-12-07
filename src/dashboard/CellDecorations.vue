<script setup lang="ts">
import { TOAST_ICONS } from '../icons/defaults'
import UButton from '@nuxt/ui/components/Button.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import { useToast } from '@nuxt/ui/composables/useToast'
import { useXitekitI18n } from '../context'
import type { CellFilter, CellView } from './cells'

/**
 * The buttons of a cell's `copy`, `popover` and `quick_filter` decorations.
 * `quickFilter` is given only where the cell's filter can be applied.
 */
const props = defineProps<{
  view: CellView
  quickFilter?: (filter: CellFilter, label?: string) => void
}>()

const { t } = useXitekitI18n()
const toast = useToast()

async function copy(): Promise<void> {
  const text = props.view.copy
  if (text === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: t('ui.action.copied'), color: 'success', icon: 'i-lucide-check' })
  } catch {
    toast.add({ title: t('ui.state.error'), color: 'error', icon: TOAST_ICONS.error })
  }
}
</script>

<template>
  <UButton
    v-if="view.copy !== undefined"
    icon="i-lucide-copy"
    color="neutral"
    variant="ghost"
    size="xs"
    square
    :aria-label="view.text === '' ? t('ui.action.copy') : `${t('ui.action.copy')}: ${view.text}`"
    data-xk="cell-copy"
    @click="copy"
  />
  <UPopover v-if="view.popover">
    <UButton
      icon="i-lucide-info"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      :aria-label="view.popover.title ?? t('ui.table.details')"
      data-xk="cell-popover"
    />
    <template #content>
      <div
        class="max-w-xs space-y-1 p-3 text-sm"
        data-xk="cell-popover-content"
      >
        <p
          v-if="view.popover.title"
          class="font-semibold"
        >
          {{ view.popover.title }}
        </p>
        <p class="whitespace-pre-line">
          {{ view.popover.text }}
        </p>
      </div>
    </template>
  </UPopover>
  <UButton
    v-if="view.filter && quickFilter"
    icon="i-lucide-filter"
    color="neutral"
    variant="ghost"
    size="xs"
    square
    :aria-label="t('ui.table.quick_filter', { value: view.text === '' ? view.filter.value : view.text })"
    data-xk="cell-quick-filter"
    @click="quickFilter(view.filter, view.text)"
  />
</template>
