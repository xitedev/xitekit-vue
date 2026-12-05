import { computed, onBeforeUnmount, shallowReactive, shallowRef, watch } from 'vue'
import { postJson } from '../http'
import { safeLocalHref } from '../security/href'
import type { Row, TableData } from '../spec'
import { useCallFeedback } from './callFeedback'
import { isSelectableRow, keyId, readSelection, selectionRequest, selectionTarget, type SelectionRequest, type SelectionState } from './protocol'

const EMPTY: SelectionState = Object.freeze({ count: 0, showSelected: false }) as SelectionState

/**
 * Server-side row selection (§3, §8.3.1, Q17): every change is a plain-JSON
 * `POST {endpoint}/selection` (`add`, `remove`, `all`, `clear`,
 * `toggleShowSelected`), and the state shown is the server's: the count and
 * `showSelected` of the latest answer, replaced by `meta.selection` whenever
 * new rows arrive. Nothing changes on screen before the server answers; a
 * failure shows an error toast and leaves everything as it was.
 *
 * The spec answers with a count, not with the selected keys. Which rows show
 * a tick is remembered here, from the calls this table made: the keys added
 * (or, after `all`, the keys removed since). It is forgotten when the server
 * says nothing is selected. A selection the server kept from an earlier visit
 * shows its count with no row ticked (see the PR's open questions).
 *
 * `toggleShowSelected` changes which rows the server returns: `onRows` asks
 * the owner to load them again.
 */
export function useSelection(options: {
  endpoint: () => unknown
  data: () => TableData
  enabled: () => boolean
  /** Rows must be loaded again (after `toggleShowSelected`). */
  onRows: () => void
  /** Another call of this table is on its way (one at a time). */
  blocked: () => boolean
}) {
  const { failAnswer, failGeneric } = useCallFeedback()

  /** The latest answer of a selection call, until new rows bring `meta.selection`. */
  const answered = shallowRef<SelectionState>()
  const busy = shallowRef(false)
  /** `keys`: the ticked keys; `all`: every key except those listed. */
  const mode = shallowRef<'keys' | 'all'>('keys')
  const marked = shallowReactive(new Set<string>())
  let controller: AbortController | undefined

  const fromMeta = computed(() => readSelection((options.data().meta as unknown as Record<string, unknown>).selection) ?? EMPTY)
  const state = computed(() => answered.value ?? fromMeta.value)

  function forget(): void {
    mode.value = 'keys'
    marked.clear()
  }

  watch(
    () => options.data(),
    () => {
      answered.value = undefined
      if (fromMeta.value.count === 0) {
        forget()
      }
    },
  )

  function isChecked(row: Row): boolean {
    if (!isSelectableRow(row) || state.value.count === 0) {
      return false
    }
    const id = keyId(row.key)
    return mode.value === 'all' ? !marked.has(id) : marked.has(id)
  }

  const pageRows = computed(() => (options.enabled() ? options.data().rows.filter(isSelectableRow) : []))
  const pageState = computed<boolean | 'indeterminate'>(() => {
    const checked = pageRows.value.filter(isChecked).length
    if (checked === 0) {
      return false
    }
    return checked === pageRows.value.length ? true : 'indeterminate'
  })

  async function send(request: SelectionRequest | undefined, applied: () => void): Promise<boolean> {
    const target = safeLocalHref(selectionTarget(options.endpoint()))
    if (!options.enabled() || busy.value || options.blocked()) {
      return false
    }
    if (request === undefined || target === undefined) {
      failGeneric()
      return false
    }
    controller = new AbortController()
    busy.value = true
    try {
      const answer = await postJson(target, request, { signal: controller.signal })
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        failAnswer(answer)
        return false
      }
      const next = readSelection(answer.body)
      if (next === undefined) {
        failGeneric()
        return false
      }
      answered.value = next
      applied()
      if (next.count === 0) {
        forget()
      }
      return true
    } catch {
      // Aborted: the table unmounted.
      return false
    } finally {
      busy.value = false
      controller = undefined
    }
  }

  function setRow(row: Row, checked: boolean): void {
    if (!isSelectableRow(row)) {
      return
    }
    const id = keyId(row.key)
    void send(selectionRequest(checked ? 'add' : 'remove', [row.key]), () => mark([id], checked))
  }

  /** Ticks (or unticks) `ids` in the remembered set. */
  function mark(ids: string[], checked: boolean): void {
    const listed = mode.value === 'all' ? !checked : checked
    for (const id of ids) {
      if (listed) {
        marked.add(id)
      } else {
        marked.delete(id)
      }
    }
  }

  /** The header checkbox: every selectable row of the page, ticked or not. */
  function setPage(checked: boolean): void {
    const rows = pageRows.value.filter((row) => isChecked(row) !== checked)
    if (rows.length === 0) {
      return
    }
    void send(
      selectionRequest(
        checked ? 'add' : 'remove',
        rows.map((row) => row.key),
      ),
      () => mark(rows.map((row) => keyId(row.key)), checked),
    )
  }

  function selectAll(): void {
    void send(selectionRequest('all'), () => {
      mode.value = 'all'
      marked.clear()
    })
  }

  function clear(): void {
    void send(selectionRequest('clear'), forget)
  }

  async function toggleShowSelected(): Promise<void> {
    if (await send(selectionRequest('toggleShowSelected'), () => undefined)) {
      options.onRows()
    }
  }

  onBeforeUnmount(() => controller?.abort())

  return { state, busy, isChecked, pageState, pageRows, setRow, setPage, selectAll, clear, toggleShowSelected }
}
