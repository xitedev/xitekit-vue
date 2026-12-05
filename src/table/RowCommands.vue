<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { LinkCommand, RowCommand } from './commands'
import { commandId } from './useTableCommands'

/**
 * The commands of one row (an `actions` cell): up to `INLINE_MAX` as a
 * compact button group, more behind a dropdown. Links navigate (an Inertia
 * visit, or a new tab with `noopener noreferrer` for `target: "_blank"`);
 * actions, and links with `confirm`, are emitted for the table's runner,
 * which confirms first. A link with `confirm` is a button, not an anchor,
 * so no middle click or "open in new tab" can skip the confirmation.
 * Titles are escaped text. While an action of any table is on its way, or
 * a command of this table waits for its confirmation (`busy`), every
 * command is disabled; the running one shows a spinner.
 */
const props = defineProps<{
  items: readonly RowCommand[]
  /** `commandId` of the action on its way, if any. */
  running?: string
  /** An action of any table is running, or a command of this table waits for its confirmation. */
  busy?: boolean
}>()

const emit = defineEmits<{
  activate: [item: RowCommand]
}>()

const { t } = useXitekitI18n()

const INLINE_MAX = 3

/** Row links look the same with or without `confirm` (neutral); actions keep their color. */
function buttonColor(item: RowCommand) {
  return item.kind === 'link' ? 'neutral' : (item.command.color ?? 'neutral')
}

/** A plain link (no confirmation): an anchor that navigates by itself. */
function isPlainLink(item: RowCommand): item is LinkCommand {
  return item.kind === 'link' && item.command.confirm === undefined
}

const menu = computed<DropdownMenuItem[]>(() =>
  props.items.map((item) =>
    isPlainLink(item)
      ? {
          label: item.command.title,
          icon: item.command.icon,
          to: item.href,
          description: item.command.description,
          class: item.command.className,
          target: item.command.newTab ? '_blank' : undefined,
          disabled: props.busy === true,
        }
      : {
          label: item.command.title,
          icon: item.command.icon,
          color: buttonColor(item),
          description: item.command.description,
          class: item.command.className,
          disabled: props.busy === true,
          onSelect: () => emit('activate', item),
        },
  ),
)
</script>

<template>
  <div
    v-if="items.length > 0"
    class="flex items-center justify-end gap-1"
    data-xk="row-commands"
  >
    <template v-if="items.length <= INLINE_MAX">
      <template
        v-for="item in items"
        :key="item.command.key"
      >
        <UButton
          v-if="isPlainLink(item)"
          :to="item.href"
          :target="item.command.newTab ? '_blank' : undefined"
          :rel="item.command.newTab ? 'noopener noreferrer' : undefined"
          :label="item.command.title"
          :icon="item.command.icon"
          :title="item.command.description"
          :class="item.command.className"
          :disabled="busy"
          color="neutral"
          variant="ghost"
          size="xs"
          :data-xk-command="item.command.key"
          data-xk-command-kind="link"
        />
        <UButton
          v-else
          type="button"
          :label="item.command.title"
          :icon="item.command.icon"
          :title="item.command.description"
          :class="item.command.className"
          :color="buttonColor(item)"
          :loading="running === commandId(item)"
          :disabled="busy"
          variant="ghost"
          size="xs"
          :data-xk-command="item.command.key"
          :data-xk-command-kind="item.kind"
          @click="emit('activate', item)"
        />
      </template>
    </template>
    <UDropdownMenu
      v-else
      :items="menu"
      :content="{ align: 'end' }"
    >
      <UButton
        icon="i-lucide-ellipsis"
        color="neutral"
        variant="ghost"
        size="xs"
        :loading="running !== undefined && items.some((item) => running === commandId(item))"
        :aria-label="t('ui.table.actions')"
        data-xk="row-commands-menu"
      />
    </UDropdownMenu>
  </div>
</template>
