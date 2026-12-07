import { getJson, retryNotBefore, throttleMessage, type GetJsonOptions } from '../http'
import { safeWidgetUrl } from '../security/href'
import { badgeColor, isIconToken } from '../dashboard/cells'
import { withQuery } from '../table/query'
import type { DetailActivityView } from './model'

/**
 * D99: older entries of an activity block, read in place. The block's
 * `url` and `cursor` come together; "Load more" asks `GET {url}?cursor=`
 * as plain JSON and appends the `activityPage` it gets.
 */

/** `detail.schema.json` cursor of an activity block and page (as D79's palette cursor). */
const CURSOR = /^[A-Za-z0-9._~-]{1,512}$/

/** D99 item 5: entries a block keeps in all; past it "Load more" goes away (the `href` page is for more). */
export const MAX_ACTIVITY_ENTRIES = 1000

/** A block's next page: its checked `url` and the opaque cursor. */
export interface ActivityMore {
  url: string
  cursor: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isActivityCursor(value: unknown): value is string {
  return typeof value === 'string' && CURSOR.test(value)
}

/** The block's `url` and `cursor`, both valid and together, or `undefined` (no "Load more"). */
export function readActivityMore(block: Record<string, unknown>): ActivityMore | undefined {
  // `widgetUrl` has no query: the cursor is the only parameter.
  const url = safeWidgetUrl(block.url)
  return url !== undefined && isActivityCursor(block.cursor) ? { url, cursor: block.cursor } : undefined
}

/** `{url}?cursor=` + `encodeURIComponent(cursor)`. */
export function activityTarget(more: ActivityMore): string | undefined {
  return withQuery(more.url, [['cursor', more.cursor]])
}

const ENTRY_KEYS = new Set(['at', 'text', 'actor', 'icon', 'color'])
/** `common.schema.json#/$defs/instant`: second precision, UTC. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const COLOR = /^[a-z][a-z0-9-]{0,31}$/

/** Plain text of 1 to 4000 code points (JSON Schema counts code points, not UTF-16 units). */
function plainText(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && Array.from(value).length <= 4000
}

/** One `activityEntry` of a page, strictly: a page with any other entry is not an `activityPage`. */
function readEntry(value: unknown): DetailActivityView | undefined {
  if (!isRecord(value) || Object.keys(value).some((key) => !ENTRY_KEYS.has(key))) {
    return undefined
  }
  if (typeof value.at !== 'string' || !INSTANT.test(value.at) || !plainText(value.text)) {
    return undefined
  }
  if ((value.actor !== undefined && !plainText(value.actor)) || (value.icon !== undefined && !isIconToken(value.icon)) || (value.color !== undefined && (typeof value.color !== 'string' || !COLOR.test(value.color)))) {
    return undefined
  }
  return {
    at: value.at,
    text: value.text,
    ...(value.actor === undefined ? {} : { actor: value.actor as string }),
    ...(value.icon === undefined ? {} : { icon: value.icon as string }),
    color: badgeColor(value.color),
  }
}

/** `detail.schema.json#/$defs/activityPage`: `{items, cursor}` and nothing else. */
export function readActivityPage(body: unknown): { items: DetailActivityView[]; cursor: string | null } | undefined {
  if (!isRecord(body) || Object.keys(body).some((key) => key !== 'items' && key !== 'cursor') || !Array.isArray(body.items) || body.items.length > 100) {
    return undefined
  }
  if (body.cursor !== null && !isActivityCursor(body.cursor)) {
    return undefined
  }
  const items: DetailActivityView[] = []
  for (const entry of body.items) {
    const item = readEntry(entry)
    if (item === undefined) {
      return undefined
    }
    items.push(item)
  }
  return { items, cursor: body.cursor }
}

export type ActivityPageResult =
  | { state: 'ready'; items: DetailActivityView[]; cursor: string | null }
  | { state: 'forbidden' }
  | { state: 'not_found' }
  | { state: 'expired'; status: 401 | 419 }
  | { state: 'throttled'; message?: string; notBefore: number }
  | { state: 'error' }

/** Loads the next older page (D99 items 2, 3). Throws only when `signal` aborts. */
export async function loadActivityPage(more: ActivityMore, options: GetJsonOptions = {}): Promise<ActivityPageResult> {
  const target = activityTarget(more)
  if (target === undefined) {
    return { state: 'error' }
  }
  const answer = await getJson(target, options)
  if (answer === 'network') {
    return { state: 'error' }
  }
  switch (answer.status) {
    case 200: {
      const page = answer.json ? readActivityPage(answer.body) : undefined
      return page === undefined ? { state: 'error' } : { state: 'ready', ...page }
    }
    case 401:
    case 419:
      return { state: 'expired', status: answer.status }
    case 403:
      return { state: 'forbidden' }
    case 404:
      return { state: 'not_found' }
    case 429:
      return { state: 'throttled', message: throttleMessage(answer), notBefore: retryNotBefore(answer) ?? Date.now() + 1000 }
    default:
      return { state: 'error' }
  }
}
