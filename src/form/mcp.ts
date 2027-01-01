import { computedTarget, isSafeKey, safeEndpoint } from '../security/href'
import type { Form } from '../spec'
import { closed, displayText, hasReauthField, isMcpLevel, isRecord, levelAbove, mcpClient, MCP_LEVELS, type McpClientView, type McpLevel } from './consent'

export type McpItemAction = 'level' | 'revoke'
export type McpReauth = 'code' | 'password' | 'signin'

interface McpItemBase {
  id: string | number
  level: McpLevel
  createdAt: string
  lastUsedAt?: string
  expiresAt: string
  actions: McpItemAction[]
}

export interface McpTokenView extends McpItemBase {
  name: string
  prefix: string
}

export interface McpConnectionView extends McpItemBase {
  client: McpClientView
}

export interface McpView {
  mcpUrl: string
  maxLevel: McpLevel | 'none'
  tokens: McpTokenView[]
  connections: McpConnectionView[]
  limits: { tokens: number; maxDays: Record<McpLevel, number> }
  /** `create` offered now: listed by the server, allowed by `maxLevel` and under the token limit. */
  canCreate: boolean
  reauth: McpReauth
  /** The form carries the field `reauth` names (always for `signin`): create and raises are possible. */
  reauthReady: boolean
}

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/
const MCP_URL = /^https:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?(?:\/[^\s?#]*)?$/
// The fixed part and at most 4 characters of the secret: never more of it.
const TOKEN_PREFIX = /^xkmcp_pat_[A-Za-z0-9_-]{0,4}$/
const SECRET = /^xkmcp_pat_[A-Za-z0-9_-]{43,118}$/
const MAX_ITEMS = 100

/** `common.schema.json#/$defs/instant`. */
export function instant(value: unknown): value is string {
  return typeof value === 'string' && INSTANT.test(value)
}

function itemActions(value: unknown): McpItemAction[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const out: McpItemAction[] = []
  for (const action of value) {
    if ((action !== 'level' && action !== 'revoke') || out.includes(action)) {
      return undefined
    }
    out.push(action)
  }
  return out
}

/** The common members of a token or a connection; undefined when one is malformed. */
function itemBase(item: Record<string, unknown>, maxLevel: McpLevel | 'none'): McpItemBase | undefined {
  const actions = itemActions(item.actions)
  if (
    !isSafeKey(item.id) ||
    !isMcpLevel(item.level) ||
    !instant(item.createdAt) ||
    (item.lastUsedAt !== undefined && !instant(item.lastUsedAt)) ||
    !instant(item.expiresAt) ||
    actions === undefined
  ) {
    return undefined
  }
  // At `none` only `revoke` (D242 item 2): a `level` button would offer nothing to choose.
  const offered = maxLevel === 'none' ? actions.filter((action) => action === 'revoke') : actions
  return {
    id: item.id,
    level: item.level,
    createdAt: item.createdAt,
    lastUsedAt: typeof item.lastUsedAt === 'string' ? item.lastUsedAt : undefined,
    expiresAt: item.expiresAt,
    actions: offered,
  }
}

const TOKEN_KEYS = ['id', 'name', 'level', 'prefix', 'createdAt', 'lastUsedAt', 'expiresAt', 'actions']
const CONNECTION_KEYS = ['id', 'client', 'level', 'createdAt', 'lastUsedAt', 'expiresAt', 'actions']

/** `mcpToken` (closed: a `secret` or any other key beside it fails). */
export function mcpToken(value: unknown, maxLevel: McpLevel | 'none' = 'full'): McpTokenView | undefined {
  if (!isRecord(value) || !closed(value, TOKEN_KEYS)) {
    return undefined
  }
  const base = itemBase(value, maxLevel)
  const name = displayText(value.name, 80)
  if (base === undefined || name === undefined || typeof value.prefix !== 'string' || !TOKEN_PREFIX.test(value.prefix)) {
    return undefined
  }
  return { ...base, name, prefix: value.prefix }
}

/** `mcpConnection` (closed: no token, code or redirect URI). */
export function mcpConnection(value: unknown, maxLevel: McpLevel | 'none' = 'full'): McpConnectionView | undefined {
  if (!isRecord(value) || !closed(value, CONNECTION_KEYS)) {
    return undefined
  }
  const base = itemBase(value, maxLevel)
  const client = mcpClient(value.client)
  return base === undefined || client === undefined ? undefined : { ...base, client }
}

function maxDays(value: unknown): Record<McpLevel, number> | undefined {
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

function list<T extends { id: string | number }>(value: unknown, read: (item: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) {
    return undefined
  }
  const out: T[] = []
  const seen = new Set<string>()
  for (const item of value) {
    const view = read(item)
    // Ids are unique per list (`check:schema`); a duplicate makes every action ambiguous.
    if (view === undefined || seen.has(`${typeof view.id}:${String(view.id)}`)) {
      return undefined
    }
    seen.add(`${typeof view.id}:${String(view.id)}`)
    out.push(view)
  }
  return out
}

/**
 * The `mcp` state of a `profile.mcp` form (D242), or undefined when it is
 * missing or anything in it is malformed or unknown (a `secret` on a token
 * included): the page then shows an error and offers nothing, rather than a
 * partial list of credentials.
 */
export function mcpView(form: Form): McpView | undefined {
  if (form.preset !== 'profile.mcp' || mcpTarget(form.endpoint, { kind: 'create', level: 'read' }) === undefined) {
    return undefined
  }
  const state: unknown = (form as { mcp?: unknown }).mcp
  if (!isRecord(state) || !closed(state, ['mcpUrl', 'maxLevel', 'tokens', 'connections', 'limits', 'actions', 'reauth'])) {
    return undefined
  }
  const { mcpUrl, maxLevel, reauth, limits } = state
  if (
    typeof mcpUrl !== 'string' ||
    mcpUrl.length > 2048 ||
    !MCP_URL.test(mcpUrl) ||
    (maxLevel !== 'none' && !isMcpLevel(maxLevel)) ||
    (reauth !== 'code' && reauth !== 'password' && reauth !== 'signin') ||
    !isRecord(limits) ||
    !closed(limits, ['tokens', 'maxDays']) ||
    typeof limits.tokens !== 'number' ||
    !Number.isInteger(limits.tokens) ||
    limits.tokens < 0 ||
    limits.tokens > 100 ||
    !Array.isArray(state.actions) ||
    !state.actions.every((action) => action === 'create')
  ) {
    return undefined
  }
  const days = maxDays(limits.maxDays)
  const tokens = list(state.tokens, (item) => mcpToken(item, maxLevel))
  const connections = list(state.connections, (item) => mcpConnection(item, maxLevel))
  if (days === undefined || tokens === undefined || connections === undefined) {
    return undefined
  }
  const reauthReady = reauth === 'signin' || hasReauthField(form, reauth)
  return {
    mcpUrl,
    maxLevel,
    tokens,
    connections,
    limits: { tokens: limits.tokens, maxDays: days },
    canCreate: reauthReady && state.actions.includes('create') && maxLevel !== 'none' && tokens.length < limits.tokens,
    reauth,
    reauthReady,
  }
}

/**
 * The levels an item may move to: up to `maxLevel`, without its own; a
 * raise only while the form can re-authenticate (`reauthReady`).
 */
export function levelChoices(view: Pick<McpView, 'maxLevel' | 'reauthReady'>, current?: McpLevel): McpLevel[] {
  if (view.maxLevel === 'none') {
    return []
  }
  const top = MCP_LEVELS.indexOf(view.maxLevel)
  return MCP_LEVELS.filter(
    (level, index) => index <= top && level !== current && (view.reauthReady || (current !== undefined && levelAbove(current, level))),
  )
}

/** D243 item 3 default lifetimes of a personal token, capped by `limits.maxDays`. */
const DEFAULT_DAYS: Record<McpLevel, number> = { read: 30, write: 30, full: 7 }

export function defaultDays(view: Pick<McpView, 'limits'>, level: McpLevel): number {
  return Math.min(DEFAULT_DAYS[level], view.limits.maxDays[level])
}

export type McpCall =
  | { kind: 'create'; level: McpLevel }
  | { kind: 'token-level'; id: string | number; from: McpLevel; to: McpLevel }
  | { kind: 'connection-level'; id: string | number; to: McpLevel }
  | { kind: 'revoke'; list: 'tokens' | 'connections'; id: string | number }

/** The URL of a call: computed from the form's endpoint, only under `/_xk/profile/`. */
export function mcpTarget(endpoint: unknown, call: McpCall): string | undefined {
  const base = safeEndpoint(endpoint)
  if (base === undefined || !/^\/_xk\/profile\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(base)) {
    return undefined
  }
  switch (call.kind) {
    case 'create':
      return computedTarget(base, 'tokens')
    case 'token-level':
      return computedTarget(base, 'tokens', call.id, 'level')
    case 'connection-level':
      return computedTarget(base, 'connections', call.id, 'level')
    case 'revoke':
      return computedTarget(base, call.list, call.id, 'revoke')
  }
}

export type McpAnswer =
  | { type: 'secret'; token: McpTokenView; secret: string }
  | { type: 'token'; token: McpTokenView }
  | { type: 'connection'; connection: McpConnectionView }
  | { type: 'revoked' }

/**
 * Reads an `mcpResponse` (D242, closed) for the call that was made, or
 * undefined when it is not that call's answer: a secret comes only with a
 * create or a raise (never with a lower level), starts with its token's
 * `prefix`, and the token or connection is the one the call named.
 */
export function readMcpAnswer(body: unknown, call: McpCall): McpAnswer | undefined {
  if (!isRecord(body)) {
    return undefined
  }
  const keys = Object.keys(body).sort().join(',')
  const sameId = (id: string | number) => call.kind !== 'create' && 'id' in call && call.id === id
  if (keys === 'secret,token') {
    const token = mcpToken(body.token)
    const secret = body.secret
    const raise = call.kind === 'token-level' && levelAbove(call.to, call.from)
    if (token === undefined || typeof secret !== 'string' || !SECRET.test(secret) || !secret.startsWith(token.prefix)) {
      return undefined
    }
    if ((call.kind === 'create' && token.level === call.level) || (raise && sameId(token.id) && token.level === call.to)) {
      return { type: 'secret', token, secret }
    }
    return undefined
  }
  if (keys === 'token') {
    const token = mcpToken(body.token)
    const lowered = call.kind === 'token-level' && levelAbove(call.from, call.to)
    return token !== undefined && lowered && sameId(token.id) && token.level === call.to ? { type: 'token', token } : undefined
  }
  if (keys === 'connection') {
    const connection = mcpConnection(body.connection)
    return connection !== undefined && call.kind === 'connection-level' && sameId(connection.id) && connection.level === call.to
      ? { type: 'connection', connection }
      : undefined
  }
  if (keys === 'status') {
    return body.status === 'revoked' && call.kind === 'revoke' ? { type: 'revoked' } : undefined
  }
  return undefined
}
