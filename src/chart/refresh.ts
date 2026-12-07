/**
 * Live chart refresh (D78 "Lazy and live"): a page-wide cap on the widget
 * requests in flight, first loads ahead of refreshes, and the backoff of a
 * failed refresh.
 */

export const MAX_WIDGET_REQUESTS = 4
const HOUR = 3_600_000
/** `setTimeout` fires at once past 2^31 - 1 ms; no wait is longer than this. */
export const MAX_TIMER_MS = 2_147_483_647
/** A `Retry-After` is honoured up to a day. */
const MAX_RETRY_AFTER_MS = 86_400_000

interface Waiter {
  first: boolean
  grant: (release: () => void) => void
}

let inFlight = 0
const waiting: Waiter[] = []

function pump(): void {
  while (inFlight < MAX_WIDGET_REQUESTS && waiting.length > 0) {
    const index = waiting.findIndex((waiter) => waiter.first)
    const [next] = waiting.splice(index < 0 ? 0 : index, 1)
    inFlight += 1
    let released = false
    next!.grant(() => {
      if (!released) {
        released = true
        inFlight -= 1
        pump()
      }
    })
  }
}

/**
 * Waits for one of the page's request slots; resolves with the function that
 * frees it. A first load goes ahead of every queued refresh. Rejects when
 * `signal` aborts before a slot is free.
 */
export function widgetSlot(first: boolean, signal?: AbortSignal): Promise<() => void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const waiter: Waiter = {
      first,
      grant: (release) => {
        signal?.removeEventListener('abort', onAbort)
        resolve(release)
      },
    }
    function onAbort(): void {
      const index = waiting.indexOf(waiter)
      if (index >= 0) {
        waiting.splice(index, 1)
      }
      reject(signal!.reason)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    waiting.push(waiter)
    pump()
  })
}

/** Requests in flight and queued now (for tests). */
export function widgetSlotUsage(): { inFlight: number; waiting: number } {
  return { inFlight, waiting: waiting.length }
}

/**
 * Milliseconds until the next refresh: `refreshMs` after a success; after
 * `failures` failed refreshes in a row, doubling up to
 * `min(10 × refreshMs, 1 hour)`, and never before `Retry-After` (honoured
 * up to a day, so a huge header cannot overflow the timer).
 */
export function refreshDelay(refreshMs: number, failures: number, retryAfterMs = 0): number {
  const cap = Math.min(10 * refreshMs, HOUR)
  const backoff = failures === 0 ? refreshMs : Math.min(refreshMs * 2 ** Math.min(failures, 20), cap)
  return Math.min(Math.max(backoff, refreshMs, Math.min(retryAfterMs, MAX_RETRY_AFTER_MS)), MAX_TIMER_MS)
}

/** `refreshMs` as the spec allows it (an integer from 15000 to 3600000, D78, D110), else none. */
export function validRefreshMs(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 15_000 && value <= HOUR ? value : undefined
}

const stops = new Set<() => void>()

/** A live chart registers how to stop; returns the unregister function. */
export function onStopChartRefresh(stop: () => void): () => void {
  stops.add(stop)
  return () => stops.delete(stop)
}

/** Sign-out: every live chart stops polling. */
export function stopChartRefreshes(): void {
  for (const stop of [...stops]) {
    stop()
  }
}
