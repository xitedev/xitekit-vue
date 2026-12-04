import { safeNavHref } from '../security/href'
import { isAuthPreset, type Form } from '../spec'

/** One auth link the renderer shows (D21). */
export interface AuthLinkItem {
  name: 'forgot' | 'register'
  /** Dictionary key of the label. */
  labelKey: 'auth.login.forgot_link' | 'auth.login.register_link'
  href: string
  /** An absolute `https://` link (an external identity provider). */
  external: boolean
}

const LINKS = [
  { name: 'forgot', labelKey: 'auth.login.forgot_link' },
  { name: 'register', labelKey: 'auth.login.register_link' },
] as const

/**
 * Auth `links` of a form (`{forgot?, register?}`, D15, D21), in that order:
 * - only on a form with an `auth.*` preset (the spec rejects them elsewhere,
 *   `profile.*` included);
 * - a link that is absent is not rendered (that is how a backend switches
 *   off registration or password reset); the renderer never builds one;
 * - a link that is not a `navHref` (`safeNavHref`: a `localHref`, or
 *   `https://` without userinfo) is not rendered either.
 * The result is navigation only: never fetched, submitted to or followed as
 * a redirect.
 */
export function authLinks(form: Form): AuthLinkItem[] {
  if (!isAuthPreset(form.preset)) {
    return []
  }
  const links = (form as { links?: unknown }).links
  if (typeof links !== 'object' || links === null || Array.isArray(links)) {
    return []
  }
  const out: AuthLinkItem[] = []
  for (const { name, labelKey } of LINKS) {
    if (!Object.prototype.hasOwnProperty.call(links, name)) {
      continue
    }
    const href = safeNavHref((links as Record<string, unknown>)[name])
    if (href !== undefined) {
      out.push({ name, labelKey, href, external: href.startsWith('https://') })
    }
  }
  return out
}
