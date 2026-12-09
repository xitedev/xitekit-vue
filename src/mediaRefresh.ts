import { router } from '@inertiajs/vue3'
import type { InjectionKey } from 'vue'

/**
 * D134 item 1 (D171 caps the lifetime at 15 minutes): a signed media URL
 * stops working after its lifetime, and "a renderer that needs the file again
 * reloads the payload that carries it". A read-only image that fails to load
 * (a lazy thumbnail scrolled into view late, a page left open) asks the owner
 * of its payload for fresh URLs: a lazy table widget refetches its own rows
 * (it provides `MEDIA_REFRESH`), everything else is one Inertia reload of the
 * current page.
 *
 * Bounded: every failing image of a burst shares one refresh, and the same
 * payload is refreshed at most once every `MEDIA_REFRESH_INTERVAL_MS`, so an
 * image that keeps failing (a file that is really gone) costs at most one
 * refresh per interval and never a loop. Form file fields do not call this,
 * so nothing reloads under a form being edited.
 */
export const MEDIA_REFRESH_INTERVAL_MS = 5 * 60 * 1000

export const MEDIA_REFRESH: InjectionKey<() => void> = Symbol('xitekit.mediaRefresh')

/**
 * A refresh handler that runs `refresh` once per burst and at most once per
 * interval. `refresh` answers whether it started one; only a started refresh
 * counts towards the interval.
 */
export function throttledMediaRefresh(refresh: () => boolean): () => void {
  let last: number | undefined
  let scheduled = false
  return () => {
    if (scheduled || (last !== undefined && Date.now() - last < MEDIA_REFRESH_INTERVAL_MS)) {
      return
    }
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      if (refresh()) {
        last = Date.now()
      }
    })
  }
}

const pages = new Map<string, () => void>()

/** The default handler: reload the current page, throttled per page path. */
export function onMediaError(): void {
  if (typeof window === 'undefined') {
    return
  }
  const path = `${window.location.pathname}${window.location.search}`
  let handler = pages.get(path)
  if (handler === undefined) {
    if (pages.size >= 100) {
      pages.clear()
    }
    // An async visit (Inertia's reload): it never cancels a visit the user started.
    handler = throttledMediaRefresh(() => {
      router.reload()
      return true
    })
    pages.set(path, handler)
  }
  handler()
}

/** Tests only: forget the pages already reloaded. */
export function resetMediaRefresh(): void {
  pages.clear()
}
