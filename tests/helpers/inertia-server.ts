import type { Page } from '@inertiajs/core'
import { vi } from 'vitest'

/** A request as the stub server sees it (after a redirect: the follow-up GET). */
export interface StubRequest {
  method: string
  url: string
  headers: Record<string, string>
  body: unknown
}

/**
 * What a stub route answers: an Inertia page, a 303 redirect, a raw response,
 * or no answer at all (`networkError`: the XHR fails the way it does offline).
 */
export type StubAnswer =
  | { page: { component: string; url: string; props: Record<string, unknown>; clearHistory?: boolean }; status?: number; omitErrors?: boolean }
  | { redirect: string }
  | { status: number; body: unknown; headers?: Record<string, string> }
  | { networkError: true }

export type StubRoute = (request: StubRequest) => StubAnswer

export interface StubServer {
  /** Every request the server answered, redirect follow-ups included (an aborted request is not answered). */
  requests: StubRequest[]
  /** Every request the client sent, in order, aborted ones included (no redirect follow-ups). */
  sent: (StubRequest & { aborted: boolean })[]
  route(method: string, path: string, handler: StubRoute): void
  restore(): void
}

const VERSION = 'test'

/**
 * Replaces the global XMLHttpRequest that @inertiajs/core 3.x uses for visits
 * with an in-memory server. Redirects (303) are followed with a GET the way
 * the browser's XHR does, so the client only sees the final page, exactly as
 * with a real backend.
 */
export interface StubServerOptions {
  /** Milliseconds before an answer arrives (0 by default): room for a second visit to cancel the first. */
  delay?: number
}

export function installInertiaServer(serverOptions: StubServerOptions = {}): StubServer {
  const routes = new Map<string, StubRoute>()
  const requests: StubRequest[] = []
  const sent: (StubRequest & { aborted: boolean })[] = []
  // Answers still on their way when the test ends. A late answer would land in
  // the next test's router and history (a stale `?sort=` in its URL).
  const pending = new Set<ReturnType<typeof setTimeout>>()
  let closed = false

  function answer(request: StubRequest, hops = 0): { status: number; body: string; headers: Record<string, string> } | 'network-error' {
    requests.push(request)
    const path = new URL(request.url, window.location.origin).pathname
    const handler = routes.get(`${request.method.toUpperCase()} ${path}`)
    if (!handler) {
      return { status: 404, body: 'not found', headers: { 'content-type': 'text/plain' } }
    }
    const result = handler(request)
    if ('networkError' in result) {
      return 'network-error'
    }
    if ('redirect' in result) {
      if (hops > 5) {
        throw new Error('redirect loop')
      }
      return answer({ method: 'GET', url: result.redirect, headers: request.headers, body: undefined }, hops + 1)
    }
    if ('page' in result) {
      const page: Omit<Page, 'rememberedState'> = {
        version: VERSION,
        encryptHistory: false,
        clearHistory: result.page.clearHistory === true,
        rescuedProps: [],
        flash: {},
        component: result.page.component,
        url: result.page.url,
        // `omitErrors`: an answer without the `errors` key (a partial reload
        // may send `data` alone); Inertia then keeps the old `errors` prop.
        props: (result.omitErrors === true ? { ...result.page.props } : { errors: {}, ...result.page.props }) as Page['props'],
      }
      return {
        status: result.status ?? 200,
        body: JSON.stringify(page),
        headers: { 'content-type': 'application/json', 'x-inertia': 'true', vary: 'X-Inertia' },
      }
    }
    return {
      status: result.status,
      body: typeof result.body === 'string' ? result.body : JSON.stringify(result.body),
      headers: { 'content-type': 'application/json', ...result.headers },
    }
  }

  class StubXMLHttpRequest {
    status = 0
    responseText = ''
    upload: { onprogress?: unknown } = {}
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    onabort: (() => void) | null = null
    private method = 'GET'
    private url = ''
    private requestHeaders: Record<string, string> = {}
    private responseHeaders: Record<string, string> = {}
    private aborted = false
    private record: (StubRequest & { aborted: boolean }) | undefined

    open(method: string, url: string): void {
      this.method = method
      this.url = url
    }

    setRequestHeader(name: string, value: string): void {
      this.requestHeaders[name.toLowerCase()] = value
    }

    getAllResponseHeaders(): string {
      return Object.entries(this.responseHeaders)
        .map(([name, value]) => `${name}: ${value}`)
        .join('\r\n')
    }

    send(body: unknown): void {
      const parsed = typeof body === 'string' && body.length > 0 ? (JSON.parse(body) as unknown) : body
      this.record = { method: this.method, url: this.url, headers: { ...this.requestHeaders }, body: parsed, aborted: false }
      sent.push(this.record)
      if (closed) {
        return
      }
      const timer = setTimeout(() => {
        pending.delete(timer)
        if (this.aborted || closed) {
          return
        }
        this.record = undefined
        const result = answer({ method: this.method, url: this.url, headers: this.requestHeaders, body: parsed })
        if (result === 'network-error') {
          this.onerror?.()
          return
        }
        this.status = result.status
        this.responseText = result.body
        this.responseHeaders = result.headers
        this.onload?.()
      }, serverOptions.delay ?? 0)
      pending.add(timer)
    }

    abort(): void {
      this.aborted = true
      if (this.record) {
        this.record.aborted = true
      }
      this.onabort?.()
    }
  }

  vi.stubGlobal('XMLHttpRequest', StubXMLHttpRequest)
  return {
    requests,
    sent,
    route(method, path, handler) {
      routes.set(`${method.toUpperCase()} ${path}`, handler)
    },
    restore() {
      closed = true
      for (const timer of pending) {
        clearTimeout(timer)
      }
      pending.clear()
      vi.unstubAllGlobals()
    },
  }
}
