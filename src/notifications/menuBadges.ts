import { shallowRef } from 'vue'

/**
 * Live menu badges (D75): `menuBadges` of the notifications answer, applied
 * over the badges `xk.menu` was built with until the next full visit. Only
 * the bell's own poll brings them (no timer of their own).
 */
export interface MenuBadge {
  text: string
  color?: string
}

export type MenuBadges = Readonly<Record<string, MenuBadge | null>>

const IDENTIFIER = /^[a-z0-9][a-z0-9_.-]*$/
const COLOR = /^[a-z][a-z0-9-]*$/
const BADGE_KEYS = new Set(['text', 'color'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readBadge(value: unknown): MenuBadge | null | undefined {
  if (value === null) {
    return null
  }
  if (!isRecord(value) || Object.keys(value).some((key) => !BADGE_KEYS.has(key))) {
    return undefined
  }
  const { text, color } = value
  if (typeof text !== 'string' || text.length < 1 || text.length > 32) {
    return undefined
  }
  if (color === undefined) {
    return { text }
  }
  return typeof color === 'string' && color.length <= 32 && COLOR.test(color) ? { text, color } : undefined
}

/** `notifications.schema.json` `menuBadges`; `undefined` when it breaks the schema (the whole answer is then refused). */
export function readMenuBadges(value: unknown): MenuBadges | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const entries = Object.entries(value)
  if (entries.length > 200) {
    return undefined
  }
  const badges: Record<string, MenuBadge | null> = Object.create(null) as Record<string, MenuBadge | null>
  for (const [id, raw] of entries) {
    const badge = readBadge(raw)
    if (id.length > 191 || !IDENTIFIER.test(id) || badge === undefined) {
      return undefined
    }
    badges[id] = badge
  }
  return badges
}

/** The live badges of the menu shown now; empty after every full visit. */
export const liveMenuBadges = shallowRef<MenuBadges>({})

let stamp = 0

/** The moment a request starts: an answer to it applies only if no full visit or user change came after. */
export function menuBadgesStamp(): number {
  return stamp
}

/** A full visit landed (its `xk.menu` replaces everything) or the user changed: older answers are dropped. */
export function resetMenuBadges(): void {
  stamp += 1
  liveMenuBadges.value = {}
}

/** Applies an answer's badges, merged over the live ones (an absent id keeps what it has). */
export function applyMenuBadges(badges: MenuBadges, startedAt: number): boolean {
  if (startedAt !== stamp) {
    return false
  }
  liveMenuBadges.value = { ...liveMenuBadges.value, ...badges }
  return true
}

const pollAborts = new Set<() => void>()

/** The bell registers how to abort its poll on its way; returns the unregister function. */
export function onAbortInboxPoll(abort: () => void): () => void {
  pollAborts.add(abort)
  return () => pollAborts.delete(abort)
}

/** Sign-out or another user: a poll on its way is aborted (D75 item 3), and its badges are dropped. */
export function abortInboxPolls(): void {
  for (const abort of pollAborts) {
    abort()
  }
  resetMenuBadges()
}

/** 401, 403 or 419 on the poll: the live badges go, the built ones show again. */
export function clearMenuBadges(): void {
  liveMenuBadges.value = {}
}
