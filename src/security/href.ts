/**
 * Link, redirect and request-URL checks for server-provided URLs.
 *
 * Spec 0.3.0-alpha.2 (`common.schema.json#/$defs`, URL shapes unchanged
 * since 0.3.0-alpha.0) has four URL shapes:
 *
 * | Definition  | Used for                                             | Helper            |
 * | ----------- | ---------------------------------------------------- | ----------------- |
 * | `href`      | display links: menu, breadcrumbs, back, brand, logo, avatar, cells, stat cards | `safeHref` |
 * | `localHref` | navigation as an action: redirects, client action `url`, row links, notification `url` | `safeLocalHref`, `safeRedirect`, `notificationHref` |
 * | `navHref`   | auth `links` (forgot, register): navigation only     | `safeNavHref`     |
 * | `endpoint`  | protocol calls (form and table `endpoint`, lazy widget `url`) | `safeEndpoint`, `safeWidgetUrl` |
 *
 * The renderer does not trust the server to have validated any of them: every
 * URL it renders, follows or requests goes through these helpers. URLs the
 * client computes from an endpoint (`{endpoint}/{key}`, D25) are checked as a
 * whole after they are built (`computedTarget`).
 */

const MAX_URL_LENGTH = 2048

/** The spec `href` pattern (`common.schema.json#/$defs/href`), verbatim. */
export const SPEC_HREF_PATTERN = new RegExp(
  String.raw`^(?![\s\S]*[\u0000-\u001F\u007F-\u009F\s])(/(?![/\\])|\?|#|https?://|mailto:|tel:)`,
)

/** The spec `localHref` pattern (`common.schema.json#/$defs/localHref`), verbatim. */
export const SPEC_LOCAL_HREF_PATTERN = new RegExp(
  String.raw`^(?![\s\S]*[\u0000-\u001F\u007F-\u009F\s\\])/(?:(?!\.\.?(?:[/?#]|$))(?:[A-Za-z0-9\-._~!$&'()*+,;=:@]|%(?!2[eEfF]|5[cC])[0-9A-Fa-f]{2})+(?:/(?!\.\.?(?:[/?#]|$))(?:[A-Za-z0-9\-._~!$&'()*+,;=:@]|%(?!2[eEfF]|5[cC])[0-9A-Fa-f]{2})+)*/?)?(?:\?[^#]*)?(?:#[\s\S]*)?$`,
)

/** The absolute branch of the spec `navHref` (`common.schema.json#/$defs/navHref`), verbatim. */
export const SPEC_NAV_HREF_HTTPS_PATTERN = new RegExp(
  String.raw`^(?![\s\S]*[\u0000-\u001F\u007F-\u009F\s\\])https://[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*(?::[0-9]{1,5})?(?:[/?#][\s\S]*)?$`,
)

/** The spec `endpoint` pattern (`common.schema.json#/$defs/endpoint`), verbatim. */
export const SPEC_ENDPOINT_PATTERN = /^(\/(?!\.\.?(\/|$))[A-Za-z0-9._~-]+)+$/

/** The spec lazy widget `url` pattern (`dashboard.schema.json#/$defs/widgetUrl`), verbatim. */
export const SPEC_WIDGET_URL_PATTERN = /^\/_xk\/[a-z0-9][A-Za-z0-9._~-]*(\/(?!\.\.?(\/|$))[A-Za-z0-9._~-]+)*$/

// Browsers strip tabs and newlines anywhere in a URL and C0 controls or spaces
// at its ends, so `/\t/evil.example` would become `//evil.example`. Such
// strings are rejected instead of normalized. Backslashes are rejected too:
// browsers read `\` as `/` in http(s) URLs. (The 0.3.0 `href` pattern now
// rejects controls and whitespace itself; backslashes it still allows after
// the first character.)
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\\]/

// Percent-encoded dots, slashes and backslashes, also double-encoded
// (`%252e`, `%25252f`, ...), and encoded control characters. A browser keeps
// them in the path as they are, but a proxy or router that decodes the path
// (once or more) reads `%2e%2e` as `..` and `%2f` as `/`. The spec rejects
// the single-encoded form in `localHref` paths and lets `%252f` through
// ("consumers decode once"); the renderer refuses the double-encoded form and
// encoded controls in a path too (see the questions file).
const ENCODED_SEPARATOR = /%(?:25)*(?:2e|2f|5c|[01][0-9a-f]|7f)/i

/**
 * The href if it is a display link the renderer may render (spec `href`
 * rules, plus no backslash or surrounding whitespace, and an absolute URL
 * must parse), else `undefined`.
 */
