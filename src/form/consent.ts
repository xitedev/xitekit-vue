import { safeEndpoint } from '../security/href'
import type { Form } from '../spec'

/** MCP access levels in order (D241, D243 item 1). */
export const MCP_LEVELS = ['read', 'write', 'full'] as const
export type McpLevel = (typeof MCP_LEVELS)[number]

export function isMcpLevel(value: unknown): value is McpLevel {
  return typeof value === 'string' && (MCP_LEVELS as readonly string[]).includes(value)
}

/** `a` is above `b` in the level order. */
export function levelAbove(a: McpLevel, b: McpLevel): boolean {
  return MCP_LEVELS.indexOf(a) > MCP_LEVELS.indexOf(b)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Every key of `value` is one of `keys` (the spec's closed objects). */
export function closed(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key))
}

// form.schema.json#/$defs/mcpHost: lowercase A-labels, or a loopback address with an optional port.
const MCP_HOST = /^(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}|(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?)$/
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/
// mcpClient.name: no control characters (C0, DEL, C1) and no bidi marks, overrides or isolates.
const CLIENT_NAME = /^(?=.*\S)[^\p{Cc}‎‏‪-‮⁦-⁩]+$/u
const DISPLAY_TEXT_UNSAFE = /[\p{Cc}‎‏‪-‮⁦-⁩]/u
const REQUEST_ID = /^[A-Za-z0-9_-]{22,128}$/

export function isMcpHost(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 260 && MCP_HOST.test(value)
}

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOST.test(host)
}

/** Display text shown escaped: something visible, within `max`, no control or bidi characters. */
export function displayText(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length >= 1 && value.length <= max && /\S/.test(value) && !DISPLAY_TEXT_UNSAFE.test(value) ? value : undefined
}

/**
 * The form carries the re-authentication field `kind` names (D241 item 4,
 * D242 item 1): a `code` text input, or a current-password input; `any`
 * accepts either. Without it a call that re-authenticates can only fail.
 */
export function hasReauthField(form: Form, kind: 'code' | 'password' | 'any'): boolean {
  return (form.fields ?? []).some((field) => isReauthField(field, kind))
}

/** One field of a form is the re-authentication input `kind` names: a shown text input. */
export function isReauthField(field: Form['fields'][number], kind: 'code' | 'password' | 'any'): boolean {
  const input = field as { inputType?: unknown; autocomplete?: unknown }
  if (field.type !== 'text' || field.visible === false || input.inputType === 'hidden') {
    return false
  }
  const code = field.name === 'code'
  const password = input.inputType === 'password' && input.autocomplete === 'current-password'
  return kind === 'code' ? code : kind === 'password' ? password : code || password
}

export interface McpClientView {
  name: string
  clientHost: string
  verified: boolean
}

/**
 * `mcpClient` (D241): a sanitised name, an A-label host and the verified
 * mark. Undefined when anything fails. `verified` is dropped (shown as
 * unverified) beside a loopback redirect, which is never verified.
 */
export function mcpClient(value: unknown): McpClientView | undefined {
  if (!isRecord(value) || !closed(value, ['name', 'clientHost', 'verified'])) {
    return undefined
  }
  const { name, clientHost, verified } = value
  if (typeof name !== 'string' || name.length > 100 || !CLIENT_NAME.test(name) || !isMcpHost(clientHost) || typeof verified !== 'boolean') {
    return undefined
  }
  return { name, clientHost, verified }
}

function grantDays(value: unknown): Record<McpLevel, number> | undefined {
  if (!isRecord(value) || !closed(value, MCP_LEVELS)) {
    return undefined
  }
  const out = {} as Record<McpLevel, number>
  for (const level of MCP_LEVELS) {
    const days = value[level]
    if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 365) {
      return undefined
    }
    out[level] = days
  }
  return out
}

export interface ConsentView {
  request: string
  client: McpClientView
  redirectHost: string
  /** The answer goes to this computer (every redirect URI, or this one, is a loopback address). */
  loopback: boolean
  account: string
  levels: { id: McpLevel; allowed: boolean }[]
  requested: McpLevel
  reauth: McpLevel[]
  grantDays: Record<McpLevel, number>
}

/**
 * The `consent` state of an `auth.consent` form (D241), or undefined when it
 * is missing, malformed or has a key the closed state does not know (an
 * OAuth parameter in props included): the page then offers no decision.
 */
