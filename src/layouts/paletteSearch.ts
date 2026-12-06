import { router } from '@inertiajs/vue3'
import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { usePageContext, useXitekit } from '../context'
import { isIconToken } from '../dashboard/cells'
import { isIdentifier } from '../dashboard/model'
import { getJson, retryNotBefore } from '../http'
import { safeEndpoint, safeLocalHref } from '../security/href'

/**
 * Server search of the command palette (D79): `GET /_xk/palette?q=` while
 * the palette is open and `xk.palette.search` is on. Results are never
 * stored; only the renderer's own recent pages are kept.
 */

export interface PaletteSearchResult {
  id: string
  title: string
  subtitle?: string
  icon?: string
  action: { url: string } | { event: string }
}

export interface PaletteSearchModule {
  id: string
  title: string
  icon?: string
  items: PaletteSearchResult[]
  cursor?: string
}

const CURSOR = /^[A-Za-z0-9._~-]{1,512}$/
const EVENT = /^[a-z][a-z0-9_.:-]*$/
// C0, DEL and C1 controls (D41): a term with one is never sent.
// eslint-disable-next-line no-control-regex -- control characters are what it refuses
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/
// Unicode White_Space (JS `\s` also matches U+FEFF, which is not).
const WS = '[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]'
const TRIM = new RegExp(`^${WS}+|${WS}+$`, 'gu')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const RESULT_KEYS = new Set(['id', 'title', 'subtitle', 'icon', 'action'])
const MODULE_KEYS = new Set(['id', 'title', 'icon', 'items', 'cursor'])

function closed(value: Record<string, unknown>, keys: ReadonlySet<string>): boolean {
  return Object.keys(value).every((key) => keys.has(key))
}

/** `plainText`: a string of at most 4000 characters. */
function plain(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 4000
}

/** `xk.palette` (`paletteSettings`): the least term length when the search is on, `undefined` otherwise. */
export function paletteMinLength(settings: unknown): number | undefined {
  if (!isRecord(settings) || settings.search !== true) {
    return undefined
  }
  const min = settings.minLength
  if (min === undefined) {
    return 2
  }
  return typeof min === 'number' && Number.isInteger(min) && min >= 1 && min <= 10 ? min : undefined
}

/** The term as sent: trimmed of Unicode White_Space, 1 to 200 code points, at least `min`, no control character. */
export function paletteTerm(input: string, min: number): string | undefined {
  const term = input.replace(TRIM, '')
  const length = [...term].length
  return length >= min && length >= 1 && length <= 200 && !CONTROL.test(term) ? term : undefined
}

/** `GET {endpoint}?q=` (and `&module=&cursor=` for the next page of one module), each value `encodeURIComponent`-encoded. */
export function paletteTarget(endpoint: string, term: string, next?: { module: string; cursor: string }): string | undefined {
  const base = safeEndpoint(endpoint)
  if (base === undefined) {
    return undefined
  }
  let url = `${base}?q=${encodeURIComponent(term)}`
  if (next !== undefined) {
    url += `&module=${encodeURIComponent(next.module)}&cursor=${encodeURIComponent(next.cursor)}`
  }
  return safeLocalHref(url)
}

function readResult(value: unknown): PaletteSearchResult | undefined {
  if (!isRecord(value) || !closed(value, RESULT_KEYS) || !isIdentifier(value.id) || !plain(value.title) || !isRecord(value.action)) {
    return undefined
  }
  const action = value.action
  let read: PaletteSearchResult['action']
  if (Object.keys(action).length === 1 && typeof action.url === 'string') {
    const url = safeLocalHref(action.url)
    if (url === undefined) {
      return undefined
    }
    read = { url }
  } else if (Object.keys(action).length === 1 && typeof action.event === 'string' && action.event.length <= 191 && EVENT.test(action.event)) {
    read = { event: action.event }
  } else {
    return undefined
  }
  const result: PaletteSearchResult = { id: value.id, title: value.title, action: read }
  if (value.subtitle !== undefined) {
    if (!plain(value.subtitle)) {
      return undefined
    }
    if (value.subtitle !== '') {
      result.subtitle = value.subtitle
    }
  }
  if (isIconToken(value.icon)) {
    result.icon = value.icon
  }
  return result
}

/**
 * A `paletteResponse`; `undefined` when it breaks its definition (more than
 * 20 modules or 50 results, duplicate ids, unknown keys, a bad result or
 * cursor), so a
 * broken answer shows nothing rather than part of it. Modules without
 * results are left out.
 */
