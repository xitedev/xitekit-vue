import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { usePageContext, useXitekit, useXitekitI18n } from '../context'
import { subscribeRealtime } from '../realtime'
import { getJson, postJson } from '../http'
import { safeLocalHref } from '../security/href'
import { normalizeErrors, type NormalizedErrors } from '../spec'
import { useCallFeedback } from './callFeedback'
import { useCommandLock } from './commandLock'
import { bulkTarget, readRunProgress, readRunStarted, runTarget, type BulkCommand, type LockedState, type RunProgress } from './protocol'

/** Milliseconds between two progress polls (§3: about every second). */
export const RUN_POLL_INTERVAL = 1000
/** Polls before the renderer stops watching a run (about ten minutes). */
export const RUN_POLL_LIMIT = 600
/** Milliseconds between two polls while the run's channel pushes progress (D82). */
export const RUN_POLL_REALTIME_INTERVAL = 5000

/**
 * Bulk commands (`table.actions`, §3, §8.3.1): `POST {endpoint}/actions/{key}`
 * with `{fields, background, state?}` (no key list: the server runs on the
 * selection it stored), answered with `{runId, progress?}`. Until the
 * progress says `finished`, `GET {endpoint}/actions/runs/{runId}` is polled
 * about every second, at most `RUN_POLL_LIMIT` times; polling stops when the
 * table unmounts. The rows are loaded again when the run ends (finished, the
 * poll limit, or a failed poll).
 *
 * The start call holds the app's command lock (`commandLock.ts`), like a
 * row action; polling does not, but this table runs one bulk command at a
 * time. A 422 answer of a command with fields is handed back to the caller
 * (the fields dialog shows it); other failures, and a 422 of a command
 * without fields, show an error toast.
 */
