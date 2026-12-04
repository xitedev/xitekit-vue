/**
 * Link and redirect checks for server-provided URLs.
 *
 * The spec `href` (`common.schema.json#/$defs/href`) allows app-relative
 * paths, query and fragment references, `http(s)://`, `mailto:` and `tel:`,
 * and rejects script-capable schemes and protocol-relative `//host` / `/\host`.
 * The renderer does not trust the server to have validated that: every link
 * and redirect it renders or follows goes through these helpers.
 */

/** The spec `href` pattern, verbatim. */
export const SPEC_HREF_PATTERN = /^(\/(?![/\\])|\?|#|https?:\/\/|mailto:|tel:)/

const MAX_HREF_LENGTH = 2048

// Browsers strip tabs and newlines anywhere in a URL and C0 controls or spaces
// at its ends, so `/\t/evil.example` would become `//evil.example`. Such
// strings are rejected instead of normalized. Backslashes are rejected too:
// browsers read `\` as `/` in http(s) URLs.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u001f\u007f\\]/

/**
 * The href if it is a link the renderer may render (spec `href` rules, plus no
 * control characters, backslashes or surrounding whitespace), else `undefined`.
 */
export function safeHref(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_HREF_LENGTH) {
    return undefined
  }
  if (UNSAFE_CHARS.test(value) || value.trim() !== value) {
    return undefined
  }
  if (!SPEC_HREF_PATTERN.test(value)) {
    return undefined
  }
  if (/^https?:/i.test(value) && !canParse(value)) {
    return undefined
  }
  return value
}

export function isSafeHref(value: unknown): value is string {
  return safeHref(value) !== undefined
}

/** True for a safe href that leaves the app (http(s) URL, `mailto:`, `tel:`). */
export function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:|tel:)/i.test(href)
}

function canParse(value: string, base?: string): boolean {
  try {
    new URL(value, base)
    return true
  } catch {
    return false
  }
}

function currentOrigin(): string | undefined {
  return typeof window !== 'undefined' ? window.location.origin : undefined
}

/**
 * Target for a redirect the renderer follows on its own (after a save or an
 * auth answer), as an app path for `router.visit`, or `undefined` when the
 * redirect must not be followed.
 *
 * Accepted: same-origin relative references (`/path`, `?q`, `#h`) and absolute
 * `http(s)` URLs whose origin equals `origin` (the page origin by default),
 * which are reduced to their path, query and fragment. Everything else is
 * rejected: other origins, `//host`, `/\host`, `mailto:`, `tel:`, script and
 * data schemes, control characters and backslashes.
 */
export function safeRedirect(value: unknown, origin: string | undefined = currentOrigin()): string | undefined {
  const href = safeHref(value)
  if (href === undefined || origin === undefined || !canParse(origin)) {
    return undefined
  }
  if (/^(mailto|tel):/i.test(href)) {
    return undefined
  }
  const base = new URL(origin)
  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    return undefined
  }
  const url = new URL(href, base)
  // `/.//host` resolves to the path `//host`, which reads as protocol-relative
  // once it is used as a link again.
  if (url.origin !== base.origin || url.pathname.startsWith('//')) {
    return undefined
  }
  // Relative references are kept as given so `?q` and `#h` stay relative to
  // the current page; absolute same-origin URLs become app paths.
  return isExternalHref(href) ? `${url.pathname}${url.search}${url.hash}` : href
}

/** The spec `endpoint` pattern (`common.schema.json#/$defs/endpoint`), verbatim. */
export const SPEC_ENDPOINT_PATTERN = /^\/[^\s?#]*$/

/**
 * The save target (`form.endpoint`) if it is a same-origin app path the
 * renderer may send form values to, else `undefined`.
 *
 * The spec pattern `^/[^\s?#]*$` also admits `//host/...`, which a browser
 * reads as another host, and `/\host`, which it reads the same way. The
 * values sent there include passwords, so on top of the spec pattern the
 * endpoint may not start with `//` or `/\`, contain a backslash or a control
 * character, or resolve (`/.//host`) to a path starting with `//`.
 */
export function safeEndpoint(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MAX_HREF_LENGTH) {
    return undefined
  }
  if (UNSAFE_CHARS.test(value) || !SPEC_ENDPOINT_PATTERN.test(value) || /^\/[/\\]/.test(value)) {
    return undefined
  }
  // Path only: resolving against any origin tells whether dot segments
  // collapse it into `//host`.
  if (new URL(value, 'http://app.invalid').pathname.startsWith('//')) {
    return undefined
  }
  return value
}