export function readPaletteResponse(body: unknown): PaletteSearchModule[] | undefined {
  if (!isRecord(body) || Object.keys(body).length !== 1 || !Array.isArray(body.modules) || body.modules.length > 20) {
    return undefined
  }
  const modules: PaletteSearchModule[] = []
  const ids = new Set<string>()
  for (const entry of body.modules as unknown[]) {
    if (!isRecord(entry) || !closed(entry, MODULE_KEYS) || !isIdentifier(entry.id) || ids.has(entry.id) || !plain(entry.title) || !Array.isArray(entry.items) || entry.items.length > 50) {
      return undefined
    }
    ids.add(entry.id)
    const cursor = entry.cursor
    if (cursor !== undefined && cursor !== null && (typeof cursor !== 'string' || !CURSOR.test(cursor))) {
      return undefined
    }
    const items: PaletteSearchResult[] = []
    const seen = new Set<string>()
    for (const raw of entry.items as unknown[]) {
      const item = readResult(raw)
      if (item === undefined || seen.has(item.id)) {
        return undefined
      }
      seen.add(item.id)
      // A result without a title has nothing to show.
      if (item.title.trim() !== '') {
        items.push(item)
      }
    }
    if (items.length === 0) {
      continue
    }
    const module: PaletteSearchModule = { id: entry.id, title: entry.title, items }
    if (isIconToken(entry.icon)) {
      module.icon = entry.icon
    }
    if (typeof cursor === 'string') {
      module.cursor = cursor
    }
    modules.push(module)
  }
  return modules
}

/** D79 item 4: debounced, one request in flight, answers for older terms or from before a visit or user change dropped. */
export function usePaletteSearch(open: Ref<boolean>, input: Ref<string>) {
  const { shared } = usePageContext()
  const { options } = useXitekit()
  const minLength = computed(() => paletteMinLength(shared.value?.palette))
  const modules = shallowRef<PaletteSearchModule[]>([])
  const loading = ref(false)
  let term: string | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let epoch = 0
  let pausedUntil = 0
  let forbidden = false

  function reset(): void {
    epoch += 1
    clearTimeout(timer)
    controller?.abort()
    controller = undefined
    term = undefined
    modules.value = []
    loading.value = false
  }

  async function ask(sent: string, next?: { module: string; cursor: string }): Promise<void> {
    const target = paletteTarget(options.endpoints.palette, sent, next)
    if (target === undefined) {
      return
    }
    controller?.abort()
    const current = new AbortController()
    controller = current
    const started = epoch
    loading.value = true
    try {
      const answer = await getJson(target, { signal: current.signal })
      if (started !== epoch || term !== sent) {
        return
      }
      if (answer === 'network') {
        return
      }
      if (answer.status === 429) {
        pausedUntil = retryNotBefore(answer) ?? Date.now()
        return
      }
      if (answer.status === 401 || answer.status === 419) {
        reset()
        options.onSessionExpired(answer.status)
        return
      }
      if (answer.status === 403) {
        forbidden = true
        modules.value = []
        return
      }
      const read = answer.status === 200 && answer.json ? readPaletteResponse(answer.body) : undefined
      if (read === undefined) {
        return
      }
      if (next === undefined) {
        modules.value = read
        return
      }
      // A "load more" answer adds only the asked module's new items.
      const more = read.find((module) => module.id === next.module)
      modules.value = modules.value.map((module) => {
        if (module.id !== next.module) {
          return module
        }
        if (more === undefined) {
          return { ...module, cursor: undefined }
        }
        const shown = new Set(module.items.map((item) => item.id))
        const updated: PaletteSearchModule = { ...module, items: [...module.items, ...more.items.filter((item) => !shown.has(item.id))] }
        if (more.cursor === undefined) {
          delete updated.cursor
        } else {
          updated.cursor = more.cursor
        }
        return updated
      })
    } catch {
      // Aborted: a newer term, a close, a visit or unmount.
    } finally {
      if (controller === current) {
        controller = undefined
        loading.value = false
      }
    }
  }

  watch([open, input, minLength], () => {
    clearTimeout(timer)
    const min = minLength.value
    const next = open.value && min !== undefined && !forbidden ? paletteTerm(input.value, min) : undefined
    if (next === undefined) {
      if (term !== undefined || modules.value.length > 0) {
        reset()
      }
      return
    }
    if (next === term) {
      return
    }
    controller?.abort()
    term = next
    modules.value = []
    timer = setTimeout(() => {
      if (Date.now() < pausedUntil) {
        return
      }
      void ask(next)
    }, 200)
  })

  function loadMore(id: string): void {
    const module = modules.value.find((entry) => entry.id === id)
    if (term === undefined || module?.cursor === undefined || controller !== undefined || Date.now() < pausedUntil) {
      return
    }
    void ask(term, { module: id, cursor: module.cursor })
  }

  // Answers that started before a page visit or a change of user are dropped; 403 lasts until the next visit.
  const offNavigate = router.on('navigate', () => {
    forbidden = false
    reset()
  })
  watch(
    () => shared.value?.user?.id,
    () => reset(),
  )
  onScopeDispose(() => {
    offNavigate()
    reset()
  })

  return { modules, loading, loadMore }
}