export function useBulkRun(options: { endpoint: () => unknown; onEnd: () => void }) {
  const { t } = useXitekitI18n()
  const { options: xitekitOptions } = useXitekit()
  const { shared } = usePageContext()
  const { failAnswer, failGeneric, notify } = useCallFeedback()
  const lock = useCommandLock()
  const owner = Symbol('bulk-run')

  /** Key of the command running in this table, if any. */
  const running = shallowRef<string>()
  const progress = shallowRef<RunProgress>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let alive = true
  /** Leaves the run's channel (D82); set while subscribed. */
  let leave: (() => void) | undefined
  let pollTarget: string | undefined
  let pollsLeft = 0
  /** Bumped by `stop()`: a poll of an older chain drops its answer. */
  let chain = 0
  let pollInFlight = false
  /** A pushed `finished` came while a poll was on its way: poll again right after it. */
  let confirmAfter = false

  function stop(): void {
    chain += 1
    clearTimeout(timer)
    timer = undefined
    controller?.abort()
    controller = undefined
    leave?.()
    leave = undefined
    pollTarget = undefined
    pollInFlight = false
    confirmAfter = false
  }

  /**
   * D82: a pushed `runProgress` shows at once when it moves forward; a
   * `finished` one is confirmed by one `GET` before the result shows (HTTP
   * is the authority). Payloads that break `runProgress` or go backwards are
   * ignored, and so is anything once the run has ended.
   */
  function pushed(payload: unknown): void {
    const next = readRunProgress(payload)
    const current = progress.value
    if (!alive || running.value === undefined || pollTarget === undefined || next === undefined || (current !== undefined && (next.done < current.done || next.failed < current.failed))) {
      return
    }
    if (next.finished) {
      if (pollInFlight) {
        confirmAfter = true
      } else {
        clearTimeout(timer)
        poll(pollTarget, pollsLeft, 0)
      }
      return
    }
    progress.value = { ...next, finished: false }
  }

  function end(final?: RunProgress): void {
    stop()
    running.value = undefined
    progress.value = undefined
    if (final?.finished) {
      notify(
        t('ui.table.run_done'),
        final.failed > 0 ? 'warning' : 'success',
        final.failed > 0 ? t('ui.table.run_failed', { count: final.failed }) : undefined,
      )
    }
    if (alive) {
      options.onEnd()
    }
  }

  function poll(target: string, left: number, delay = leave === undefined ? RUN_POLL_INTERVAL : RUN_POLL_REALTIME_INTERVAL): void {
    pollTarget = target
    pollsLeft = left
    const mine = chain
    timer = setTimeout(async () => {
      if (!alive || mine !== chain) {
        return
      }
      const current = new AbortController()
      controller = current
      pollInFlight = true
      try {
        const answer = await getJson(target, { signal: current.signal })
        if (!alive || mine !== chain) {
          return
        }
        pollInFlight = false
        if (answer === 'network' || answer.status !== 200) {
          failAnswer(answer)
          end()
          return
        }
        const next = readRunProgress(answer.body)
        if (next === undefined) {
          failGeneric()
          end()
          return
        }
        const shown = progress.value
        // Counts never step back on screen (a push may be ahead of the poll).
        progress.value = shown !== undefined && !next.finished && (next.done < shown.done || next.failed < shown.failed) ? shown : next
        if (next.finished) {
          end(next)
        } else if (left <= 1) {
          notify(t('ui.table.run_progress', { done: next.done, total: next.total }), 'info')
          end()
        } else if (confirmAfter) {
          confirmAfter = false
          poll(target, left - 1, 0)
        } else {
          poll(target, left - 1)
        }
      } catch {
        // Aborted: the run ended or the table unmounted.
      } finally {
        if (mine === chain && controller === current) {
          pollInFlight = false
        }
      }
    }, delay)
  }

  /**
   * Starts `command` with `fields`. Resolves to the 422 errors by field when
   * the server refused the fields (nothing ran), else to `undefined`.
   */
  async function run(command: BulkCommand, fields: Record<string, unknown>, state?: LockedState): Promise<NormalizedErrors | undefined> {
    if (running.value !== undefined || lock.current.value !== undefined) {
      return undefined
    }
    const target = safeLocalHref(bulkTarget(options.endpoint(), command.key))
    if (target === undefined) {
      failGeneric()
      return undefined
    }
    const claim = { owner, id: `bulk:${command.key}` }
    lock.current.value = claim
    running.value = command.key
    const body: Record<string, unknown> = { fields, background: command.background }
    if (state !== undefined) {
      body.state = state
    }
    controller = new AbortController()
    try {
      const answer = await postJson(target, body, { signal: controller.signal })
      if (answer !== 'network' && answer.status === 422 && answer.json) {
        const errors = normalizeErrors(answer.body)
        if (Object.values(errors).some((list) => list.length > 0)) {
          running.value = undefined
          if (command.fields.length === 0) {
            // No dialog to show it in: a refusal under the command key (a
            // stale `state` token, D66) is an error toast with its message.
            failAnswer(answer)
            // The rows and `meta.selection` come again, with a new `state`.
            options.onEnd()
            return undefined
          }
          return errors
        }
      }
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        running.value = undefined
        failAnswer(answer)
        return undefined
      }
      const started = readRunStarted(answer.body)
      const target_ = started ? safeLocalHref(runTarget(options.endpoint(), started.runId)) : undefined
      if (started === undefined || (target_ === undefined && started.progress?.finished !== true)) {
        failGeneric()
        end()
        return undefined
      }
      progress.value = started.progress
      if (started.progress?.finished === true) {
        end(started.progress)
      } else {
        if (command.realtime === true) {
          // A refused subscription falls back to polling every second.
          let refused = false
          let stopChannel: (() => void) | undefined = undefined
          stopChannel = subscribeRealtime(xitekitOptions.realtime, `xk.run.${started.runId}`, 'xk.run.progress', pushed, () => {
            refused = true
            // Only this run's channel: a late refusal never touches a later run.
            if (leave !== undefined && leave === stopChannel) {
              leave()
              leave = undefined
            }
          })
          if (refused) {
            stopChannel?.()
          } else {
            leave = stopChannel
          }
        }
        poll(target_!, RUN_POLL_LIMIT)
      }
      return undefined
    } catch {
      // Aborted: the table unmounted.
      return undefined
    } finally {
      if (lock.current.value === claim) {
        lock.current.value = undefined
      }
    }
  }

  // D82: a change of user leaves the run's channel; polling (HTTP, scoped to the new user) carries on.
  watch(
    () => JSON.stringify(shared.value?.user ?? null),
    () => {
      leave?.()
      leave = undefined
    },
  )

  onBeforeUnmount(() => {
    alive = false
    stop()
  })

  return { running, progress, run }
}
