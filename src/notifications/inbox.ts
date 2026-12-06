import { getJson, postJson, retryNotBefore, type JsonAnswer } from '../http'
import { notificationHref, safeEndpoint } from '../security/href'
import { readMenuBadges, type MenuBadges } from './menuBadges'

/**
 * The notifications inbox (§8.9, `notifications.schema.json`):
 * `GET {base}?page=N` answers `{items, unreadCount, hasMore?}`;
 * `POST {base}/{id}/read` and `POST {base}/read-all` answer 204. Every call
 * is plain JSON with `X-Xitekit: 1` (D24).
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export interface InboxItem {
  id: string
  title: string
  message?: string
  /** The checked target (`localHref`, D21), or `undefined` for none. */
  href?: string
  read: boolean
  createdAt: string
}

export interface InboxPage {
  items: InboxItem[]
  unreadCount: number
  hasMore: boolean
  /** D75: live menu badges carried by this answer. */
  menuBadges?: MenuBadges
}

const NOTIFICATION_KEYS = new Set(['id', 'title', 'message', 'url', 'read', 'createdAt'])
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/

/** A notification id the renderer puts into a URL: 1–64 characters, no `/`, `\`, whitespace or control character. */
export function isNotificationId(value: unknown): value is string {
  // eslint-disable-next-line no-control-regex
  return typeof value === 'string' && value.length >= 1 && value.length <= 64 && !/[/\\\s\u0000-\u001f\u007f]/.test(value) && value !== '.' && value !== '..'
}

/** One notification, or `undefined` when it breaks the schema (it is left out). */
export function readNotification(value: unknown): InboxItem | undefined {
  if (!isRecord(value) || !Object.keys(value).every((key) => NOTIFICATION_KEYS.has(key))) {
    return undefined
  }
  const { id, title, message, read, createdAt } = value
  if (!isNotificationId(id) || typeof title !== 'string' || typeof read !== 'boolean' || typeof createdAt !== 'string' || !INSTANT.test(createdAt)) {
    return undefined
  }
  if (message !== undefined && typeof message !== 'string') {
    return undefined
  }
  const item: InboxItem = { id, title, read, createdAt }
  if (typeof message === 'string' && message !== '') {
    item.message = message
  }
  const href = notificationHref(value)
  if (href !== undefined) {
    item.href = href
  }
  return item
}

/** A notifications page; malformed items are left out. `undefined` when the page itself is malformed. */
export function readInboxPage(body: unknown): InboxPage | undefined {
  if (!isRecord(body) || !Array.isArray(body.items) || Object.keys(body).some((key) => !['items', 'unreadCount', 'hasMore', 'menuBadges'].includes(key))) {
    return undefined
  }
  const menuBadges = body.menuBadges === undefined ? undefined : readMenuBadges(body.menuBadges)
  if (body.menuBadges !== undefined && menuBadges === undefined) {
    return undefined
  }
  const { unreadCount, hasMore } = body
  if (typeof unreadCount !== 'number' || !Number.isSafeInteger(unreadCount) || unreadCount < 0 || (hasMore !== undefined && typeof hasMore !== 'boolean')) {
    return undefined
  }
  const page: InboxPage = { items: body.items.flatMap((item) => readNotification(item) ?? []), unreadCount, hasMore: hasMore === true }
  if (menuBadges !== undefined) {
    page.menuBadges = menuBadges
  }
  return page
}

/** `{base}?page=N`, `{base}/{id}/read` or `{base}/read-all`, or `undefined` for a base that is not a spec endpoint. */
export function inboxTarget(base: unknown, call: { page: number } | { read: string } | 'read-all'): string | undefined {
  const endpoint = safeEndpoint(base)
  if (endpoint === undefined) {
    return undefined
  }
  if (call === 'read-all') {
    return `${endpoint}/read-all`
  }
  if ('read' in call) {
    return isNotificationId(call.read) ? `${endpoint}/${encodeURIComponent(call.read)}/read` : undefined
  }
  return Number.isSafeInteger(call.page) && call.page >= 1 ? `${endpoint}?page=${call.page}` : undefined
}

export type InboxResult =
  | { state: 'ready'; page: InboxPage }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'throttled'; notBefore: number }
  | { state: 'error'; status?: number }

export async function loadInbox(base: unknown, page: number, signal?: AbortSignal): Promise<InboxResult> {
  const target = inboxTarget(base, { page })
  if (target === undefined) {
    return { state: 'error' }
  }
  return interpret(await getJson(target, { signal }))
}

function interpret(answer: JsonAnswer | 'network'): InboxResult {
  if (answer === 'network') {
    return { state: 'error' }
  }
  if (answer.status === 401 || answer.status === 419) {
    return { state: 'expired', status: answer.status }
  }
  if (answer.status === 429) {
    return { state: 'throttled', notBefore: retryNotBefore(answer) ?? Date.now() }
  }
  const page = answer.status === 200 && answer.json ? readInboxPage(answer.body) : undefined
  return page === undefined ? { state: 'error', status: answer.status } : { state: 'ready', page }
}

/** `POST` a read mark; `true` on a 2xx. */
export async function markInbox(base: unknown, call: { read: string } | 'read-all'): Promise<JsonAnswer | 'network' | 'refused'> {
  const target = inboxTarget(base, call)
  if (target === undefined) {
    return 'refused'
  }
  return postJson(target, {})
}