export function safeHref(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) {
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

/** The path of a URL reference: everything before its query or fragment. */
function pathPart(value: string): string {
  return value.split(/[?#]/)[0] ?? ''
}

/**
 * The value if it is a spec `localHref` (a same-origin app path with an
 * optional query and fragment), else `undefined`. On top of the spec pattern
 * the path may not carry a double-encoded dot, slash or backslash
 * (`%252e`, `%252F`, `%255c`, ...) or an encoded control character, and no
 * URL parser may read the path as protocol-relative.
 *
 * Used for every navigation the renderer performs as the result of an action
 * (redirects after a save or an auth step, client action `url`, row links,
 * notification `url`) and for every URL it computes from an endpoint (D25).
 */
export function safeLocalHref(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) {
    return undefined
  }
  if (!SPEC_LOCAL_HREF_PATTERN.test(value) || ENCODED_SEPARATOR.test(pathPart(value))) {
    return undefined
  }
  // Belt and braces: whatever a URL parser makes of it, it stays on this origin.
  const parsed = new URL(value, 'http://app.invalid')
  if (parsed.origin !== 'http://app.invalid' || parsed.pathname.startsWith('//')) {
    return undefined
  }
  return value
}

export function isSafeLocalHref(value: unknown): value is string {
  return safeLocalHref(value) !== undefined
}

/**
 * Target for a redirect the renderer follows on its own (a JSON save or auth
 * answer, `page.redirectAfterSave`): a spec `localHref` (since 0.3.0-alpha.0), else
 * `undefined`. Absolute URLs are not followed, not even same-origin ones, and
 * neither are bare `?query` or `#fragment` references: the spec only allows
 * an app path. A redirect to another site must be a `409` with
 * `X-Inertia-Location` instead.
 */
export function safeRedirect(value: unknown): string | undefined {
  return safeLocalHref(value)
}

/**
 * Auth `links` (`forgot`, `register`; D21): a `localHref`, or an absolute
 * `https://` URL without userinfo (an external identity provider). The
 * result is rendered as a link only; it is never fetched, submitted to or
 * followed as a redirect.
 */
export function safeNavHref(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  if (value.startsWith('/')) {
    return safeLocalHref(value)
  }
  if (value.length > MAX_URL_LENGTH || !SPEC_NAV_HREF_HTTPS_PATTERN.test(value) || !canParse(value)) {
    return undefined
  }
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.hostname === '') {
    return undefined
  }
  return value
}

/**
 * Target of a notification (`notifications.schema.json#/$defs/notification`
 * `url`, D21): a `localHref` only. A notification leads into the app; an
 * absolute URL, even `https://`, is refused, and so is anything else that
 * is not a `localHref`. `null` or absent means no target. Returns the URL to
 * navigate to, or `undefined` for none.
 */
export function notificationHref(notification: unknown): string | undefined {
  if (typeof notification !== 'object' || notification === null || Array.isArray(notification)) {
    return undefined
  }
  return safeLocalHref((notification as { url?: unknown }).url)
}

/**
 * A protocol endpoint (`form.endpoint`, `table.endpoint`) if it matches the
 * spec `endpoint` pattern: `/`-separated segments of `A-Z a-z 0-9 . _ ~ -`,
 * no empty, `.` or `..` segment, no `%`, `\`, whitespace, query or fragment,
 * never `/` and never a trailing `/`. Else `undefined`.
 *
 * Values sent there include passwords, so a failing endpoint gets nothing.
 */
export function safeEndpoint(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH || !SPEC_ENDPOINT_PATTERN.test(value)) {
    return undefined
  }
  return value
}

/**
 * A lazy widget `url` (`dashboard.schema.json#/$defs/widgetUrl`): an
 * `endpoint` whose first segment is exactly `_xk` and whose second starts
 * with `a-z` or `0-9`, and which is also a `localHref`. Else `undefined`.
 */
export function safeWidgetUrl(value: unknown): string | undefined {
  const endpoint = safeEndpoint(value)
  if (endpoint === undefined || !SPEC_WIDGET_URL_PATTERN.test(endpoint)) {
    return undefined
  }
  return safeLocalHref(endpoint)
}

/**
 * A spec `key` (`common.schema.json#/$defs/key`) the client may put into a
 * URL: a safe integer (a larger one may already have been rounded by
 * `JSON.parse`, open question 10), or a string of 1 to 191 characters that
 * is not `.` or `..` and contains no `/` or `\`.
 */
export function isSafeKey(value: unknown): value is string | number {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value)
  }
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 191 &&
    !/[/\\]/.test(value) &&
    value !== '.' &&
    value !== '..'
  )
}

/**
 * A URL computed from an endpoint (D25): exactly
 * `endpoint + "/" + encodeURIComponent(String(param))` for each path
 * parameter, joined with single `/`s, never stripping, adding or normalizing
 * slashes. Returns `undefined`, and builds nothing, when the endpoint fails
 * `safeEndpoint`, a parameter fails `isSafeKey`, or the result is not a
 * `localHref` (too long, or a double-encoded separator from a key such as
 * `%2e`).
 */
export function computedTarget(endpoint: unknown, ...params: unknown[]): string | undefined {
  const base = safeEndpoint(endpoint)
  if (base === undefined || !params.every(isSafeKey)) {
    return undefined
  }
  const url = [base, ...params.map((param) => encodeURIComponent(String(param)))].join('/')
  return safeLocalHref(url)
}
