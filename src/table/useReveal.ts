import { onBeforeUnmount, shallowReactive } from 'vue'
import { postJson } from '../http'
import { isSafeKey, safeLocalHref } from '../security/href'
import { useCallFeedback } from './callFeedback'
import { readRevealResponse, revealId, revealTarget, type RevealedValue } from './protocol'

/**
 * Reveal of masked cells (§6a.5, §8.16): `POST {endpoint}/reveal` with
 * `{key, column}` as a plain-JSON call (D24 headers, D25 target). The value
 * is kept here, in memory, only after a 2xx answer whose body is a valid
 * `{value}`; until then, and after any failure (403, 404, 422, 429, 5xx, a
 * network error, a broken body), the cell shows its mask and nothing else.
 * `hide` drops the value at once. Every revealed value is dropped when the
 * rows change (`clear`) and when the table unmounts. The audit entry is the
 * server's job; each click is one call.
 */
export function useReveal(endpoint: () => unknown) {
  const { failAnswer, failGeneric } = useCallFeedback()
  const revealed = shallowReactive(new Map<string, RevealedValue>())
  const loading = shallowReactive(new Set<string>())
  /** Bumped by `clear`: answers to calls sent before it are dropped. */
  let generation = 0
  const controllers = new Set<AbortController>()

  async function reveal(rowKey: unknown, column: string): Promise<void> {
    const target = safeLocalHref(revealTarget(endpoint()))
    if (!isSafeKey(rowKey) || target === undefined) {
      failGeneric()
      return
    }
    const id = revealId(rowKey, column)
    if (loading.has(id) || revealed.has(id)) {
      return
    }
    const sentIn = generation
    const controller = new AbortController()
    controllers.add(controller)
    loading.add(id)
    try {
      const answer = await postJson(target, { key: rowKey, column }, { signal: controller.signal, prompt: true })
      if (sentIn !== generation) {
        return
      }
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        failAnswer(answer)
        return
      }
      const body = readRevealResponse(answer.body)
      if (body === undefined) {
        failGeneric()
        return
      }
      revealed.set(id, body.value)
    } catch {
      // Aborted: the rows changed or the table unmounted.
    } finally {
      controllers.delete(controller)
      if (sentIn === generation) {
        loading.delete(id)
      }
    }
  }

  function hide(rowKey: string | number, column: string): void {
    revealed.delete(revealId(rowKey, column))
  }

  function clear(): void {
    generation += 1
    for (const controller of controllers) {
      controller.abort()
    }
    controllers.clear()
    revealed.clear()
    loading.clear()
  }

  function value(rowKey: string | number, column: string): { value: RevealedValue } | undefined {
    const id = revealId(rowKey, column)
    return revealed.has(id) ? { value: revealed.get(id)! } : undefined
  }

  function isLoading(rowKey: string | number, column: string): boolean {
    return loading.has(revealId(rowKey, column))
  }

  onBeforeUnmount(clear)

  return { reveal, hide, clear, value, isLoading }
}
