import { getJson, postJson, retryNotBefore, type JsonAnswer } from '../http'

/**
 * The idle-session warning (D244 item 4): a deadline per tab, a status
 * check before every warning (another tab of the same session, or a call
 * this tab did not count, may have extended it), a dialog `warnSeconds`
 * before the end with "stay" (the keep-alive `POST`, only on the user's
 * click) and hand-over to session expiry once the server says the session
 * ended. Nothing here extends a session by itself: the status call is
 * passive on the server, and the expiry hand-over runs only after a `401`
 * or `419`.
 */

/** `xk.session` (D244 item 1). */
export interface IdleSettings {
  idleSeconds: number
  warnSeconds?: number
}

/** The renderer's lead when `warnSeconds` is absent (D244 item 1). */
export const DEFAULT_WARN_SECONDS = 120
/** While the dialog is open the status is asked again at most this often (D244 item 4). */
export const RECHECK_MS = 15_000

export type IdlePhase = 'quiet' | 'warning' | 'ended'

export interface IdleView {
  phase: IdlePhase
  /** Whole seconds left on the countdown while warning. */
  secondsLeft: number
  /** A keep-alive is on its way. */
  staying: boolean
  /** The last keep-alive failed (not a 401/419); the dialog stays and the user may try again. */
  failed: boolean
  /** Epoch ms before which "stay" may not be tried again after a 429. */
  retryAt?: number
}

