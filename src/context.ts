import type { RealtimeClient } from './realtime'
import { computed, inject, provide, watch, type ComputedRef, type InjectionKey, type Component, type ShallowRef } from 'vue'
import { setDatetimeSettings } from './datetime'
import { createPageTranslator, type Translator } from './i18n/translator'
import type { Registry } from './registry'
import type { I18NDictionary, SharedProps } from './spec'

export interface XitekitEndpoints {
  /** `POST {locale} {locale}` -> 204, then a full reload (§8.11). */
  locale: string
  /** Sign-out target for the user menu. Not defined by the spec yet. */
  logout: string
  /** Notifications inbox (§8.9): `GET {notifications}?page=`, `POST {notifications}/{id}/read`, `POST {notifications}/read-all`. */
  notifications: string
  /** Palette server search (D79): `GET {palette}?q=&module=&cursor=`, only when `xk.palette.search`. */
  palette: string
  /** Idle-session status and keep-alive (D244): `GET {session}`, `POST {session}`, only when `xk.session` is sent. */
  session: string
}

export interface ResolvedXitekitOptions {
  /** Inertia component name of schema pages. */
  pageComponent: string
  /** Inertia component name of HTTP error pages. */
  errorComponent: string
  endpoints: XitekitEndpoints
  /** App messages by locale, below the server dictionary. */
  messages: Readonly<Record<string, I18NDictionary>>
  /** Called for a client action `{event}` (topbar items, palette results). */
  onClientEvent: (name: string) => void
  /**
   * Called when a plain-JSON call (a lazy widget) answers 401 or 419: the
   * session expired or the CSRF token is stale.
   */
  onSessionExpired: (status: 401 | 419) => void
  /** Live validation of form fields through `POST {endpoint}/validate`. */
  liveValidation: boolean
  /** The auth pages' brand panel. */
  auth: XitekitAuthOptions
  /** Enter animations of rows, values, errors and auth pages (`useMotion`). */
  motion: boolean
  /** Links of the user menu, above Sign out (checked same-origin paths). */
  userMenu: readonly XitekitUserMenuItem[]
  /** D82: the host's realtime client; without one the renderer only polls. */
  realtime?: RealtimeClient
  /** HTTP error pages and the offline page. */
  errorPages: XitekitErrorPagesOptions
}

/** HTTP error pages (`XitekitError`) and the renderer's own offline page. */
export interface XitekitErrorPagesOptions {
  /** Where "Sign in" goes on a 401 page (a same-origin path). Without it the page reloads, and the server sends its login page. */
  loginUrl?: string
  /** Show the offline page when a page visit gets no answer at all. Default `true`. */
  offline?: boolean
}

/** A link in the user menu (the header avatar dropdown). */
export interface XitekitUserMenuItem {
  /** A dictionary key (`auth.profile.title`) or plain text. */
  label: string
  /** A same-origin path (`/profile`); anything else throws in `createXitekit`. */
  href: string
  /** An icon token (`i-lucide-user`); an invalid one is left out. */
  icon?: string
}

/** The brand panel of the auth layout (sign-in, sign-up, password reset, 2FA). */
export interface XitekitAuthOptions {
  /** Logo URL beside the brand title above the form, at every width (a safe link); default: the layout brand's logo. */
  logo?: string
  /** A light logo variant for the gradient panel (a safe link); without it the panel shows the brand title only. */
  panelLogo?: string
  /** A short line under the brand. */
  tagline?: string
  /** Smaller text under the tagline. */
  description?: string
  /** An image (a safe link) shown in the panel, e.g. a product screenshot. */
  image?: string
  /** A component that replaces the panel's content (the gradient stays). */
  aside?: Component
  /** `false` hides the panel: the form alone, centred. Default `true`. */
  panel?: boolean
}

export interface XitekitContext {
  readonly registry: Registry
  readonly options: ResolvedXitekitOptions
}

export const XITEKIT_KEY: InjectionKey<XitekitContext> = Symbol('xitekit')

export function useXitekit(): XitekitContext {
  const context = inject(XITEKIT_KEY, undefined)
  if (!context) {
    throw new Error('xitekit is not installed: call app.use(createXitekit()) before mounting.')
  }
  return context
}

export interface PageContext {
  readonly shared: ComputedRef<SharedProps | undefined>
  readonly translator: ComputedRef<Translator>
}

const PAGE_KEY: InjectionKey<PageContext> = Symbol('xitekit-page')

/** Provides shared props and the translator to everything below a page shell. */
export function providePageContext(shared: ComputedRef<SharedProps | undefined>): PageContext {
  const messages = inject(XITEKIT_KEY, undefined)?.options.messages
  const translator = computed(() => createPageTranslator(shared.value?.locale, shared.value?.i18n, messages))
  const context: PageContext = { shared, translator }
  provide(PAGE_KEY, context)
  // D88: the zone, hour cycle and date style of every instant shown below.
  watch(() => shared.value?.datetime, setDatetimeSettings, { immediate: true, flush: 'sync' })
  return context
}

const fallbackPage: PageContext = {
  shared: computed(() => undefined),
  translator: computed(() => createPageTranslator(undefined)),
}

export function usePageContext(): PageContext {
  return inject(PAGE_KEY, fallbackPage)
}

/**
 * `t()` bound to the current page locale and dictionaries. Outside a page
 * shell it falls back to the built-in English dictionary.
 */
export function useXitekitI18n(): {
  t: Translator['t']
  locale: ComputedRef<string>
  translator: ComputedRef<Translator>
} {
  const { translator } = usePageContext()
  return {
    t: (key, params) => translator.value.t(key, params),
    locale: computed(() => translator.value.locale),
    translator,
  }
}

/**
 * Provided as `true` by a layout that already renders the page title as the
 * page's `<h1>` (the app layout's navbar). Page content then starts at `<h2>`.
 */
export const LAYOUT_HEADING_KEY: InjectionKey<boolean> = Symbol('xitekit-layout-heading')

/**
 * The layout's page-actions area, next to the breadcrumbs. Only the first
 * table page that claims it moves its global commands there; any other table,
 * or any table while the area is not mounted (SSR included), keeps them in
 * its own toolbar.
 */
interface PageActionsArea {
  target: ShallowRef<HTMLElement | null>
  owner: symbol | undefined
}
export const PAGE_ACTIONS_KEY: InjectionKey<PageActionsArea> = Symbol('xitekit-page-actions')

/** Heading tag for a page title inside the current layout. */
export function usePageHeadingTag(): 'h1' | 'h2' {
  return inject(LAYOUT_HEADING_KEY, false) ? 'h2' : 'h1'
}
