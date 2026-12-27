import type { DropdownMenuItem } from '@nuxt/ui'
import type { LinkCommand, RowCommand } from './commands'

/**
 * Renderer-owned stand-in when a link has no server icon. It means "go", so
 * it flips under `dir="rtl"` the same way wizard Next/Back do.
 */
const LINK_STAND_IN = 'i-lucide-arrow-right'
const LINK_STAND_IN_RTL = 'rtl:[&_svg]:-scale-x-100'
const ACTION_STAND_IN = 'i-lucide-zap'

/** A command's icon, or a stand-in when the server sent none: on a phone the icon is the whole button. */
export function commandIcon(item: RowCommand): string {
  if (item.command.icon !== undefined) return item.command.icon
  switch (item.kind) {
    case 'link':
      return LINK_STAND_IN
    case 'action':
    case 'modal':
      return ACTION_STAND_IN
    default: {
      const _exhausted: never = item
      return _exhausted
    }
  }
}

/**
 * Class that mirrors the renderer-owned link stand-in in RTL. Server-sent
 * icons stay as sent (they are tokens, not layout arrows).
 */
export function commandIconRtlClass(item: RowCommand): string | undefined {
  return item.command.icon === undefined && item.kind === 'link' ? LINK_STAND_IN_RTL : undefined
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
