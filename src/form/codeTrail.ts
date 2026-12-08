import { safeLocalHref } from '../security/href'

/**
 * Where "Send a new code" goes on a D109 code page when the page sends no
 * `back` link: the number form this app showed last (its local URL), and when
 * the wait on each code page ends. Memory only: a full reload forgets both,
 * and then the control is not shown. Neither is secret (no number, no code).
 */
let numberForm: string | undefined
const deadlines = new Map<string, number>()

/** A number form (sign-in by code, phone sign-up, reset by phone) is on screen. */
export function rememberNumberForm(href: string): void {
  numberForm = safeLocalHref(href)
  deadlines.clear()
}

export function lastNumberForm(): string | undefined {
  return numberForm
}

/** The end of the wait on the code page at `path`, started on its first show. */
export function resendDeadline(path: string, seconds: number, now = Date.now()): number {
  let deadline = deadlines.get(path)
  if (deadline === undefined) {
    deadline = now + seconds * 1000
    deadlines.set(path, deadline)
  }
  return deadline
}

/** On an actor change (`forgetActor`), and in tests. */
export function forgetCodeTrail(): void {
  numberForm = undefined
  deadlines.clear()
}
