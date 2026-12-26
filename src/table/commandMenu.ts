import type { DropdownMenuItem } from '@nuxt/ui'
import type { LinkCommand, RowCommand } from './commands'

/** A command's icon, or a stand-in when the server sent none: on a phone the icon is the whole button. */
export function commandIcon(item: RowCommand): string {
  return item.command.icon ?? (item.kind === 'link' ? 'i-lucide-arrow-right' : 'i-lucide-zap')
}

/** A plain link (no confirmation): an anchor that navigates by itself. */
export function isPlainLink(item: RowCommand): item is LinkCommand {
  return item.kind === 'link' && item.command.confirm === undefined
}

/**
 * Commands as dropdown menu items: a plain link navigates (new tab with
 * `noopener noreferrer` for `target: "_blank"`); an action, or a link with
 * `confirm`, goes through `activate`, so no confirmation is skipped.
 */
export function commandMenuItems(
  items: readonly RowCommand[],
  options: { disabled: boolean; activate: (item: RowCommand) => void; color: (item: RowCommand) => DropdownMenuItem['color'] },
): DropdownMenuItem[] {
  return items.map((item) =>
    isPlainLink(item)
      ? {
          label: item.command.title,
          icon: item.command.icon,
          to: item.href,
          description: item.command.description,
          class: item.command.className,
          target: item.command.newTab ? '_blank' : undefined,
          rel: item.command.newTab ? 'noopener noreferrer' : undefined,
          disabled: options.disabled,
          'data-xk-command': item.command.key,
          'data-xk-command-kind': 'link',
        }
      : {
          label: item.command.title,
          icon: item.command.icon,
          color: options.color(item),
          description: item.command.description,
          class: item.command.className,
          disabled: options.disabled,
          'data-xk-command': item.command.key,
          'data-xk-command-kind': item.kind,
          onSelect: () => options.activate(item),
        },
  )
}
