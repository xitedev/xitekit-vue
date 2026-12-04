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

// Percent-encoded dots, slashes and backslashes, also double-encoded
// (`%252e`, `%25252f`, ...), and encoded control characters. A browser keeps
// them in the path as they are, but a proxy or router that decodes the path
// (once or more) reads `%2e%2e` as `..` and `%2f` as `/`: a key such as
// `..%2f..%2fadmin` would then reach another route.
const ENCODED_SEPARATOR = /%(?:25)*(?:2e|2f|5c|[01][0-9a-f]|7f)/i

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
 * data schemes, control characters and backslashes, whitespace anywhere in
 * the path (`/a b`, `/ /x`; the URL parser would encode it, but a same-origin
 * path never needs it raw), and a path (not the query or fragment, where
 * `?next=%2Fadmin` is common) with a percent-encoded dot, slash, backslash or
 * control character, also double-encoded.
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
  // The raw href up to its query or fragment: the path as the server sent it
  // (scheme and host included for an absolute URL, where whitespace is just
  // as wrong).
  const rawPath = href.split(/[?#]/)[0] ?? ''
  if (/\s/.test(rawPath)) {
    return undefined
  }
  const path = isExternalHref(href) ? url.pathname : rawPath
  if (ENCODED_SEPARATOR.test(path) || ENCODED_SEPARATOR.test(url.pathname)) {
    return undefined
  }
  // Relative references are kept as given so `?q` and `#h` stay relative to
  // the current page; absolute same-origin URLs become app paths.
  return isExternalHref(href) ? `${url.pathname}${url.search}${url.hash}` : href
}

/** The spec `endpoint` pattern (`common.schema.json#/$defs/endpoint`), verbatim. */
export const SPEC_ENDPOINT_PATTERN = /^\/[^\s?#]*$/

/**
 * A save URL (`form.endpoint`, or the URL `saveTarget` builds from it and the
 * model key) if it is a same-origin app path the renderer may send form
 * values to, else `undefined`. Check the final URL, not only the endpoint:
 * `endpoint: "/"` plus `model.key: "evil.example"` builds `//evil.example`.
 *
 * The spec pattern `^/[^\s?#]*$` also admits `//host/...`, which a browser
 * reads as another host, and `/\host`, which it reads the same way. The
 * values sent there include passwords, so on top of the spec pattern the
 * path may not contain:
 * - an empty segment (`//`, anywhere; the root `/` alone is fine),
 * - a backslash or a control character,
 * - a dot segment (`.`, `..`),
 * - a percent-encoded dot, slash, backslash or control character, also
 *   double-encoded (`%2e`, `%2F`, `%5c`, `%252e`, `%0a`, ...).
 */
export function safeEndpoint(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MAX_HREF_LENGTH) {
    return undefined
  }
  if (UNSAFE_CHARS.test(value) || !SPEC_ENDPOINT_PATTERN.test(value) || ENCODED_SEPARATOR.test(value)) {
    return undefined
  }
  if (value !== '/') {
    const segments = value.slice(1).split('/')
    if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
      return undefined
    }
  }
  // Belt and braces: whatever a URL parser makes of the path, it must not
  // read as protocol-relative.
  if (new URL(value, 'http://app.invalid').pathname.startsWith('//')) {
    return undefined
  }
  return value
}
