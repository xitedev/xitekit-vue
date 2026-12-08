import { TOAST_ICONS } from '../icons/defaults'
import type { Toast } from '../spec'

const COLORS = {
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'error',
} as const

/** Shape passed to Nuxt UI `useToast().add()`. */
export interface NuxtToastInput {
  id: string
  title: string
  description?: string
  color: (typeof COLORS)[keyof typeof COLORS]
  icon: string
  duration: number
}

/**
 * Maps a spec flash toast (`shared.xk.notify[]`) to a Nuxt UI toast.
 * `timeout` is in milliseconds and `null` keeps the toast until dismissed
 * (spec `notifications.schema.json#/$defs/toast`); Nuxt UI `duration` is in
 * milliseconds too. The spec does not say what a missing `timeout` means;
 * the renderer uses the Nuxt UI default (5 s).
 */
export function toNuxtToast(toast: Toast): NuxtToastInput {
  const out: NuxtToastInput = {
    id: `xk-${toast.id}`,
    title: toast.message,
    color: COLORS[toast.type],
    icon: TOAST_ICONS[toast.type],
    duration: toast.timeout === null ? Number.POSITIVE_INFINITY : (toast.timeout ?? 5000),
  }
  if (toast.description) {
    out.description = toast.description
  }
  return out
}

/** How many toast ids are remembered (oldest are forgotten first). */
export const SHOWN_TOAST_LIMIT = 200
const STORAGE_KEY = 'xitekit:shown-toasts'

// Server toast ids are unique (§8.9), so an id seen once is never shown again
// in this tab: not after a remount, and not when Inertia restores a history
// entry (back/forward) whose props still carry the old `xk.notify`. The set
// lives at module level and is mirrored to sessionStorage so a reload of a
// restored entry does not replay it either.
const shownToasts = new Set<string>()
/** Ids claimed by this document (not loaded from storage). */
const claimedHere = new Set<string>()
let storageLoaded = false

function sessionStore(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage
  } catch {
    return undefined
  }
}

function loadShown(): void {
  if (storageLoaded) {
    return
  }
  storageLoaded = true
  try {
    const stored: unknown = JSON.parse(sessionStore()?.getItem(STORAGE_KEY) ?? '[]')
    if (Array.isArray(stored)) {
      for (const id of stored.slice(-SHOWN_TOAST_LIMIT)) {
        if (typeof id === 'string') {
          shownToasts.add(id)
        }
      }
    }
  } catch {
    // Unreadable storage: keep the in-memory set only.
  }
}

/**
 * Marks a toast id as shown. Returns `false` when it was shown before in
 * this tab, `true` the first time.
 */
export function claimToast(id: string): boolean {
  loadShown()
  if (shownToasts.has(id)) {
    return false
  }
  shownToasts.add(id)
  claimedHere.add(id)
  for (const oldest of shownToasts) {
    if (shownToasts.size <= SHOWN_TOAST_LIMIT) {
      break
    }
    shownToasts.delete(oldest)
    claimedHere.delete(oldest)
  }
  try {
    sessionStore()?.setItem(STORAGE_KEY, JSON.stringify([...shownToasts]))
  } catch {
    // Storage full or blocked: the in-memory set still deduplicates.
  }
  return true
}

/** Forgets every shown toast id (memory and sessionStorage): on an actor change (`forgetActor`), and in tests. */
export function forgetShownToasts(): void {
  shownToasts.clear()
  claimedHere.clear()
  storageLoaded = false
  try {
    sessionStore()?.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to forget.
  }
}

/**
 * Forgets the ids a previous document stored, keeping those claimed since
 * this page load: on a full load that starts with `clearHistory`.
 */
export function forgetStoredToasts(): void {
  shownToasts.clear()
  for (const id of claimedHere) {
    shownToasts.add(id)
  }
  storageLoaded = true
  try {
    sessionStore()?.setItem(STORAGE_KEY, JSON.stringify([...shownToasts]))
  } catch {
    // Nothing to forget.
  }
}
