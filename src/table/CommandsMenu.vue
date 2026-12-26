<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { commandMenuItems } from './commandMenu'
import type { RowCommand } from './commands'
import { commandId } from './useTableCommands'

/**
 * Page commands folded into one "More actions" menu: on a phone, a page
 * with more than two commands shows this instead of a row of buttons, so
 * the header does not wrap and stretch the page. Labels and icons stay in
 * the menu; actions and confirmed links go through `activate`.
 */
const props = defineProps<{
  commands: readonly RowCommand[]
  disabled?: boolean
  running?: string
}>()
const emit = defineEmits<{ activate: [item: RowCommand] }>()
const { t } = useXitekitI18n()

const items = computed(() =>
  commandMenuItems(props.commands, {
    disabled: props.disabled === true,
    activate: (item) => emit('activate', item),
    color: (item) => (item.kind === 'link' ? 'neutral' : (item.command.color ?? 'neutral')),
  }),
)
const loading = computed(() => props.running !== undefined && props.commands.some((item) => props.running === commandId(item)))
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ align: 'end' }"
  >
    <UButton
      icon="i-lucide-ellipsis"
      color="neutral"
      variant="ghost"
      size="sm"
      square
      :loading="loading"
      :disabled="disabled && !loading"
      :aria-label="t('ui.table.more_actions')"
      :ui="{ leadingIcon: 'size-5' }"
      class="p-2.5"
      data-xk="commands-menu"
    />
  </UDropdownMenu>
</template>