export interface IdleWatchOptions {
  settings: IdleSettings
  /** `GET` and `POST` target (`endpoints.session`). */
  endpoint: string
  /** Hand over to session expiry (the plugin's `onSessionExpired`). */
  onExpired: (status: 401 | 419) => void
  /** Called on every state change. */
  onChange: (view: IdleView) => void
  now?: () => number
  hidden?: () => boolean
  fetch?: typeof fetch
  setTimer?: (callback: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
}

/** Whether `xk.session` is usable: whole seconds inside the contract's ranges (D244 item 1). */
export function validIdleSettings(settings: IdleSettings | undefined): settings is IdleSettings {
  if (!settings) return false
  const { idleSeconds, warnSeconds } = settings
  const whole = (value: unknown, min: number, max: number): boolean =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
  return whole(idleSeconds, 900, 86_400) && (warnSeconds === undefined || whole(warnSeconds, 30, 600))
}

/** After a successful "stay", one check this much later: a passive request in flight may have written the old mark back (D244). */
export const CONFIRM_STAY_MS = 5_000
/** No check runs sooner than this after the previous one. */
const MIN_CHECK_MS = 1_000

export interface IdleWatch {
  /** A request of this tab extended the session (a page visit or partial reload). */
  touch: () => void
  /** The user chose "stay signed in". */
  stay: () => Promise<void>
  /** The tab became visible again: check once if a check is due. */
  visible: () => void
  /** Stop every timer and request (unmount, sign-out, another user). */
  stop: () => void
  view: () => IdleView
  /** The watch handed over to session expiry; a new watch must start if the page survives. */
  ended: () => boolean
}

function remainingOf(answer: JsonAnswer | 'network'): number | undefined {
  if (answer === 'network' || answer.status !== 200 || typeof answer.body !== 'object' || answer.body === null) {
    return undefined
  }
  const remaining = (answer.body as Record<string, unknown>).remaining
  return typeof remaining === 'number' && Number.isInteger(remaining) && remaining >= 0 && remaining <= 86_400 ? remaining : undefined
}

function expiryStatus(answer: JsonAnswer | 'network'): 401 | 419 | undefined {
  return answer !== 'network' && (answer.status === 401 || answer.status === 419) ? answer.status : undefined
}

export function createIdleWatch(options: IdleWatchOptions): IdleWatch {
  const now = options.now ?? (() => Date.now())
  const hidden = options.hidden ?? (() => typeof document !== 'undefined' && document.visibilityState === 'hidden')
  const setTimer = options.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms))
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  const idleMs = options.settings.idleSeconds * 1000
  const warnMs = (options.settings.warnSeconds ?? DEFAULT_WARN_SECONDS) * 1000

  let deadline = now() + idleMs
  let state: IdleView = { phase: 'quiet', secondsLeft: 0, staying: false, failed: false }
  let checkTimer: unknown
  let tickTimer: unknown
  let checking: AbortController | undefined
  let checkDue = false
  let stopped = false

  const emit = (): void => options.onChange({ ...state })
  const secondsLeft = (): number => Math.max(0, Math.ceil((deadline - now()) / 1000))

  function clearTimers(): void {
    if (checkTimer !== undefined) clearTimer(checkTimer)
    if (tickTimer !== undefined) clearTimer(tickTimer)
    checkTimer = undefined
    tickTimer = undefined
  }

  function expire(status: 401 | 419): void {
    if (stopped) return
    stop()
    state = { ...state, phase: 'ended', staying: false }
    emit()
    options.onExpired(status)
  }

  function schedule(): void {
    clearTimers()
    if (stopped) return
    if (state.phase === 'quiet') {
      checkTimer = setTimer(check, Math.max(0, deadline - warnMs - now()))
      return
    }
    // Warning: a countdown tick every second, a status check every 15 s and at the deadline.
    tickTimer = setTimer(tick, 1000)
    checkTimer = setTimer(check, Math.min(RECHECK_MS, Math.max(MIN_CHECK_MS, deadline - now())))
  }

  function tick(): void {
    tickTimer = undefined
    if (stopped || state.phase !== 'warning') return
    state = { ...state, secondsLeft: secondsLeft() }
    emit()
    tickTimer = setTimer(tick, 1000)
  }

  function settle(remaining: number): void {
    deadline = now() + remaining * 1000
    if (remaining * 1000 > warnMs) {
      state = { phase: 'quiet', secondsLeft: 0, staying: false, failed: false }
    } else {
      state = { ...state, phase: 'warning', secondsLeft: secondsLeft() }
    }
    emit()
    schedule()
  }

  async function check(): Promise<void> {
    checkTimer = undefined
    if (stopped) return
    if (hidden()) {
      // A hidden tab asks nothing; it checks once when it is visible again.
      checkDue = true
      return
    }
    checkDue = false
    checking?.abort()
    const controller = new AbortController()
    checking = controller
    let answer: JsonAnswer | 'network'
    try {
      answer = await getJson(options.endpoint, { signal: controller.signal, fetch: options.fetch })
    } catch {
      return
    }
    if (stopped || checking !== controller) return
    checking = undefined
    const ended = expiryStatus(answer)
    if (ended !== undefined) {
      expire(ended)
      return
    }
    const remaining = remainingOf(answer)
    if (remaining === 0) {
      // Nothing left: the session ends now, whatever the backend answered (D244).
      expire(401)
      return
    }
    if (remaining !== undefined) {
      settle(remaining)
      return
    }
    if (answer !== 'network' && answer.status === 404) {
      // No session endpoint on this backend: never warn from a guess.
      stop()
      state = { phase: 'quiet', secondsLeft: 0, staying: false, failed: false }
      emit()
      return
    }
    // No usable answer: keep this tab's own estimate and ask again later (not before Retry-After).
    if (deadline - now() <= warnMs && state.phase === 'quiet') {
      state = { ...state, phase: 'warning', secondsLeft: secondsLeft() }
      emit()
    }
    clearTimers()
    if (state.phase === 'warning') {
      tickTimer = setTimer(tick, 1000)
    }
    const notBefore = retryNotBefore(answer, now())
    checkTimer = setTimer(check, Math.max(RECHECK_MS, notBefore === undefined ? 0 : notBefore - now()))
  }

  function abortCheck(): void {
    checking?.abort()
    checking = undefined
  }

  async function stay(): Promise<void> {
    if (stopped || state.staying || (state.retryAt !== undefined && state.retryAt > now())) return
    abortCheck()
    state = { ...state, staying: true, failed: false }
    emit()
    let answer: JsonAnswer | 'network'
    try {
      answer = await postJson(options.endpoint, {}, { fetch: options.fetch })
    } catch {
      answer = 'network'
    }
    if (stopped) return
    const ended = expiryStatus(answer)
    if (ended !== undefined) {
      expire(ended)
      return
    }
    const remaining = remainingOf(answer)
    if (remaining !== undefined && remaining > 0) {
      state = { ...state, staying: false, retryAt: undefined }
      settle(remaining)
      clearTimers()
      if (state.phase === 'warning') {
        tickTimer = setTimer(tick, 1000)
      }
      checkTimer = setTimer(check, CONFIRM_STAY_MS)
      return
    }
    const retryAt = retryNotBefore(answer, now())
    state = { ...state, staying: false, failed: true, ...(retryAt === undefined ? {} : { retryAt }) }
    emit()
  }

  function touch(): void {
    if (stopped) return
    abortCheck()
    deadline = now() + idleMs
    if (state.phase !== 'quiet') {
      state = { phase: 'quiet', secondsLeft: 0, staying: false, failed: false }
      emit()
    }
    schedule()
  }

  function visible(): void {
    if (stopped) return
    if (checkDue || state.phase === 'warning' || deadline - warnMs <= now()) {
      clearTimers()
      void check()
    }
  }

  function stop(): void {
    stopped = true
    clearTimers()
    checking?.abort()
    checking = undefined
  }

  schedule()
  return { touch, stay, visible, stop, view: () => ({ ...state }), ended: () => state.phase === 'ended' }
}

/** `m:ss` for the countdown in `ui.session.expiring_body`. */
export function formatCountdown(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** What to announce politely: once when the warning opens, then at 60 and 10 seconds (D244 item 4). */
export function shouldAnnounce(previous: IdleView | undefined, next: IdleView): boolean {
  if (next.phase !== 'warning') return false
  if (previous?.phase !== 'warning') return true
  return [60, 10].some((mark) => previous.secondsLeft > mark && next.secondsLeft <= mark)
}
