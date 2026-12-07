/**
 * What an HTTP error page shows for a status: the kind (its texts, icon and
 * actions). Status 0 is the renderer's own offline page (no answer at all).
 */
export type ErrorKind =
  | 'offline'
  | 'client'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'method'
  | 'conflict'
  | 'expired'
  | 'throttled'
  | 'server'
  | 'unavailable'
  | 'maintenance'

const KINDS: Readonly<Record<number, ErrorKind>> = {
  0: 'offline',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  405: 'method',
  409: 'conflict',
  419: 'expired',
  429: 'throttled',
  502: 'unavailable',
  503: 'maintenance',
  504: 'unavailable',
}

/** A status as the page reads it: a whole number 0 or 400–599, else 500. */
export function errorStatus(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && (value === 0 || (value >= 400 && value <= 599)) ? value : 500
}

export function errorKind(status: number): ErrorKind {
  return KINDS[status] ?? (status >= 500 ? 'server' : 'client')
}

/**
 * The spec dictionary key of an error page's document title (D125): the
 * same short text a server renders into the first HTML, so the title does
 * not change on hydration. The page heading uses the renderer's own texts.
 */
export function statusMessageKey(status: number): string {
  if (status === 0) {
    return 'ui.state.offline'
  }
  if (status === 404) {
    return 'ui.state.not_found'
  }
  if (status === 403) {
    return 'ui.state.forbidden'
  }
  if (status === 409) {
    return 'ui.state.conflict'
  }
  return 'ui.state.error'
}

export const ERROR_ICONS: Readonly<Record<ErrorKind, string>> = {
  offline: 'i-lucide-wifi-off',
  client: 'i-lucide-circle-alert',
  unauthorized: 'i-lucide-log-in',
  forbidden: 'i-lucide-lock',
  not_found: 'i-lucide-search-x',
  method: 'i-lucide-ban',
  conflict: 'i-lucide-refresh-cw',
  expired: 'i-lucide-clock',
  throttled: 'i-lucide-hourglass',
  server: 'i-lucide-triangle-alert',
  unavailable: 'i-lucide-cloud-off',
  maintenance: 'i-lucide-wrench',
}

/**
 * The server's message is shown only for client errors a person can act on;
 * a 5xx message, or one on a session page, may carry server details.
 */
export function showsServerMessage(kind: ErrorKind): boolean {
  return kind === 'client' || kind === 'forbidden' || kind === 'not_found' || kind === 'method' || kind === 'conflict' || kind === 'throttled'
}

/** The page prop `retryAfter` (D127): whole seconds 1 to 86400, and only on 429 and 503; else none. */
export function readErrorRetryAfter(value: unknown, status: number): number | undefined {
  if (status !== 429 && status !== 503) {
    return undefined
  }
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 86400 ? value : undefined
}

const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/

/** A support reference the server may send (`reference`): short, opaque, no spaces; anything else is not shown. */
export function readReference(value: unknown): string | undefined {
  return typeof value === 'string' && REFERENCE.test(value) ? value : undefined
}

const MESSAGE_LIMIT = 300

/** A server message fit to show: plain one-line text up to 300 characters. */
export function readServerMessage(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  // eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()
  if (text === '') {
    return undefined
  }
  // D127 allows longer plain text; the page shows its start rather than dropping it.
  const chars = [...text]
  return chars.length <= MESSAGE_LIMIT ? text : `${chars.slice(0, MESSAGE_LIMIT - 1).join('').trimEnd()}…`
}

// HTTP reason phrases (RFC 9110 and common ones) and the stock texts frameworks send with a 4xx, in en and uk.
// Any of them on any status is generic: it says nothing the page does not.
const GENERIC_MESSAGES: ReadonlySet<string> = new Set([
  'bad request', 'payment required', 'forbidden', 'not found', 'method not allowed', 'not acceptable',
  'request timeout', 'conflict', 'gone', 'length required', 'precondition failed', 'content too large',
  'payload too large', 'request entity too large', 'uri too long', 'request-uri too long', 'unsupported media type',
  'range not satisfiable', 'requested range not satisfiable', 'expectation failed', "i'm a teapot",
  'misdirected request', 'unprocessable content', 'unprocessable entity', 'locked', 'failed dependency', 'too early',
  'upgrade required', 'precondition required', 'too many requests', 'request header fields too large',
  'unavailable for legal reasons', 'page not found', 'this action is unauthorized', 'access denied',
  'the requested resource was not found', 'too many attempts', 'the given data was invalid', 'unauthorized',
  'не знайдено', 'сторінку не знайдено', 'заборонено', 'доступ заборонено', 'ця дія не дозволена',
  'метод не дозволено', 'конфлікт', 'забагато запитів', 'забагато спроб', 'некоректний запит',
])

// Framework texts that carry internals (routes, models, methods): never shown, whatever follows.
const INTERNAL_MESSAGES: readonly RegExp[] = [
  /^the \S+ method is not supported for (?:this )?route\b/,
  /^no query results for model\b/,
  /^the route .* could not be found$/,
  /^no route found for\b/,
]

function normalized(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/gu, "'")
    .replace(/\s+/gu, ' ')
    .replace(/[\s.!?…。]+$/u, '')
    .trim()
}

/**
 * Whether a server `message` only repeats what the page already says (a
 * reason phrase such as "Not Found", a framework's stock text, or one of the
 * page's own texts in `own`) or carries framework internals. Such a message
 * is not shown.
 */
export function isGenericMessage(message: string, own: readonly string[] = []): boolean {
  const text = normalized(message)
  return text === '' || GENERIC_MESSAGES.has(text) || INTERNAL_MESSAGES.some((pattern) => pattern.test(text)) || own.some((line) => normalized(line) === text)
}
