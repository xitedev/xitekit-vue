import type { BreadcrumbItem, NavigationMenuItem } from '@nuxt/ui'
import type { LayoutName } from '../registry'
import type {
  Breadcrumb,
  ClientAction,
  Layout,
  Menu,
  MenuEntry,
  PageChrome,
  PageSchema,
  SharedProps,
} from '../spec'
import { isAuthPreset, isFormSchema, schemaValue } from '../spec'

/**
 * Layout for a schema page:
 * - a form with an `auth.*` preset -> `auth`;
 * - otherwise `shared.xk.layout.kind` (`app` or `guest`);
 * - without a layout in shared props -> `guest`.
 */
export function pickLayout(schema: PageSchema | undefined, shared: SharedProps | undefined): LayoutName {
  if (isFormSchema(schema) && isAuthPreset(schema.preset)) {
    return 'auth'
  }
  return shared?.layout?.kind === 'app' ? 'app' : 'guest'
}

/** Layout flags with the defaults used when `shared.xk.layout` omits them. */
export interface LayoutFlags {
  showLocaleSwitcher: boolean
  showThemeToggle: boolean
  collapsibleSidebar: boolean
}

export function layoutFlags(layout: Layout | undefined, localeCount: number): LayoutFlags {
  return {
    showLocaleSwitcher: (layout?.showLocaleSwitcher ?? true) && localeCount > 1,
    showThemeToggle: layout?.showThemeToggle ?? true,
    collapsibleSidebar: layout?.collapsibleSidebar ?? false,
  }
}

function readChrome(value: unknown): Partial<PageChrome> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  return value as Partial<PageChrome>
}

/**
 * Breadcrumbs and back link for a page. A schema's own `page` block (forms)
 * or top-level `breadcrumbs` (tables) wins over `shared.xk.page`.
 */
export function pageChrome(schema: PageSchema | undefined, shared: SharedProps | undefined): PageChrome {
  const own = readChrome(schemaValue(schema, 'page'))
  const crumbs = schemaValue(schema, 'breadcrumbs')
  const ownCrumbs = Array.isArray(crumbs) ? (crumbs as Breadcrumb[]) : undefined
  const fromShared = shared?.page
  return {
    breadcrumbs: own?.breadcrumbs ?? ownCrumbs ?? fromShared?.breadcrumbs ?? [],
    back: own && 'back' in own ? (own.back ?? null) : (fromShared?.back ?? null),
  }
}

export function breadcrumbItems(crumbs: readonly Breadcrumb[]): BreadcrumbItem[] {
  return crumbs.map((crumb) => (crumb.href ? { label: crumb.title, to: crumb.href } : { label: crumb.title }))
}

function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:|tel:)/i.test(href)
}

function menuEntryItem(entry: Exclude<MenuEntry, { type: 'divider' }>): NavigationMenuItem {
  const item: NavigationMenuItem = {
    label: entry.title,
    value: entry.id,
  }
  if (entry.icon) {
    item.icon = entry.icon
  }
  if (entry.badge) {
    item.badge = entry.badge.color ? { label: entry.badge.text, color: entry.badge.color as never } : entry.badge.text
  }
  if (entry.active !== undefined) {
    item.active = entry.active
  }
  if (entry.type === 'item') {
    item.to = entry.href
    if (entry.external || isExternalHref(entry.href)) {
      item.external = true
    }
    if (entry.target) {
      item.target = entry.target
    }
  } else {
    item.defaultOpen = !(entry.collapsed ?? false)
  }
  const children = 'children' in entry ? entry.children : undefined
  if (children && children.length > 0) {
    // Nuxt UI child lists have no separator item: dividers inside a group are dropped.
    item.children = children.filter((child) => child.type !== 'divider').map((child) => menuEntryItem(child))
  }
  return item
}

/**
 * Maps `shared.xk.menu` to UNavigationMenu items. Top-level dividers split
 * the menu into groups (Nuxt UI renders a separator between groups).
 */
export function navigationItems(menu: Menu | undefined): NavigationMenuItem[][] {
  const groups: NavigationMenuItem[][] = [[]]
  for (const entry of menu ?? []) {
    if (entry.type === 'divider') {
      if (groups[groups.length - 1]!.length > 0) {
        groups.push([])
      }
      continue
    }
    groups[groups.length - 1]!.push(menuEntryItem(entry))
  }
  return groups.filter((group) => group.length > 0)
}

/** `{url}` navigates, `{event}` is handed to `createXitekit({ onClientEvent })`. */
export function clientActionTarget(action: ClientAction): { to: string } | { event: string } {
  return 'url' in action ? { to: action.url } : { event: action.event }
}
