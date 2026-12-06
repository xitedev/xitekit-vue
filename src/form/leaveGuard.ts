import { router } from '@inertiajs/vue3'
import { shallowRef } from 'vue'
import type { CommandConfirm } from '../table/commands'

/**
 * The unsaved-changes guard of D73 items 10 and 11. Every mounted form
 * registers here; the guard asks when
 * - a page form with `page.confirmDirtyLeave` (default on, never on an
 *   `auth.*` preset) is on the page, and it or any form stacked on it is
 *   dirty; or
 * - no page form is on the page, and a dirty modal form with
 *   `modal.confirmDirtyClose` is open.
 *
 * An in-app Inertia visit away from the page is cancelled and asked about
 * (`LeaveConfirm`); closing the tab, a reload or an outside link gets the
 * browser's own `beforeunload` prompt. Not guarded: prefetches, partial
 * reloads and state-keeping reloads of the same URL, the history (back and
 * forward pass, which D73 allows), visits started through `passVisit` (a
 * form's own save and the navigation after it), Inertia location visits
 * (the asset-version reload of D30), and everything after `disarmLeaveGuard`
 * (session expiry, 401 / 419).
 */
export interface LeaveGuardEntry {
  /** A page form: `true` when its `confirmDirtyLeave` guard is on. */
  page?: boolean
  /** A modal form with `confirmDirtyClose: true`. */
  confirmClose?: boolean
  dirty: () => boolean
}

type PendingVisit = { href: string; method: string; data: unknown; replace: boolean; preserveScroll: boolean; preserveState: boolean }

const entries = new Set<LeaveGuardEntry>()
let passing = false
let disarmed = false
let stop: (() => void) | undefined

/** The visit waiting for "stay" or "leave". */
export const pendingLeave = shallowRef<PendingVisit>()

export function leaveConfirm(t: (key: string) => string): CommandConfirm {
  return { message: t('ui.state.unsaved_changes'), confirmLabel: t('ui.action.leave'), cancelLabel: t('ui.action.stay'), danger: true }
}

/** Whether leaving the page now would lose changes. */
export function leaveGuarded(): boolean {
  if (disarmed) {
    return false
  }
  const list = [...entries]
  const pages = list.filter((entry) => entry.page !== undefined)
  if (pages.length > 0) {
    return pages.some((entry) => entry.page === true) && list.some((entry) => entry.dirty())
  }
  return list.some((entry) => entry.confirmClose === true && entry.dirty())
}

/** Runs `start` (which starts an Inertia visit synchronously) past the guard. */
export function passVisit(start: () => void): void {
  passing = true
  try {
    start()
  } finally {
    passing = false
  }
}

/** Session gone (401, 419) or a hard load the app starts itself: nothing is asked any more on this page. */
export function disarmLeaveGuard(): void {
  disarmed = true
}

function samePage(url: URL): boolean {
  return url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search
}

function install(): () => void {
  const offBefore = router.on('before', (event) => {
    const visit = event.detail.visit
    if (passing || (visit as { prefetch?: boolean }).prefetch === true || !leaveGuarded()) {
      return
    }
    if (samePage(visit.url) && (visit.only.length > 0 || visit.except.length > 0 || visit.preserveState === true)) {
      return
    }
    event.preventDefault()
    pendingLeave.value = {
      href: visit.url.href,
      method: visit.method,
      data: visit.data,
      replace: visit.replace,
      preserveScroll: visit.preserveScroll === true,
      preserveState: visit.preserveState === true,
    }
  })
  const onUnload = (event: BeforeUnloadEvent): void => {
    if (leaveGuarded()) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  const onLocation = (): void => disarmLeaveGuard()
  window.addEventListener('beforeunload', onUnload)
  document.addEventListener('inertia:location', onLocation)
  return () => {
    offBefore()
    window.removeEventListener('beforeunload', onUnload)
    document.removeEventListener('inertia:location', onLocation)
  }
}

/** Registers a form with the guard; the returned function unregisters it. */
export function registerLeaveGuard(entry: LeaveGuardEntry): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }
  if (entries.size === 0) {
    disarmed = false
    stop = install()
  }
  entries.add(entry)
  return () => {
    entries.delete(entry)
    if (entries.size === 0) {
      stop?.()
      stop = undefined
      pendingLeave.value = undefined
    }
  }
}

/** "Leave": the cancelled visit runs again, past the guard. */
export function confirmLeave(): void {
  const visit = pendingLeave.value
  pendingLeave.value = undefined
  if (visit === undefined) {
    return
  }
  passVisit(() =>
    router.visit(visit.href, {
      method: visit.method as 'get',
      data: visit.data as never,
      replace: visit.replace,
      preserveScroll: visit.preserveScroll,
      preserveState: visit.preserveState,
    }),
  )
}

/** "Stay": the visit is dropped. */
export function stayOnPage(): void {
  pendingLeave.value = undefined
}
