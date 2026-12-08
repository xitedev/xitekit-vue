import type { Router } from '@inertiajs/core'
import { useToast } from '@nuxt/ui/composables/useToast'
import { stopChartRefreshes } from '../chart/refresh'
import { forgetCodeTrail } from '../form/codeTrail'
import { abortInboxPolls } from '../notifications/menuBadges'
import { stopRealtime } from '../realtime'
import { readSharedProps } from '../spec'
import { forgetRecent } from './palette'
import { forgetShownToasts, forgetStoredToasts } from './toasts'

type ToastState = ReturnType<typeof useToast>

/**
 * Who is signed in, as a comparable key: `guest`, or the user's `id`. A user
 * without an `id` (outside the contract) is keyed by the whole object, so a
 * change of any of its values counts as another actor.
 */
export function actorKey(xk: unknown): string {
  const user = readSharedProps(xk)?.user
  if (user === null || user === undefined) {
    return 'guest'
  }
  const id = (user as { id?: unknown }).id
  return id === undefined || id === null ? `user?:${JSON.stringify(user)}` : `user:${JSON.stringify(id)}`
}

/** Toast ids of the visit whose page answer is being applied (set by that visit's `onBeforeUpdate`). */
let answering: ReadonlySet<string> = new Set()
let toastState: ToastState | undefined

/** The app's Nuxt UI toast state, captured inside the app's context (`createXitekit` install). */
export function useActorToasts(state: ToastState): void {
  toastState = state
}

/**
 * Forgets what the renderer kept for the previous actor (docs/security.md
 * §7): recent palette pages, shown toast ids and the toasts on screen, the
 * phone-code trail (D109), and every live poll, refresh and subscription.
 * Inertia clears its history itself on a `clearHistory` page. `keep`: toasts
 * that announce the visit whose answer this is (only the page listener
 * passes them, `carryToasts`); a direct call (sign-out) drops every toast.
 */
export function forgetActor(keep: ReadonlySet<string> = new Set()): void {
  forgetRecent()
  forgetShownToasts()
  forgetCodeTrail()
  abortInboxPolls()
  stopChartRefreshes()
  stopRealtime()
  if (keep.size === 0) {
    answering = new Set()
  }
  // At once, not through `remove` (which keeps it for its closing animation).
  // A toast added in this same tick is still queued inside Nuxt UI and shows after.
  const { toasts } = toastState ?? useToast()
  toasts.value = toasts.value.filter((shown) => keep.has(String(shown.id)))
}

/**
 * Visit options for a visit that toasts announce (a save's message before
 * its redirect): the toasts stay when that visit's own page answer is
 * another actor's page (a sign-in, impersonation). Bound to that answer
 * only: Inertia calls `onBeforeUpdate` right before the `beforeUpdate`
 * event of the same response (a 409 follow-up visit inherits it); a visit
 * that is cancelled or fails never sets it. `toasts`: what Nuxt UI's
 * `useToast().add` returned.
 */
export function carryToasts(toasts: readonly ({ id?: unknown } | undefined)[]): { onBeforeUpdate?: () => void } {
  const ids = new Set(toasts.flatMap((toast) => (toast?.id === undefined ? [] : [String(toast.id)])))
  if (ids.size === 0) {
    return {}
  }
  return {
    onBeforeUpdate: () => {
      answering = ids
    },
  }
}

/**
 * Watches every page the server sends: an answer for another actor (another
 * user, a guest signing in, a sign-out) or one the server marks with
 * `clearHistory` (the first page after an actor change) makes the renderer
 * forget the previous actor before the page renders. A full page load
 * starts with empty memory; when its page carries `clearHistory`, what
 * storage kept is forgotten too (shown toast ids of this load stay, so its
 * own toasts are not shown again). Back and forward restore pages of the
 * same history and change nothing.
 */
export function listenForActor(router: Pick<Router, 'on'>): () => void {
  let last: string | undefined
  const offUpdate = router.on('beforeUpdate', (event) => {
    // Consumed first, so nothing of it is left for another answer.
    const keep = answering
    answering = new Set()
    const page = event.detail.page
    const now = 'xk' in page.props ? actorKey(page.props.xk) : last
    if (page.clearHistory === true || (last !== undefined && now !== last)) {
      forgetActor(keep)
    }
    last = now
  })
  const offNavigate = router.on('navigate', (event) => {
    const { page, type } = event.detail
    const now = 'xk' in page.props ? actorKey(page.props.xk) : undefined
    if (type !== 'initial') {
      // Back or forward into this app from a full load (a restored tab): start counting from here.
      last ??= now
      return
    }
    last = now
    if (page.clearHistory === true) {
      forgetRecent()
      forgetStoredToasts()
      forgetCodeTrail()
    }
  })
  return () => {
    offUpdate()
    offNavigate()
    answering = new Set()
  }
}
