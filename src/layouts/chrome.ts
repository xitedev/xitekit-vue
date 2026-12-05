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
import { isDevBuild } from '../dev'
import { isExternalHref, safeHref, safeLocalHref } from '../security/href'
import { isAuthPreset, isFormSchema, schemaValue } from '../spec'

/**
 * Layout for a schema page (D18):
 * - a form with an `auth.*` preset -> `auth`, always. The server must send
 *   `xk.layout.kind: "auth"` for it; a page that arrives without a layout,
 *   or (a contract violation) with `app` or `guest`, is still rendered in
 *   `auth`, so a sign-in form never shows the app navigation (owner
 *   decision: the preset wins, fails safe). Development builds of the host
 *   warn about such a payload with one `console.warn`;
 * - otherwise `shared.xk.layout.kind` (`app`, `guest` or `auth`);
 * - without a layout in shared props, or with an unknown `kind` -> `guest`
 *   (D65), never `app` inferred from `user`, `menu` or the page kind. The
 *   layout follows the `xk` of the last full visit: a partial reload has no
 *   `xk`, and Inertia keeps the one it had.
 */
export function pickLayout(schema: PageSchema | undefined, shared: SharedProps | undefined): LayoutName {
  const kind = shared?.layout?.kind
  if (isFormSchema(schema) && isAuthPreset(schema.preset)) {
    if (isDevBuild() && kind !== undefined && kind !== 'auth') {
      // Development builds only: the payload is invalid (D18), the page is
      // still rendered in `auth`.
      console.warn(
        `xitekit: invalid payload: preset "${String(schema.preset)}" must use the "auth" layout, ` +
          `the server sent layout kind ${JSON.stringify(kind)}; rendering in "auth" (D18).`,
      )
    }
    return 'auth'
  }
  return kind === 'app' || kind === 'auth' ? kind : 'guest'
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

/** A crumb keeps its `href` only when it is a `localHref` (D68). */
function safeCrumb(crumb: Breadcrumb): Breadcrumb {
  const href = safeLocalHref(crumb.href)
  return href ? { title: crumb.title, href } : { title: crumb.title }
}

/**
 * Breadcrumbs and back link for a page. A schema's own `page` block (forms)
 * or top-level `breadcrumbs` and `back` (tables, detail pages) wins over
 * `shared.xk.page`.
 * Links that are not a `localHref` (D68: same-origin paths only) are
 * dropped: such a crumb is plain text, such a back link is absent.
 */
export function pageChrome(schema: PageSchema | undefined, shared: SharedProps | undefined): PageChrome {
  const own = readChrome(schemaValue(schema, 'page'))
  const crumbs = schemaValue(schema, 'breadcrumbs')
  const ownCrumbs = Array.isArray(crumbs) ? (crumbs as Breadcrumb[]) : undefined
  const fromShared = shared?.page
  // A detail page carries `back` at the top level, like `breadcrumbs` on a table (D54).
  const topBack = schemaValue(schema, 'back') as { href?: unknown } | undefined
  const back = own && 'back' in own ? (own.back ?? null) : (topBack ?? fromShared?.back ?? null)
  const backHref = safeLocalHref(back?.href)
  return {
    breadcrumbs: (own?.breadcrumbs ?? ownCrumbs ?? fromShared?.breadcrumbs ?? []).map(safeCrumb),
    back: backHref ? { href: backHref } : null,
  }
}

export function breadcrumbItems(crumbs: readonly Breadcrumb[]): BreadcrumbItem[] {
  return crumbs.map((crumb) => {
    const href = safeLocalHref(crumb.href)
    return href ? { label: crumb.title, to: href } : { label: crumb.title }
  })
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
    // D68: an item leaves the app only with `external: true` (any safe
    // display link, as a plain `get` anchor); otherwise its href must be a
    // `localHref`. An item whose href fails that is shown without a link.
    const external = entry.external === true
    const href = external ? (entry.method === undefined || entry.method === 'get' ? safeHref(entry.href) : undefined) : safeLocalHref(entry.href)
    if (href) {
      item.to = href
      if (external || isExternalHref(href)) {
        item.external = true
      }
      if (entry.target) {
        item.target = entry.target
      }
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

/**
 * `{url}` navigates (only when it is a spec `localHref`, since 0.3.0-alpha.0;
 * otherwise there is no target), `{event}` is handed to
 * `createXitekit({ onClientEvent })`.
 */
export function clientActionTarget(action: ClientAction): { to: string } | { event: string } | Record<string, never> {
  if ('url' in action) {
    const href = safeLocalHref(action.url)
    return href ? { to: href } : {}
  }
  return { event: action.event }
}

/** Brand link: `brand.href` when a `localHref` (D68), `/` when absent, no link otherwise. */
export function brandHref(href: string | undefined): string | undefined {
  return href === undefined ? '/' : safeLocalHref(href)
}
