import { iconLoaded } from '@iconify/vue'
import { isIconToken } from '../dashboard/cells'
import { safeLocalHref } from '../security/href'
import type { Form } from '../spec'

/** Provider ids the renderer draws with a built-in brand mark. */
export const BRAND_PROVIDERS = ['google', 'telegram'] as const
export type BrandProvider = (typeof BRAND_PROVIDERS)[number]

const PROVIDER_ID = /^[a-z][a-z0-9-]{0,31}$/
const MAX_PROVIDERS = 8
const MAX_LABEL = 80
const MAX_ACCOUNT = 128
// Shown as escaped text: something visible, no control characters and no bidi overrides or isolates
// (format characters such as ZWNJ stay: they belong to ordinary words in some scripts).
const UNSAFE_TEXT = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u
// D215 item 8: an `account` is display text, never a subject id, a URL or a token (the spec's check).
const NOT_DISPLAY = /^\d+$|:\/\/|^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/

/**
 * D215 `href` and `redirect`: a `localHref` without a query or fragment and
 * outside `/_xk/` (the start endpoint takes no parameters).
 */
function startHref(value: unknown): string | undefined {
  const href = safeLocalHref(value)
  return href === undefined || /[?#]/.test(href) || /^\/_xk(?:\/|$)/i.test(href) ? undefined : href
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length <= max && /\S/.test(value) && !UNSAFE_TEXT.test(value) ? value : undefined
}

function account(value: unknown): string | undefined {
  const shown = text(value, MAX_ACCOUNT)
  return shown === undefined || NOT_DISPLAY.test(shown) ? undefined : shown
}

/** A server `icon` only from the built-in set (D215): never a name the Iconify API would be asked for. */
function builtInIcon(value: unknown): string | undefined {
  return isIconToken(value) && value.startsWith('i-') && iconLoaded(value.slice(2)) ? value : undefined
}

export function isBrandProvider(id: string): id is BrandProvider {
  return (BRAND_PROVIDERS as readonly string[]).includes(id)
}

/** One sign-in button of `auth.login` `providers`. */
export interface AuthProviderItem {
  id: string
  label: string
  /** The app's own start endpoint (`localHref`); never the provider's authorize URL. */
  href: string
  /** Built-in icon name for an id without a brand mark. */
  icon?: string
}

/**
 * `providers` of an `auth.login` form: only on that preset, at most 8, ids
 * unique and well formed, `href` a `localHref` without query, fragment or `/_xk/` (an absolute URL, even an
 * `https://` one, is dropped: the start endpoint sets `state` and PKCE, the
 * provider's URL never comes from the page). An item that fails is left out,
 * the rest still show.
 */
export function authProviders(form: Form): AuthProviderItem[] {
  if (form.preset !== 'auth.login') {
    return []
  }
  const providers: unknown = (form as { providers?: unknown }).providers
  if (!Array.isArray(providers)) {
    return []
  }
  const out: AuthProviderItem[] = []
  const seen = new Set<string>()
  for (const item of providers) {
    if (out.length === MAX_PROVIDERS) {
      break
    }
    if (!isRecord(item) || typeof item.id !== 'string' || !PROVIDER_ID.test(item.id) || seen.has(item.id)) {
      continue
    }
    const label = text(item.label, MAX_LABEL)
    const href = startHref(item.href)
    if (label === undefined || href === undefined) {
      continue
    }
    seen.add(item.id)
    out.push({ id: item.id, label, href, icon: builtInIcon(item.icon) })
  }
  return out
}

export type SocialAction = 'link' | 'unlink'

export interface SocialProviderView {
  id: string
  label: string
  status: 'linked' | 'unlinked'
  /** Display text of the connected account (a masked email, a name). */
  account?: string
  linkedAt?: string
  /** The action the status allows, when the server offers it. */
  action?: SocialAction
}

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/

/**
 * The `social` state of a `profile.social` form, or undefined when it is
 * missing or malformed. A provider whose `actions` contradict its status
 * (`link` while linked, `unlink` while unlinked) gets no button: the server
 * refuses it anyway.
 */
export function socialView(form: Form): SocialProviderView[] | undefined {
  const state: unknown = (form as { social?: unknown }).social
  if (!isRecord(state) || !Array.isArray(state.providers)) {
    return undefined
  }
  const out: SocialProviderView[] = []
  const seen = new Set<string>()
  for (const item of state.providers) {
    if (out.length === MAX_PROVIDERS) {
      break
    }
    if (!isRecord(item) || typeof item.id !== 'string' || !PROVIDER_ID.test(item.id) || seen.has(item.id)) {
      continue
    }
    const label = text(item.label, MAX_LABEL)
    if (label === undefined || (item.status !== 'linked' && item.status !== 'unlinked')) {
      continue
    }
    seen.add(item.id)
    const status = item.status
    const allowed: SocialAction = status === 'linked' ? 'unlink' : 'link'
    const action = Array.isArray(item.actions) && item.actions.includes(allowed) ? allowed : undefined
    out.push({
      id: item.id,
      label,
      status,
      account: status === 'linked' ? account(item.account) : undefined,
      linkedAt: status === 'linked' && typeof item.linkedAt === 'string' && INSTANT.test(item.linkedAt) ? item.linkedAt : undefined,
      action,
    })
  }
  // An empty list is no state the spec allows (`minItems: 1`): the invalid alert shows instead.
  return out.length > 0 ? out : undefined
}

export type SocialAnswer = { type: 'redirect'; href: string } | { type: 'unlinked' }

/**
 * Reads a `socialResponse` (D215, a closed object): exactly one of `redirect` (a `localHref`, the
 * provider's start endpoint, checked like `href`) or `status: "unlinked"`. Anything else, an
 * absolute redirect included, is refused.
 */
export function readSocialAnswer(body: unknown): SocialAnswer | undefined {
  // Closed: one known key and nothing else (a `subject` or a token beside it is refused).
  if (!isRecord(body) || Object.keys(body).length !== 1 || !('redirect' in body || 'status' in body)) {
    return undefined
  }
  if ('redirect' in body) {
    const href = startHref(body.redirect)
    return href === undefined ? undefined : { type: 'redirect', href }
  }
  return body.status === 'unlinked' ? { type: 'unlinked' } : undefined
}
