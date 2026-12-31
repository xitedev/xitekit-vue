import { router } from '@inertiajs/vue3'
import { ref } from 'vue'

/**
 * Password confirmation before a protected call (D253 item 7).
 *
 * A prompting call (one the user started by a click or a submit) that
 * answers `423` with `X-Xitekit-Confirm: password` waits here while the
 * renderer's own dialog asks for the password. Several refused calls wait on
 * one dialog; once the endpoint's `204` has been read, each is sent again
 * exactly once by its caller (`http.ts`). Without a registered dialog (the
 * page carries no `xk.passwordConfirmation`) every `423` stays an ordinary
 * refusal, and so does a `423` that arrives after the user went to another
 * page: no prompt and no replay on a page the call did not start on.
 */

/** The D253 response header and its only value. */
export const CONFIRM_HEADER = 'X-Xitekit-Confirm'
/** The fixed confirmation endpoint (D253 item 3). */
export const CONFIRM_ENDPOINT = '/_xk/auth/confirm-password'

/** How a wait ended: confirmed (send again), refused (keep the `423`), or the session ended. */
export type ConfirmOutcome = { type: 'confirmed' } | { type: 'refused' } | { type: 'expired'; status: 401 | 419 }

/** The dialog: opened once per round of refused calls; `end` ends a round from outside. */
export interface PasswordConfirmer {
  /** `trigger`: the element focused when the first refused call was sent, refocused on close. */
  open: (trigger: HTMLElement | null) => Promise<ConfirmOutcome>
  end: (outcome: ConfirmOutcome) => void
}

let confirmer: PasswordConfirmer | undefined
let round: Promise<ConfirmOutcome> | undefined
let waiting = 0
let epoch = 0
let lastPath: string | undefined
let listening = false

/**
 * The D244 idle warning is open: the password dialog steps aside under it
 * (the warning goes over it) and comes back after "stay".
 */
export const sessionWarningShown = ref(false)

function pathOf(url: string | undefined): string | undefined {
  if (url === undefined) return undefined
  try {
    return new URL(url, 'http://localhost').pathname
  } catch {
    return undefined
  }
}

function listen(): void {
  if (listening || typeof document === 'undefined') return
  listening = true
  lastPath = typeof window === 'undefined' ? undefined : window.location.pathname
  // A visit to another page (a link, back or forward; not a partial reload of this one) ends every wait.
  router.on('navigate', (event) => {
    const path = pathOf((event as CustomEvent<{ page?: { url?: string } }>).detail.page?.url)
    if (path !== lastPath) {
      lastPath = path
      epoch += 1
      confirmer?.end({ type: 'refused' })
    }
  })
}

/** The page a call starts on; `sendConfirmed` compares it before prompting and before the retry. */
export function navigationEpoch(): number {
  listen()
  return epoch
}

/** Whether an answer asks for the password: `423` with `X-Xitekit-Confirm: password` (D253 item 1). */
export function asksForPassword(response: Pick<Response, 'status' | 'headers'>): boolean {
  return response.status === 423 && response.headers.get(CONFIRM_HEADER) === 'password'
}

/** Register the dialog (the app layout, while the page carries `xk.passwordConfirmation`); returns the unregister function. */
export function setPasswordConfirmer(next: PasswordConfirmer): () => void {
  listen()
  confirmer?.end({ type: 'refused' })
  confirmer = next
  return () => {
    if (confirmer === next) {
      confirmer = undefined
      next.end({ type: 'refused' })
    }
  }
}

/** End the open round from outside: the idle-session hand-over ends every wait with its `401` or `419`. */
export function endPasswordConfirmation(outcome: ConfirmOutcome): void {
  confirmer?.end(outcome)
}

/**
 * Wait for the password: joins the open round or opens the dialog. `signal`
 * ends this caller's wait as refused (the modal form that started it was
 * closed); the dialog closes once no call waits on it.
 */
export async function awaitPassword(signal?: AbortSignal, trigger: HTMLElement | null = null): Promise<ConfirmOutcome> {
  const dialog = confirmer
  if (!dialog || signal?.aborted) {
    return { type: 'refused' }
  }
  if (!round) {
    const opened = dialog.open(trigger).finally(() => {
      if (round === opened) {
        round = undefined
      }
    })
    round = opened
  }
  const current = round
  waiting += 1
  let leave: (() => void) | undefined
  const left = new Promise<ConfirmOutcome>((resolve) => {
    if (!signal) return
    leave = () => resolve({ type: 'refused' })
    signal.addEventListener('abort', leave, { once: true })
  })
  try {
    return await Promise.race([current, left])
  } finally {
    if (leave) signal?.removeEventListener('abort', leave)
    waiting -= 1
    if (waiting === 0 && round === current) {
      // Nobody waits any more (every caller left): the dialog has nothing to confirm.
      dialog.end({ type: 'refused' })
    }
  }
}

/** Test helper: forget the dialog and any open round. */
export function resetPasswordConfirmation(): void {
  confirmer = undefined
  round = undefined
  waiting = 0
  sessionWarningShown.value = false
}
