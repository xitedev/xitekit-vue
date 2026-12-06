import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { postJson } from '../http'
import { safeLocalHref } from '../security/href'
import type { Row, TableData } from '../spec'
import { useXitekitI18n } from '../context'
import { useCallFeedback } from './callFeedback'
import { useCommandLock } from './commandLock'
import { moveRow, reorderRequest, reorderTarget, type ReorderRequest } from './protocol'

const WIDGET_MESSAGES = [400, 403, 404] as const

/**
 * Row reorder for `sortableRows` tables (§8.3.2, D34): `POST {endpoint}/reorder`
 * with `{op: "up" | "down", key}` (the move buttons) or `{op: "order", keys}`
 * (drag and drop: every key of the page in its new order), success 204.
 *
 * The move is shown at once (`rows`) and rolled back on any failure, with an
 * error toast; the rows are loaded again after every call, so the order on
 * screen is the server's. A move past the edge of the page is sent without
 * an optimistic step (the neighbour is on another page). The call holds the
 * app's command lock, like a row action: one at a time.
 */
export function useReorder(options: {
  endpoint: () => unknown
  data: () => TableData
  onEnd: () => void
  /**
   * A lazy widget (D92): moves send `{op: "order", keys}` of the two rows on
   * screen, the rows are re-requested after every call except 401/419 and 429,
   * and a 400/403/404 shows the server's `{message}`.
   */
  widget?: () => boolean
}) {
  const { fail, failAnswer, failGeneric } = useCallFeedback()
  const { t } = useXitekitI18n()
  const lock = useCommandLock()
  const owner = Symbol('reorder')

  /** The rows in their optimistic order while a call is on its way. */
  const rows = shallowRef<Row[]>()
  let controller: AbortController | undefined

  watch(
    () => options.data(),
    () => {
      rows.value = undefined
    },
  )

  async function send(request: ReorderRequest | undefined, optimistic?: Row[]): Promise<void> {
    if (lock.current.value !== undefined) {
      return
    }
    const target = safeLocalHref(reorderTarget(options.endpoint()))
    if (request === undefined || target === undefined) {
      failGeneric()
      return
    }
    const claim = { owner, id: 'reorder' }
    lock.current.value = claim
    rows.value = optimistic
    controller = new AbortController()
    try {
      const answer = await postJson(target, request, { signal: controller.signal, readStatuses: options.widget?.() === true ? WIDGET_MESSAGES : undefined })
      const failed = answer === 'network' || answer.status < 200 || answer.status >= 300
      if (failed) {
        rows.value = undefined
      }
      if (options.widget?.() !== true) {
        if (failed) {
          failAnswer(answer)
        }
        options.onEnd()
        return
      }
      if (failed && answer !== 'network' && (answer.status === 400 || answer.status === 403 || answer.status === 404)) {
        const message = bodyMessage(answer.body)
        fail(t(answer.status === 403 ? 'ui.state.forbidden' : answer.status === 404 ? 'ui.state.not_found' : 'ui.state.error'), message === undefined ? [] : [message])
      } else if (failed) {
        failAnswer(answer)
      }
      // D92: no re-request after a session expiry or a 429 (the rollback already shows the old order).
      if (!failed || answer === 'network' || (answer.status !== 401 && answer.status !== 419 && answer.status !== 429)) {
        options.onEnd()
      }
    } catch {
      // Aborted: the table unmounted.
    } finally {
      controller = undefined
      if (lock.current.value === claim) {
        lock.current.value = undefined
      }
    }
  }

  function bodyMessage(body: unknown): string | undefined {
    const message = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>).message : undefined
    return typeof message === 'string' && message.length <= 4000 && message.trim() !== '' ? message : undefined
  }

  function current(): Row[] {
    return rows.value ?? options.data().rows
  }

  /** The move buttons. */
  function move(index: number, op: 'up' | 'down'): void {
    const list = current()
    const row = list[index]
    if (row === undefined) {
      return
    }
    const to = op === 'up' ? index - 1 : index + 1
    if (options.widget?.() === true) {
      // D92: the two adjacent rows on screen in their new order; never past the rows on screen.
      const neighbour = list[to]
      if (neighbour === undefined) {
        return
      }
      void send(reorderRequest('order', op === 'up' ? [row.key, neighbour.key] : [neighbour.key, row.key]), moveRow(list, index, to))
      return
    }
    void send(reorderRequest(op, [row.key]), to >= 0 && to < list.length ? moveRow(list, index, to) : undefined)
  }

  /** Drag and drop: the row at `from` dropped at `to`. */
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

  onBeforeUnmount(() => controller?.abort())

  return { rows, move, drop }
}
