<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { LinkCommand, RowCommand } from './commands'
import { commandId } from './useTableCommands'

/**
 * The commands of one row (an `actions` cell): the first `INLINE_MAX` as
 * icon buttons with the title as tooltip and accessible name (touch screens
 * have no hover, so the name never lives in the tooltip alone), any more
 * behind a "More actions" menu. Links navigate (an Inertia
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

/**
 * The first `INLINE_MAX` commands are icon buttons; any more go behind
 * "More actions". A command whose icon an earlier button already shows goes
 * there too: on a touch screen (no tooltip) two equal icons cannot be told
 * apart, while the menu shows labels.
 */
const split = computed(() => {
  const inline: RowCommand[] = []
  const overflow: RowCommand[] = []
  const icons = new Set<string>()
  for (const item of props.items) {
    const icon = iconOf(item)
    if (inline.length < INLINE_MAX && !icons.has(icon)) {
      icons.add(icon)
      inline.push(item)
    } else {
      overflow.push(item)
    }
  }
  return { inline, overflow }
})
const inline = computed(() => split.value.inline)
const overflow = computed(() => split.value.overflow)

/** Tooltip text: the title, then the description when there is one (plain text). */
function tipOf(item: RowCommand): string {
  return item.command.description ? `${item.command.title}: ${item.command.description}` : item.command.title
}

/** A command without an icon (none sent, no known verb) still needs one: the button shows nothing else. */
function iconOf(item: RowCommand): string {
  return item.command.icon ?? (item.kind === 'link' ? 'i-lucide-arrow-right' : 'i-lucide-zap')
}

/** Row links look the same with or without `confirm` (neutral); actions keep their color. */
function buttonColor(item: RowCommand) {
  return item.kind === 'link' ? 'neutral' : (item.command.color ?? 'neutral')
}

/** A plain link (no confirmation): an anchor that navigates by itself. */
function isPlainLink(item: RowCommand): item is LinkCommand {
  return item.kind === 'link' && item.command.confirm === undefined
}

const menu = computed<DropdownMenuItem[]>(() =>
  overflow.value.map((item) =>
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
    class="flex items-center justify-end gap-0.5 pointer-coarse:gap-1"
    data-xk="row-commands"
  >
    <UTooltip
      v-for="item in inline"
      :key="item.command.key"
      :text="tipOf(item)"
      :content="{ side: 'top' }"
    >
      <UButton
        v-if="isPlainLink(item)"
        :to="item.href"
        :target="item.command.newTab ? '_blank' : undefined"
        :rel="item.command.newTab ? 'noopener noreferrer' : undefined"
        :icon="iconOf(item)"
        :aria-label="item.command.title"
        :aria-description="item.command.description"
        :class="['pointer-coarse:p-2', item.command.className]"
        :disabled="busy"
        color="neutral"
        variant="ghost"
        size="sm"
        square
        :data-xk-command="item.command.key"
        data-xk-command-kind="link"
      />
      <UButton
        v-else
        type="button"
        :icon="iconOf(item)"
        :aria-label="item.command.title"
        :aria-description="item.command.description"
        :class="['pointer-coarse:p-2', item.command.className]"
        :color="buttonColor(item)"
        :loading="running === commandId(item)"
        :disabled="busy"
        variant="ghost"
        size="sm"
        square
        :data-xk-command="item.command.key"
        :data-xk-command-kind="item.kind"
        @click="emit('activate', item)"
      />
    </UTooltip>
    <UDropdownMenu
      v-if="menu.length > 0"
      :items="menu"
      :content="{ align: 'end' }"
    >
      <UButton
        icon="i-lucide-ellipsis"
        color="neutral"
        variant="ghost"
        size="sm"
        square
        :loading="running !== undefined && overflow.some((item) => running === commandId(item))"
        :aria-label="t('ui.table.more_actions')"
        data-xk="row-commands-menu"
      />
    </UDropdownMenu>
  </div>
</template>