export function consentView(form: Form): ConsentView | undefined {
  if (form.preset !== 'auth.consent' || consentTarget(form.endpoint) === undefined) {
    return undefined
  }
  const state: unknown = (form as { consent?: unknown }).consent
  const keys = ['request', 'client', 'redirectHost', 'loopbackOnly', 'account', 'levels', 'requested', 'reauth', 'grantDays']
  if (!isRecord(state) || !closed(state, keys)) {
    return undefined
  }
  const client = mcpClient(state.client)
  const days = grantDays(state.grantDays)
  const account = displayText(state.account, 128)
  if (
    typeof state.request !== 'string' ||
    !REQUEST_ID.test(state.request) ||
    client === undefined ||
    !isMcpHost(state.redirectHost) ||
    typeof state.loopbackOnly !== 'boolean' ||
    account === undefined ||
    days === undefined ||
    !Array.isArray(state.levels) ||
    state.levels.length !== MCP_LEVELS.length ||
    !Array.isArray(state.reauth)
  ) {
    return undefined
  }
  const levels: ConsentView['levels'] = []
  for (const [index, item] of state.levels.entries()) {
    if (!isRecord(item) || !closed(item, ['id', 'allowed']) || item.id !== MCP_LEVELS[index] || typeof item.allowed !== 'boolean') {
      return undefined
    }
    levels.push({ id: MCP_LEVELS[index]!, allowed: item.allowed })
  }
  // `read` is always allowed; `requested` is always an allowed level.
  if (!levels[0]!.allowed || !isMcpLevel(state.requested) || !levels.some((level) => level.id === state.requested && level.allowed)) {
    return undefined
  }
  const reauth: McpLevel[] = []
  for (const level of state.reauth) {
    if ((level !== 'write' && level !== 'full') || reauth.includes(level) || !levels.some((item) => item.id === level && item.allowed)) {
      return undefined
    }
    reauth.push(level)
  }
  // A level that needs re-authentication on a form without the field cannot be approved: fail closed.
  if (reauth.length > 0 && !hasReauthField(form, 'any')) {
    return undefined
  }
  if (state.loopbackOnly && !isLoopbackHost(state.redirectHost)) {
    return undefined
  }
  const loopback = state.loopbackOnly || isLoopbackHost(state.redirectHost)
  return {
    request: state.request,
    client: { ...client, verified: client.verified && !loopback },
    redirectHost: state.redirectHost,
    loopback,
    account,
    levels,
    requested: state.requested,
    reauth,
    grantDays: days,
  }
}

// auth.schema.json#/$defs/consentResponse `redirect`.
const CONSENT_REDIRECT =
  /^(?:https:\/\/[a-z0-9.-]+|http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::[0-9]{1,5})?)(?:[/?][^\s#\p{Cc}]*)?$/u

/**
 * The agent's redirect URI of a consent answer, if it may be opened: the
 * spec pattern, then the parsed URL again (`https:` on the default port, or
 * `http:` on a loopback host; no userinfo, no fragment), and its host must
 * be the `redirectHost` the page showed the actor. Anything else is refused.
 */
export function consentRedirect(value: unknown, redirectHost: string): string | undefined {
  if (!isMcpHost(redirectHost) || typeof value !== 'string' || value.length > 4096 || !CONSENT_REDIRECT.test(value)) {
    return undefined
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  if (url.username !== '' || url.password !== '' || url.hash !== '' || value.includes('#')) {
    return undefined
  }
  if (url.protocol === 'https:') {
    return url.port === '' && url.hostname !== '' && !isLoopbackHost(url.host) && url.host === redirectHost ? value : undefined
  }
  if (url.protocol === 'http:') {
    // `URL.host` drops the default port 80; the shown host may carry it.
    return isLoopbackHost(url.host) && (url.host === redirectHost || `${url.host}:80` === redirectHost) ? value : undefined
  }
  return undefined
}

/** A `consentResponse` (closed: `redirect` alone), checked by `consentRedirect`. */
export function readConsentAnswer(body: unknown, redirectHost: string): string | undefined {
  if (!isRecord(body) || Object.keys(body).length !== 1 || !('redirect' in body)) {
    return undefined
  }
  return consentRedirect(body.redirect, redirectHost)
}

/** The decision endpoint: the form's own endpoint, only under `/_xk/auth/`. */
export function consentTarget(endpoint: unknown): string | undefined {
  const base = safeEndpoint(endpoint)
  return base !== undefined && /^\/_xk\/auth\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(base) ? base : undefined
}
