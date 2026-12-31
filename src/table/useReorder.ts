import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { answerMessage, postJson, retryNotBefore } from '../http'
import { safeLocalHref } from '../security/href'
import type { Row, TableData } from '../spec'
import { useCallFeedback } from './callFeedback'
import { useCommandLock } from './commandLock'
import { moveRow, reorderRequest, reorderTarget, type ReorderRequest } from './protocol'

/** Statuses whose `{message}` a refused move shows (D92, D93). */
const MESSAGE_STATUSES = [400, 403, 404] as const

/**
 * Row reorder for `sortableRows` tables, pages (D93) and lazy widgets (D92)
 * alike: every move is `POST {endpoint}/reorder` with `{op: "order", keys}`
 * naming only rows on screen (two adjacent keys for move up / down, every
 * row on screen for a drag), success 204.
 *
 * The move is shown at once (`rows`) and rolled back on any failure. Then
 * `onEnd(reload)`: the rows are loaded again, except after a session expiry
 * (401/419) and a 429 (`throttled` until `Retry-After` passes). A 400, 403 or
 * 404 shows the server's `{message}`, else the state text; after a 403 or
 * 404 the controls stay off (`refused`) until the owner resets it (the next
 * full answer). The call holds the app's command lock: one at a time.
 */
export function useReorder(options: { endpoint: () => unknown; data: () => TableData; onEnd: (reload: boolean, expired: boolean) => void }) {
  const { fail, failAnswer, failGeneric } = useCallFeedback()
  const { t } = useXitekitI18n()
  const lock = useCommandLock()
  const owner = Symbol('reorder')

  /** The rows in their optimistic order while a call is on its way. */
  const rows = shallowRef<Row[]>()
  /** A call is on its way. */
  const busy = ref(false)
  /** A 403 or 404 refused a move: no more until the table is answered in full again. */
  const refused = ref(false)
  /** A 429: no move before `Retry-After` has passed. */
  const throttled = ref(false)
  let controller: AbortController | undefined
  let throttleTimer: ReturnType<typeof setTimeout> | undefined

  watch(
    () => options.data(),
    () => {
      rows.value = undefined
    },
  )

  function stateText(status: number): string {
    return t(status === 403 ? 'ui.state.forbidden' : status === 404 ? 'ui.state.not_found' : 'ui.state.error')
  }

  async function send(request: ReorderRequest | undefined, optimistic: Row[]): Promise<void> {
    if (lock.current.value !== undefined || busy.value) {
      return
    }
    const target = safeLocalHref(reorderTarget(options.endpoint()))
    if (request === undefined || target === undefined) {
      failGeneric()
      return
    }
    const claim = { owner, id: 'reorder' }
    lock.current.value = claim
    busy.value = true
    rows.value = optimistic
    controller = new AbortController()
    let reload = true
    let expired = false
    try {
      const answer = await postJson(target, request, { signal: controller.signal, readStatuses: MESSAGE_STATUSES, prompt: true })
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        rows.value = undefined
        if (answer !== 'network' && (MESSAGE_STATUSES as readonly number[]).includes(answer.status)) {
          fail(answerMessage(answer) ?? stateText(answer.status))
          refused.value = answer.status !== 400
        } else {
          failAnswer(answer)
        }
        if (answer !== 'network' && (answer.status === 401 || answer.status === 419)) {
          reload = false
          expired = true
        }
        const notBefore = retryNotBefore(answer)
        if (notBefore !== undefined) {
          reload = false
          throttled.value = true
          clearTimeout(throttleTimer)
          throttleTimer = setTimeout(() => (throttled.value = false), Math.max(0, notBefore - Date.now()))
        }
      }
    } catch {
      // Aborted: the table unmounted.
      return
    } finally {
      controller = undefined
      busy.value = false
      if (lock.current.value === claim) {
        lock.current.value = undefined
      }
    }
    options.onEnd(reload, expired)
  }

  function current(): Row[] {
    return rows.value ?? options.data().rows
  }

  /** Move up / down: the row and its neighbour on screen, in their new order; never past the rows on screen. */
  function move(index: number, op: 'up' | 'down'): void {
    const list = current()
    const to = op === 'up' ? index - 1 : index + 1
    const row = list[index]
    const neighbour = list[to]
    if (row === undefined || neighbour === undefined) {
      return
    }
    void send(reorderRequest('order', op === 'up' ? [row.key, neighbour.key] : [neighbour.key, row.key]), moveRow(list, index, to))
  }

  /** Drag and drop: the row at `from` dropped at `to`; every row on screen in the new order. */
  function drop(from: number, to: number): void {
    const list = current()
    if (from === to || list[from] === undefined || list[to] === undefined) {
      return
    }
    const next = moveRow(list, from, to)
    void send(
      reorderRequest(
        'order',
        next.map((row) => row.key),
      ),
      next,
    )
  }

  onBeforeUnmount(() => {
    controller?.abort()
    clearTimeout(throttleTimer)
  })

  return { rows, busy, refused, throttled, move, drop }
}
