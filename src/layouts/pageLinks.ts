import { badgeColor, isIconToken, type BadgeColor } from '../dashboard/cells'
import { isIdentifier } from '../dashboard/model'
import { safeLocalHref } from '../security/href'

/**
 * Page tabs (D85, `xk.page.tabs`) and the server user menu (D86,
 * `xk.userMenu`): same-origin links only, read fail-closed. An entry whose
 * `href` is not a `localHref`, or whose id repeats, is dropped; a title must
 * be non-empty plain text.
 */

/** A tab or user menu entry, read. */
export interface PageLink {
  id: string
  title: string
  href: string
  icon?: string
  badge?: { text: string; color: BadgeColor }
  /** The link of the current page (`aria-current="page"`). */
  current: boolean
}

const MAX_TABS = 12
const MAX_USER_MENU = 20

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A URL's path without query and fragment, and without one trailing `/` (D85 item 3). */
export function linkPath(url: string): string {
  const cut = url.search(/[?#]/)
  const path = cut === -1 ? url : url.slice(0, cut)
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
}

function readLink(value: unknown): (Omit<PageLink, 'current'> & { active: boolean }) | undefined {
  if (!isRecord(value) || !isIdentifier(value.id) || typeof value.title !== 'string' || value.title.trim() === '' || value.title.length > 4000) {
    return undefined
  }
  const href = safeLocalHref(value.href)
  if (href === undefined) {
    return undefined
  }
  const link: Omit<PageLink, 'current'> & { active: boolean } = { id: value.id, title: value.title, href, active: value.active === true }
  if (isIconToken(value.icon)) {
    link.icon = value.icon
  }
  const badge = value.badge
  if (isRecord(badge) && typeof badge.text === 'string' && badge.text !== '' && badge.text.length <= 32) {
    link.badge = { text: badge.text, color: badgeColor(badge.color) }
  }
  return link
}

/** `active: true` marks the current link; without one, the first whose path equals the URL's path. */
function markCurrent(links: (Omit<PageLink, 'current'> & { active: boolean })[], url: string | undefined): PageLink[] {
  const marked = links.findIndex((link) => link.active)
  const path = url === undefined ? undefined : linkPath(url)
  const current = marked !== -1 ? marked : path === undefined ? -1 : links.findIndex((link) => linkPath(link.href) === path)
  return links.map((link, index) => {
    const out: PageLink = { id: link.id, title: link.title, href: link.href, current: index === current }
    if (link.icon !== undefined) out.icon = link.icon
    if (link.badge !== undefined) out.badge = link.badge
    return out
  })
}

/** D85: the tabs of a page; empty when fewer than two survive the checks. */
export function pageTabs(value: unknown, url: string | undefined): PageLink[] {
  if (!Array.isArray(value)) {
    return []
  }
  const seen = new Set<string>()
  const links = []
  for (const entry of value.slice(0, MAX_TABS)) {
    const link = readLink(entry)
    if (link && !seen.has(link.id)) {
      seen.add(link.id)
      links.push(link)
    }
  }
  return links.length < 2 ? [] : markCurrent(links, url)
}

/**
 * D86: the server user menu as groups split at dividers (no empty group);
 * `undefined` when the server sent none, so the host's
 * `createXitekit({ userMenu })` links apply. A sent menu, even an empty
 * one, replaces them.
 */
export function userMenuGroups(value: unknown, url: string | undefined): PageLink[][] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const seen = new Set<string>()
  const entries: ({ divider: true } | (Omit<PageLink, 'current'> & { active: boolean }))[] = []
  for (const entry of value.slice(0, MAX_USER_MENU)) {
    if (isRecord(entry) && entry.type === 'divider') {
      entries.push({ divider: true })
      continue
    }
    const link = isRecord(entry) && entry.type === 'item' ? readLink(entry) : undefined
    if (link && !seen.has(link.id)) {
      seen.add(link.id)
      entries.push(link)
    }
  }
  const marked = markCurrent(entries.filter((entry): entry is Omit<PageLink, 'current'> & { active: boolean } => !('divider' in entry)), url)
  const groups: PageLink[][] = [[]]
  let next = 0
  for (const entry of entries) {
    if ('divider' in entry) {
      if (groups[groups.length - 1]!.length > 0) {
        groups.push([])
      }
    } else {
      groups[groups.length - 1]!.push(marked[next++]!)
    }
  }
  return groups.filter((group) => group.length > 0)
}
