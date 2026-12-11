import type { BreadcrumbItem, NavigationMenuItem } from '@nuxt/ui'
import type { LayoutName } from '../registry'
import type { MenuBadges } from '../notifications/menuBadges'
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
import { safeHref, safeLocalHref } from '../security/href'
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

type MenuNode = Exclude<MenuEntry, { type: 'divider' }>

function pathOf(href: string): string {
  const cut = href.search(/[?#]/)
  const path = cut === -1 ? href : href.slice(0, cut)
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

/** Length of `href`'s path when the current path is it or lies under it, else -1. */
function matchLength(current: string, href: string): number {
  const path = pathOf(href)
  if (current === path) {
    return path.length
  }
  return path !== '/' && current.startsWith(`${path}/`) ? path.length : -1
}

function hasServerActive(entries: readonly MenuEntry[]): boolean {
  return entries.some((entry) => entry.type !== 'divider' && (entry.active !== undefined || ('children' in entry && hasServerActive(entry.children ?? []))))
}

function walkMenu(list: readonly MenuEntry[], parents: readonly string[], visit: (entry: MenuNode, parents: readonly string[]) => void): void {
  for (const entry of list) {
    if (entry.type === 'divider') {
      continue
    }
    visit(entry, parents)
    if ('children' in entry && entry.children) {
      walkMenu(entry.children, [...parents, entry.id], visit)
    }
  }
}

/**
 * Ids of the active menu entry and of its ancestors, so the groups around
 * it are highlighted and open. When the server marks any entry `active`, the
 * server alone decides: the trail leads to the entries it marked `true`.
 * Otherwise the entry whose local href best matches the current URL wins
 * (the longest path that equals it or is a parent of it, whole segments
 * only; `/` only on itself). External items never match. Display only: it
 * grants nothing.
 */
export function activeTrail(menu: Menu | undefined, currentUrl: string | undefined): ReadonlySet<string> {
  const entries = menu ?? []
  const trail = new Set<string>()
  if (hasServerActive(entries)) {
    walkMenu(entries, [], (entry, parents) => {
      if (entry.active === true) {
        for (const id of [...parents, entry.id]) {
          trail.add(id)
        }
      }
    })
    return trail
  }
  if (currentUrl === undefined) {
    return trail
  }
  const current = pathOf(currentUrl)
  let best: { length: number; trail: readonly string[] } = { length: -1, trail: [] }
  walkMenu(entries, [], (entry, parents) => {
    if (entry.type !== 'item' || entry.external === true) {
      return
    }
    const href = safeLocalHref(entry.href)
    const length = href ? matchLength(current, href) : -1
    if (length > best.length) {
      best = { length, trail: [...parents, entry.id] }
    }
  })
  return new Set(best.trail)
}

/**
 * Generic look of the menu tree (XIT-390), on top of `menuUi` in AppLayout:
 * a group title is a heading (bolder, brighter than a link); on the open
 * tree a group on the active trail keeps Nuxt UI's primary text and gets no
 * pill (an accordion trigger carries no `data-active`), so only the page's own
 * link has one; in the rail its icon is tinted.
 * Below the first level links are quieter, a group's chevron is smaller and
 * its child list draws its own guide line under the group's icon, or under
 * its title.
 */
const GROUP_LINK = 'font-semibold text-default'
const ACTIVE_GROUP_LINK = 'font-semibold'
// The rail's popover trigger carries no `data-active`, so the icon is tinted here.
const ACTIVE_GROUP_ICON = 'text-primary'
const NESTED_LINK = 'font-normal'
const NESTED_GROUP_UI = { linkTrailingIcon: 'size-4' }
// Offsets follow `menuUi` in AppLayout: child item `ps-2` + link `px-2.5`, plus half the 1.125rem icon.
const NESTED_LIST_UNDER_ICON = 'ms-[1.1875rem]'
const NESTED_LIST_UNDER_TITLE = 'ms-3'

/** Shown instead of a menu icon no Iconify collection has (see `useMissingIcons`). */
export const MENU_ICON_FALLBACK = { group: 'i-lucide-folder', item: 'i-lucide-circle-dashed' } as const

function menuEntryItem(entry: MenuNode, trail: ReadonlySet<string>, live: MenuBadges, missingIcons: ReadonlySet<string>, depth: number): NavigationMenuItem {
  const item: NavigationMenuItem = {
    label: entry.title,
    value: entry.id,
  }
  if (entry.icon) {
    item.icon = missingIcons.has(entry.icon) ? MENU_ICON_FALLBACK[entry.type === 'group' ? 'group' : 'item'] : entry.icon
  }
  // D75: a live badge (or `null`) wins over the one the menu was built with.
  const badge = Object.prototype.hasOwnProperty.call(live, entry.id) ? live[entry.id] : entry.badge
  if (badge) {
    item.badge = { label: badge.text, color: (badge.color ?? 'neutral') as never, variant: 'soft' }
  }
  // Always explicit: without it Nuxt UI's Inertia link marks every item
  // whose href prefixes the URL (so `/` everywhere) as active.
  item.active = trail.has(entry.id)
  if (entry.type === 'item') {
    // D68: an item leaves the app only with `external: true` (any safe
    // display link, as a plain `get` anchor); otherwise its href must be a
    // `localHref`. An item whose href fails that is shown without a link.
    const external = entry.external === true
    const href = external ? (entry.method === undefined || entry.method === 'get' ? safeHref(entry.href) : undefined) : safeLocalHref(entry.href)
    if (href) {
      item.to = href
      if (external) {
        item.external = true
      }
      if (entry.target) {
        item.target = entry.target
      }
      // D74 renderer duties: a page outside the app, or a new tab, gets no opener and no referrer.
      if (external || entry.target === '_blank') {
        item.rel = 'noopener noreferrer'
      }
    }
    if (depth > 0) {
      item.class = NESTED_LINK
    }
  } else {
    item.defaultOpen = trail.has(entry.id) || !(entry.collapsed ?? false)
    item.class = item.active ? ACTIVE_GROUP_LINK : GROUP_LINK
    const ui: NonNullable<NavigationMenuItem['ui']> = item.active ? { linkLeadingIcon: ACTIVE_GROUP_ICON } : {}
    if (depth > 0) {
      Object.assign(ui, NESTED_GROUP_UI, { childList: item.icon ? NESTED_LIST_UNDER_ICON : NESTED_LIST_UNDER_TITLE })
    }
    if (Object.keys(ui).length > 0) {
      item.ui = ui
    }
  }
  const children = 'children' in entry ? entry.children : undefined
  if (children && children.length > 0) {
    // Nuxt UI child lists have no separator item: dividers inside a group are dropped.
    item.children = children.filter((child) => child.type !== 'divider').map((child) => menuEntryItem(child, trail, live, missingIcons, depth + 1))
  }
  return item
}

/**
 * Maps `shared.xk.menu` to UNavigationMenu items. Top-level dividers split
 * the menu into groups (Nuxt UI renders a separator between groups).
 * With `currentUrl`, an entry the server left without `active` is marked
 * active from the URL (see `activeTrail`), and its groups open. An icon in
 * `missingIcons` is replaced with `MENU_ICON_FALLBACK`.
 */
export function navigationItems(
  menu: Menu | undefined,
  currentUrl?: string,
  live: MenuBadges = {},
  missingIcons: ReadonlySet<string> = new Set(),
): NavigationMenuItem[][] {
  const trail = activeTrail(menu, currentUrl)
  const groups: NavigationMenuItem[][] = [[]]
  for (const entry of menu ?? []) {
    if (entry.type === 'divider') {
      if (groups[groups.length - 1]!.length > 0) {
        groups.push([])
      }
      continue
    }
    groups[groups.length - 1]!.push(menuEntryItem(entry, trail, live, missingIcons, 0))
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

/**
 * Breadcrumbs for narrow screens: the last two crumbs, after an ellipsis
 * crumb that links to the nearest hidden ancestor with a link and is named
 * after it (without one the ellipsis is decorative).
 */
export function compactBreadcrumbItems(items: readonly BreadcrumbItem[]): BreadcrumbItem[] {
  if (items.length <= 2) {
    return [...items]
  }
  const hidden = items.slice(0, -2)
  const up = [...hidden].reverse().find((item) => item.to !== undefined)
  const ellipsis: BreadcrumbItem = { label: '…', title: hidden.map((item) => item.label).join(' / ') }
  if (up) {
    ellipsis.to = up.to
    ellipsis['aria-label'] = up.label
  } else {
    ellipsis['aria-hidden'] = 'true'
  }
  return [ellipsis, ...items.slice(-2)]
}
