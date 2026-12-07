import { router } from '@inertiajs/vue3'

interface StartedVisit {
  method?: string
  url?: URL
  only?: readonly string[]
  except?: readonly string[]
  prefetch?: boolean
  async?: boolean
  preserveState?: unknown
}

interface NetworkFailure {
  name?: string
  code?: string
  url?: string
}

/** Status 0 of the error component: the renderer's own offline page. */
export const OFFLINE_STATUS = 0

/**
 * The offline page: a navigation (an Inertia GET of a whole new page, not a
 * reload, partial reload, prefetch or async visit) whose request gets no
 * answer at all shows the error component with status 0 at the URL that was
 * asked for, keeping the brand and locale of the page before. Saves,
 * commands and background reloads keep their own handling: a form that
 * loses its connection keeps its values and says so in place.
 */
export function listenForOffline(errorComponent: string): () => void {
  if (typeof document === 'undefined') {
    return () => undefined
  }
  // In-flight visits by request URL: the error names the URL that failed.
  const visits = new Map<string, StartedVisit>()
  let leaving = false
  const key = (url: string | URL) => {
    const parsed = new URL(String(url), window.location.href)
    return `${parsed.pathname}${parsed.search}`
  }
  const stops = [
    router.on('start', (event) => {
      const visit = event.detail.visit as unknown as StartedVisit
      if (visit.url !== undefined) {
        visits.set(key(visit.url), visit)
      }
    }),
    router.on('finish', (event) => {
      const visit = event.detail.visit as unknown as StartedVisit
      if (visit.url !== undefined && visits.get(key(visit.url)) === visit) {
        visits.delete(key(visit.url))
      }
    }),
  ]
  const onLeave = () => {
    leaving = true
  }
  const onShow = () => {
    leaving = false
  }
  const onNetworkError = (event: Event) => {
    const error = (event as CustomEvent<{ error?: NetworkFailure }>).detail?.error
    // Only a request that got no answer (Inertia's HttpNetworkError), never an exception while handling an answer.
    if (leaving || error === undefined || (error.name !== 'HttpNetworkError' && error.code !== 'ERR_NETWORK') || typeof error.url !== 'string') {
      return
    }
    const visit = visits.get(key(error.url))
    if (
      visit?.url === undefined ||
      visit.method !== 'get' ||
      visit.prefetch === true ||
      visit.async === true ||
      visit.preserveState === true ||
      (visit.only?.length ?? 0) > 0 ||
      (visit.except?.length ?? 0) > 0 ||
      visit.url.origin !== window.location.origin
    ) {
      return
    }
    event.preventDefault()
    const url = `${visit.url.pathname}${visit.url.search}`
    const onOfflinePage = (router as unknown as { page?: { component?: string; props?: { status?: unknown } } }).page
    const again = onOfflinePage?.component === errorComponent && onOfflinePage.props?.status === OFFLINE_STATUS
    const options = {
      component: errorComponent,
      url,
      // Only the brand and locale: not the page head (its title), toasts or deferred props of the page before.
      props: (current: Record<string, unknown>) => ({ status: OFFLINE_STATUS, ...(isRecord(current.xk) ? { xk: withoutPageParts(current.xk) } : {}) }),
      deferredProps: {},
      mergeProps: [],
      deepMergeProps: [],
      onceProps: {},
    }
    // A second failure from the offline page replaces it rather than stacking history entries.
    if (again) {
      router.replace(options as never)
    } else {
      router.push(options as never)
    }
  }
  document.addEventListener('inertia:networkError', onNetworkError)
  window.addEventListener('pagehide', onLeave)
  window.addEventListener('beforeunload', onLeave)
  window.addEventListener('pageshow', onShow)
  return () => {
    stops.forEach((stop) => stop())
    document.removeEventListener('inertia:networkError', onNetworkError)
    window.removeEventListener('pagehide', onLeave)
    window.removeEventListener('beforeunload', onLeave)
    window.removeEventListener('pageshow', onShow)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function withoutPageParts(xk: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(xk).filter(([key]) => key !== 'head' && key !== 'notify'))
}
