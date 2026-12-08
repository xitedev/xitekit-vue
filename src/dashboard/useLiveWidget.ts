import { router } from '@inertiajs/vue3'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { usePageContext, useXitekit } from '../context'
import { onStopChartRefresh, refreshDelay, validRefreshMs } from '../chart/refresh'
import { loadPartWidget, type LazyPartResult } from './lazy'

export type LiveState = 'loading' | 'forbidden' | 'not_found' | 'error' | undefined

export interface LiveWidget<T> {
  loaded: ShallowRef<LazyPartResult<T> | { state: 'loading' }>
  /** The load's state shown in place of the content; `undefined` once content shows. */
  state: ComputedRef<LiveState>
  stale: Ref<boolean>
  /** A refresh replaced the content (a first load or retry resets it). */
  refreshed: Ref<boolean>
  message: ComputedRef<string | undefined>
  canRetry: ComputedRef<boolean>
  /** `refreshMs` without `url` or out of bounds: the widget is invalid (fail closed). */
  badRefresh: ComputedRef<boolean>
  retry: () => void
}

/**
 * A lazy widget with live refresh (D56, D110): stats, list and progress
 * widgets (D119): one `GET {url}` per mount and per retry (never
 * before a 429's `Retry-After`); with `refreshMs`, in the `app` layout and
 * after a first success, a refresh every `refreshMs` while the page is
 * visible. A failed refresh keeps the shown content, marked stale, and backs
 * off; 403/404 and 401/419 drop it and stop. Timers stop on navigation to
 * another page, sign-out, a user change and unmount. `deps` names more
 * inputs of `read` whose change restarts the load.
 */
export function useLiveWidget<T>(
  widget: () => { url?: unknown; refreshMs?: unknown },
  lazy: () => boolean,
  read: (body: unknown) => T | undefined,
  deps?: () => unknown,
): LiveWidget<T> {
  const { options } = useXitekit()
  const { shared } = usePageContext()

  const loaded = shallowRef<LazyPartResult<T> | { state: 'loading' }>({ state: 'loading' })
  const stale = ref(false)
  const refreshed = ref(false)
  const refreshMs = computed(() => (lazy() ? validRefreshMs(widget().refreshMs) : undefined))
  const badRefresh = computed(() => widget().refreshMs !== undefined && refreshMs.value === undefined)
  const mayRefresh = computed(() => refreshMs.value !== undefined && shared.value?.layout?.kind === 'app')

  let controller: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let notBefore = 0
  let dueWhileHidden = false
  let live = false
  let mounted = false

  function stop(): void {
    live = false
    clearTimeout(timer)
    timer = undefined
    dueWhileHidden = false
    controller?.abort()
    controller = undefined
  }

  function schedule(): void {
    clearTimeout(timer)
    timer = undefined
    const every = refreshMs.value
    if (!live || every === undefined || loaded.value.state !== 'ready') {
      return
    }
    timer = setTimeout(tick, refreshDelay(every, failures, Math.max(0, notBefore - Date.now())))
  }

  function tick(): void {
    timer = undefined
    if (document.visibilityState === 'hidden') {
      dueWhileHidden = true
      return
    }
    void load(true)
  }

  function onVisibility(): void {
    if (live && dueWhileHidden && document.visibilityState === 'visible') {
      dueWhileHidden = false
      void load(true)
    }
  }

  function applyRefresh(result: LazyPartResult<T>): void {
    if (result.state === 'ready') {
      refreshed.value = true
      loaded.value = result
      stale.value = false
      failures = 0
      notBefore = 0
      return
    }
    if (result.state === 'forbidden' || result.state === 'not_found' || result.state === 'expired' || (result.state === 'error' && result.reason === 'refused')) {
      stale.value = false
      loaded.value = result
      stop()
      if (result.state === 'expired') {
        options.onSessionExpired(result.status)
      }
      return
    }
    failures += 1
    notBefore = result.state === 'error' && result.notBefore !== undefined ? result.notBefore : 0
    stale.value = true
  }

  async function load(refresh = false): Promise<void> {
    controller?.abort()
    const current = new AbortController()
    controller = current
    if (!refresh) {
      loaded.value = { state: 'loading' }
      stale.value = false
      refreshed.value = false
    }
    try {
      const result = await loadPartWidget(widget().url, read, { signal: current.signal, refresh })
      if (current.signal.aborted) {
        return
      }
      if (refresh) {
        applyRefresh(result)
      } else {
        loaded.value = result
        failures = 0
        notBefore = result.state === 'error' ? (result.notBefore ?? 0) : 0
        if (result.state === 'expired') {
          stop()
          options.onSessionExpired(result.status)
        }
      }
    } catch {
      if (!current.signal.aborted) {
        // Not an abort (a reader that threw): a first load shows the error state, a refresh goes stale.
        if (refresh) {
          applyRefresh({ state: 'error', reason: 'invalid' })
        } else {
          loaded.value = { state: 'error', reason: 'invalid' }
        }
      } else {
        return
      }
    }
    if (controller === current) {
      controller = undefined
      schedule()
    }
  }

  function start(): void {
    stop()
    failures = 0
    notBefore = 0
    stale.value = false
    if (lazy() && !badRefresh.value) {
      live = mayRefresh.value
      void load()
    }
  }

  let pageUrl = ''
  let offNavigate: (() => void) | undefined
  let offStop: (() => void) | undefined
  function onNavigate(): void {
    const url = window.location.href
    if (url === pageUrl) {
      return
    }
    pageUrl = url
    if (!lazy()) {
      return
    }
    stop()
    void nextTick(() => {
      if (mounted) {
        start()
      }
    })
  }

  onMounted(() => {
    mounted = true
    pageUrl = window.location.href
    offStop = onStopChartRefresh(stop)
    offNavigate = router.on('navigate', onNavigate)
    document.addEventListener('visibilitychange', onVisibility)
    start()
  })
  watch(
    () => [widget().url, widget().refreshMs, mayRefresh.value, deps?.()],
    (now, before) => {
      if (mounted && JSON.stringify(now) !== JSON.stringify(before)) {
        start()
      }
    },
  )
  watch(
    () => JSON.stringify(shared.value?.user ?? null),
    () => {
      if (mounted && lazy()) {
        start()
      }
    },
  )
  onBeforeUnmount(() => {
    mounted = false
    stop()
    offStop?.()
    offNavigate?.()
    document.removeEventListener('visibilitychange', onVisibility)
  })

  const state = computed<LiveState>(() => {
    if (!lazy() || badRefresh.value) {
      return undefined
    }
    const result = loaded.value
    switch (result.state) {
      case 'loading':
      case 'forbidden':
      case 'not_found':
        return result.state
      case 'ready':
        return undefined
      default:
        return 'error'
    }
  })
  const message = computed(() => (loaded.value.state === 'error' ? loaded.value.message : undefined))
  const canRetry = computed(() => loaded.value.state !== 'expired' && !(loaded.value.state === 'error' && loaded.value.reason === 'refused'))

  function retry(): void {
    const result = loaded.value
    if (result.state === 'error' && result.notBefore !== undefined && Date.now() < result.notBefore) {
      return
    }
    live = mayRefresh.value
    void load()
  }

  return { loaded, state, stale, refreshed, message, canRetry, badRefresh, retry }
}
