import { addCollection } from '@iconify/vue'
import { router } from '@inertiajs/vue3'
import { lucideIcons } from './icons/lucide'
import { safeEndpoint, safeLocalHref } from './security/href'
import { isIconToken } from './dashboard/cells'
import { disarmLeaveGuard } from './form/leaveGuard'
import { applyTheme, type XitekitTheme } from './theme'
import { listenToHead } from './head'
import { listenForOffline } from './offline'
import { listenForActor, useActorToasts } from './layouts/actor'
import { useToast } from '@nuxt/ui/composables/useToast'
import type { App, DefineComponent } from 'vue'
import XitekitErrorPage from './components/XitekitErrorPage.vue'
import XitekitPage from './components/XitekitPage.vue'
import { XITEKIT_KEY, type ResolvedXitekitOptions, type XitekitContext, type XitekitAuthOptions, type XitekitEndpoints, type XitekitUserMenuItem, type XitekitErrorPagesOptions } from './context'
import { defaultRegistry } from './defaults'
import { mergeRegistries, type Registry, type RegistryInput } from './registry'
import type { I18NDictionary } from './spec'
import { COMMAND_LOCK_KEY, createCommandLock } from './table/commandLock'
import { version } from './version'
import type { RealtimeClient } from './realtime'

export interface XitekitOptions {
  /** App components; merged over the built-in registry. */
  registry?: RegistryInput
  /** Include the built-in kinds, fields and layouts. Default `true`. */
  defaults?: boolean
  /** Inertia component name of schema pages. Default `"Xitekit"`. */
  pageComponent?: string
  /** Inertia component name of HTTP error pages. Default `"XitekitError"`. */
  errorComponent?: string
  endpoints?: Partial<XitekitEndpoints>
  /** App messages by locale; the server dictionary (`shared.xk.i18n`) still wins. */
  messages?: Readonly<Record<string, I18NDictionary>>
  /**
   * Handler for client actions `{event}`. Default: dispatch a
   * `xitekit:event` CustomEvent on `window` with `detail.name`.
   */
  onClientEvent?: (name: string) => void
  /**
   * Session-expiry handling for plain-JSON calls (a lazy widget answering
   * 401 or 419). Default: `router.reload()`, an Inertia reload of the
   * current page, which the server answers with a redirect to its login
   * page when the session is gone. The reload keeps component state, so a
   * widget that keeps answering 401 is not requested again in a loop.
   */
  onSessionExpired?: (status: 401 | 419) => void
  /**
   * Live validation: a change of a form field is checked with `POST
   * {endpoint}/validate` `{values, field}` after 500 ms. Default `false`:
   * enable it only when the backend implements `/validate` (otherwise
   * every change would meet a 404).
   */
  liveValidation?: boolean
  /**
   * A gradient primary colour (`primaryGradient`) and its solid fallback
   * (`primary`) for the whole app: see `themeCss`. Added to the document
   * head on install; server-rendered pages put `themeCss(theme)` in their CSS.
   */
  theme?: XitekitTheme
  /**
   * The CSP nonce of this document for the theme's `<style data-xk-theme>`
   * only. The server draws a fresh one per document (D163); hand it over in
   * an element's `nonce` attribute and read it through the `.nonce`
   * property (for example `<meta property="csp-nonce" nonce="…">`), never
   * in a `content` attribute, which CSS selectors can read. Nuxt UI adds its
   * own `<style>` and components set `style` attributes, so a `style-src`
   * without `'unsafe-inline'` needs more than this option (docs/theme.md).
   */
  cspNonce?: string
  /** The brand panel of the auth pages: logo, tagline, description, image or a component. */
  auth?: XitekitAuthOptions
  /**
   * D82: a realtime client (Laravel Echo with Reverb, Soketi or Pusher,
   * wrapped as `RealtimeClient`). With it, bulk runs with `realtime: true`
   * and the notifications bell listen on their private channels; polling
   * stays as the authority and safety net. Without it the renderer polls.
   */
  realtime?: RealtimeClient
  /**
   * Short CSS enter animations: new table rows, changed stat values, form
   * errors, the auth form and the theme switch knob. On by default; always
   * off under `prefers-reduced-motion`. `false` turns them off; Nuxt UI's own
   * transitions (modals, slideovers, toasts, menus) are not affected.
   */
  motion?: boolean
  /**
   * Links in the user menu (the avatar dropdown in the header), above Sign
   * out: account pages such as the profile and the password change. Labels
   * are dictionary keys or text; links must be same-origin paths.
   */
  userMenu?: readonly XitekitUserMenuItem[]
  /** HTTP error pages: the 401 sign-in link and the offline page. */
  errorPages?: XitekitErrorPagesOptions
}

export interface Xitekit extends XitekitContext {
  readonly version: string
  install(app: App): void
  /**
   * Page resolver for `createInertiaApp({ resolve })`: returns the xitekit
   * page for `pageComponent` and `errorComponent`, otherwise `undefined` so
   * the host can resolve its own pages.
   */
  resolve(name: string): DefineComponent | undefined
}

