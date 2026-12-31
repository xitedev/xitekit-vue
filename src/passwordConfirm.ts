/**
 * Password confirmation before a protected call (D253 item 7).
 *
 * A prompting call (one the user started by a click or a submit) that
 * answers `423` with `X-Xitekit-Confirm: password` waits here while the
 * renderer's own dialog asks for the password. Several refused calls wait on
 * one dialog; once the endpoint's `204` has been read, each is sent again
 * exactly once by its caller (`http.ts`). Without a registered dialog (the
 * page carries no `xk.passwordConfirmation`) every `423` stays an ordinary
 * refusal.
 */

/** The D253 response header and its only value. */
export const CONFIRM_HEADER = 'X-Xitekit-Confirm'
/** The fixed confirmation endpoint (D253 item 3). */
export const CONFIRM_ENDPOINT = '/_xk/auth/confirm-password'

/** How a wait ended: confirmed (send again), refused (keep the `423`), or the session ended. */
export type ConfirmOutcome = { type: 'confirmed' } | { type: 'refused' } | { type: 'expired'; status: 401 | 419 }

/** The dialog: asked once per round of refused calls; `close` ends a round from outside (a navigation, the last waiting call gone). */
export interface PasswordConfirmer {
  open: () => Promise<ConfirmOutcome>
  close: () => void
}

let confirmer: PasswordConfirmer | undefined
let round: Promise<ConfirmOutcome> | undefined
let waiting = 0

/** Whether an answer asks for the password: `423` with `X-Xitekit-Confirm: password` (D253 item 1). */
export function asksForPassword(response: Pick<Response, 'status' | 'headers'>): boolean {
  return response.status === 423 && response.headers.get(CONFIRM_HEADER)?.trim().toLowerCase() === 'password'
}

/** Register the dialog (the app layout, while the page carries `xk.passwordConfirmation`); returns the unregister function. */
export function setPasswordConfirmer(next: PasswordConfirmer): () => void {
  confirmer = next
  return () => {
    if (confirmer === next) {
      confirmer = undefined
      next.close()
    }
  }
}

/**
 * Wait for the password: joins the open round or opens the dialog. `signal`
 * ends this caller's wait as refused (the modal form that started it was
 * closed); the dialog closes once no call waits on it.
 */
export async function awaitPassword(signal?: AbortSignal): Promise<ConfirmOutcome> {
  const dialog = confirmer
  if (!dialog || signal?.aborted) {
    return { type: 'refused' }
  }
  if (!round) {
    const opened = dialog.open().finally(() => {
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
      dialog.close()
    }
  }
}

/** Test helper: forget the dialog and any open round. */
export function resetPasswordConfirmation(): void {
  confirmer = undefined
  round = undefined
  waiting = 0
}
