import { router } from '@inertiajs/vue3'
import { forgetRecent } from './palette'
import { forgetShownToasts } from './toasts'
import { abortInboxPolls } from '../notifications/menuBadges'
import { stopChartRefreshes } from '../chart/refresh'
import { stopRealtime } from '../realtime'

/**
 * Signs out: forgets what this browser kept for the person (recent palette
 * pages, shown toast ids), posts to the logout endpoint and, once signed
 * out, clears Inertia's history so the back button cannot bring back pages
 * of the session (with `encryptHistory`, their props become unreadable).
 */
export function signOut(endpoint: string): void {
  forgetRecent()
  forgetShownToasts()
  abortInboxPolls()
  stopChartRefreshes()
  stopRealtime()
  router.post(endpoint, {}, { onSuccess: () => router.clearHistory() })
}