function dispatchClientEvent(name: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('xitekit:event', { detail: { name } }))
  }
}

/**
 * A host endpoint must be a same-origin protocol endpoint (D25): the calls
 * carry the session cookie and the XSRF header, so a typo that points them
 * at another origin fails at start-up instead of at the first click.
 */
function hostEndpoint(name: string, value: string): string {
  const endpoint = safeEndpoint(value)
  if (endpoint === undefined) {
    throw new Error(`xitekit: endpoints.${name} must be a same-origin endpoint path like /_xk/${name}`)
  }
  return endpoint
}

/** A `userMenu` link, checked at start-up like the endpoints: a label and a same-origin path. */
function userMenuItem(item: XitekitUserMenuItem, index: number): XitekitUserMenuItem {
  const href = safeLocalHref(item?.href)
  const label = typeof item?.label === 'string' ? item.label.trim() : ''
  if (href === undefined || label === '') {
    throw new Error(`xitekit: userMenu[${index}] needs a label and a same-origin path like /profile`)
  }
  return Object.freeze({ label, href, ...(isIconToken(item.icon) ? { icon: item.icon } : {}) })
}

function userMenu(items: unknown): readonly XitekitUserMenuItem[] {
  if (items === undefined) {
    return Object.freeze([])
  }
  if (!Array.isArray(items)) {
    throw new Error('xitekit: userMenu must be a list of { label, href, icon? } links')
  }
  return Object.freeze(items.map(userMenuItem))
}

function isRealtimeClient(value: unknown): value is RealtimeClient {
  if (value === undefined) {
    return false
  }
  if (typeof (value as { subscribe?: unknown } | null)?.subscribe !== 'function') {
    throw new Error('xitekit: realtime must be an object with subscribe(channel, event, listener, onError)')
  }
  return true
}

function optionalLoginUrl(value: unknown): { loginUrl?: string } {
  const href = safeLocalHref(value)
  return href === undefined ? {} : { loginUrl: href }
}

export function createXitekit(options: XitekitOptions = {}): Xitekit {
  const registry: Registry = mergeRegistries(options.defaults === false ? undefined : defaultRegistry, options.registry)
  const resolved: ResolvedXitekitOptions = Object.freeze({
    pageComponent: options.pageComponent ?? 'Xitekit',
    errorComponent: options.errorComponent ?? 'XitekitError',
    endpoints: Object.freeze({
      locale: hostEndpoint('locale', options.endpoints?.locale ?? '/_xk/locale'),
      logout: hostEndpoint('logout', options.endpoints?.logout ?? '/_xk/auth/logout'),
      notifications: hostEndpoint('notifications', options.endpoints?.notifications ?? '/_xk/notifications'),
      palette: hostEndpoint('palette', options.endpoints?.palette ?? '/_xk/palette'),
      session: hostEndpoint('session', options.endpoints?.session ?? '/_xk/session'),
    }),
    messages: Object.freeze({ ...options.messages }),
    onClientEvent: options.onClientEvent ?? dispatchClientEvent,
    // D73 item 11: session expiry is never asked about; the guard steps aside first.
    onSessionExpired: (status: 401 | 419) => {
      disarmLeaveGuard()
      ;(options.onSessionExpired ?? (() => router.reload()))(status)
    },
    liveValidation: options.liveValidation === true,
    auth: Object.freeze({ ...options.auth }),
    motion: options.motion !== false,
    userMenu: userMenu(options.userMenu),
    errorPages: Object.freeze({
      ...optionalLoginUrl(options.errorPages?.loginUrl),
      offline: options.errorPages?.offline !== false,
    }),
    ...(isRealtimeClient(options.realtime) ? { realtime: options.realtime } : {}),
  })
  const context: XitekitContext = { registry, options: resolved }

  return {
    version,
    registry,
    options: resolved,
    install(app) {
      app.provide(XITEKIT_KEY, context)
      app.provide(COMMAND_LOCK_KEY, createCommandLock())
      applyTheme(options.theme, options.cspNonce)
      // The icons the renderer and Nuxt UI use, so they draw without the
      // Iconify API: offline, under SSR, behind a strict CSP.
      addCollection(lucideIcons)
      // D125: the document head follows every full visit, host pages included.
      if (typeof window !== 'undefined') {
        const stop = listenToHead(router, resolved)
        app.onUnmount?.(stop)
        // docs/security.md §7: forget the previous actor before a page of another one renders.
        if (typeof app.runWithContext === 'function') {
          useActorToasts(app.runWithContext(() => useToast()))
        }
        app.onUnmount?.(listenForActor(router))
        if (resolved.errorPages.offline) {
          app.onUnmount?.(listenForOffline(resolved.errorComponent))
        }
      }
    },
    resolve(name) {
      if (name === resolved.pageComponent) {
        return XitekitPage as DefineComponent
      }
      if (name === resolved.errorComponent) {
        return XitekitErrorPage as DefineComponent
      }
      return undefined
    },
  }
}
