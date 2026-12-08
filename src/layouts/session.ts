import { router } from '@inertiajs/vue3'
import { forgetActor } from './actor'

/**
 * Signs out: forgets what this browser kept for the person (`forgetActor`:
 * recent palette pages, shown toast ids and toasts, live polls), posts to
 * the logout endpoint and, once signed out, clears Inertia's history so the back button cannot bring back pages
 * of the session (with `encryptHistory`, their props become unreadable).
 */
export function signOut(endpoint: string): void {
  forgetActor()
  router.post(endpoint, {}, { onSuccess: () => router.clearHistory() })
}
