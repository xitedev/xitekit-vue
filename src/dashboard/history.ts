import { router } from '@inertiajs/vue3'
import type { TableWidgetFeatures } from '../spec'
import { safeLocalHref } from '../security/href'
import { emptyQuery, queryPairs, type TableControls, type TableQuery } from '../table/query'

/**
 * D72: a lazy table widget with `features.history` keeps its state in the
 * page URL under the flat prefix `{id}[`. Keys are matched and rewritten as
 * strings, never decoded into nested objects.
 */

export type Pairs = [string, string][]

/** A page URL holds at most this many characters (spec `localHref`). */
export const PAGE_URL_LIMIT = 2048

const NAME = /^[^[\]]+$/
const SEGMENTS = /^(\[[^[\]]*\])*$/
const ONE_NAMED_SEGMENT = /^\[[^[\]]+\]$/

/** Whether a bare table key belongs to a feature that is on. */
export function historyKeyAllowed(bare: string, features: TableWidgetFeatures): boolean {
  const open = bare.indexOf('[')
  const name = open === -1 ? bare : bare.slice(0, open)
  const rest = open === -1 ? '' : bare.slice(open)
  if (!NAME.test(name) || !SEGMENTS.test(rest)) {
    return false
  }
  switch (name) {
    case 'page':
    case 'perPage':
      return features.pagination === true && rest === ''
    case 'sort':
      return features.sort === true && rest === ''
    case 'filter':
      return features.filters === true && /^\[[^[\]]+\]/.test(rest)
    case 'search':
      return features.search === true && (rest === '' || ONE_NAMED_SEGMENT.test(rest))
    case 'strict':
      return features.search === true && rest === ''
    default:
      return false
  }
}

/** The bare key of a namespaced key of widget `id` (`orders[filter][x]` -> `filter[x]`), or undefined. */
function bareKey(key: string, id: string): string | undefined {
  const prefix = `${id}[`
  if (!key.startsWith(prefix)) {
    return undefined
  }
  const match = /^([^[\]]+)\](.*)$/s.exec(key.slice(prefix.length))
  return match ? `${match[1]}${match[2]}` : undefined
}

/** The namespaced form of a bare key (`filter[x]` -> `orders[filter][x]`). */
function namespacedKey(bare: string, id: string): string {
  const open = bare.indexOf('[')
  return open === -1 ? `${id}[${bare}]` : `${id}[${bare.slice(0, open)}]${bare.slice(open)}`
}

/** Decoded pairs of a page URL's query (`application/x-www-form-urlencoded`), in order. */
export function pageQuery(url: string): Pairs {
  const withoutFragment = url.split('#')[0] ?? ''
  const at = withoutFragment.indexOf('?')
  return at === -1 ? [] : [...new URLSearchParams(withoutFragment.slice(at + 1))]
}

/** The query a history widget sends on its first lazy GET: its own keys of enabled features, bare, in order. */
export function readWidgetQuery(page: readonly (readonly [string, string])[], id: string, features: TableWidgetFeatures): Pairs {
  if (features.history !== true) {
    return []
  }
  const out: Pairs = []
  for (const [key, value] of page) {
    const bare = bareKey(key, id)
    if (bare !== undefined && historyKeyAllowed(bare, features)) {
      out.push([bare, value])
    }
  }
  return out
}

/** The page query after a write: every key with the widget prefix removed, the rest in order, the state appended. */
export function writeWidgetQuery(
  page: readonly (readonly [string, string])[],
  id: string,
  features: TableWidgetFeatures,
  state: readonly (readonly [string, string])[],
): Pairs {
  if (features.history !== true) {
    return page.map(([key, value]) => [key, value])
  }
  const prefix = `${id}[`
  const kept: Pairs = page.filter(([key]) => !key.startsWith(prefix)).map(([key, value]) => [key, value])
  for (const [bare, value] of state) {
    if (historyKeyAllowed(bare, features)) {
      kept.push([namespacedKey(bare, id), value])
    }
  }
  return kept
}

/**
 * The page query as text, by the WHATWG urlencoded serializer (D74 item 4,
 * `URLSearchParams.toString()`): every key and value is percent-encoded, so
 * `&`, `=`, `#`, `%`, `+` or a space never splits or injects a parameter.
 */
export function serializePageQuery(pairs: readonly (readonly [string, string])[]): string {
  return new URLSearchParams(pairs.map(([key, value]) => [key, value])).toString()
}

/**
 * The page URL after a write, as text: the path, the other keys in their
 * order, then the widget's keys, serialized as D74 says. Other keys keep
 * their names and values but are re-encoded (`refunds[page]` becomes
 * `refunds%5Bpage%5D`), so the first write may rewrite them once. `undefined` when it
 * is not a `localHref` of at most 2048 characters.
 */
export function writePageUrl(url: string, id: string, features: TableWidgetFeatures, state: readonly (readonly [string, string])[]): string | undefined {
  const [beforeHash = '', ...hashParts] = url.split('#')
  const hash = hashParts.length > 0 ? `#${hashParts.join('#')}` : ''
  const at = beforeHash.indexOf('?')
  const path = at === -1 ? beforeHash : beforeHash.slice(0, at)
  const page = at === -1 ? [] : [...new URLSearchParams(beforeHash.slice(at + 1))]
  const query = serializePageQuery(writeWidgetQuery(page, id, features, state))
  const next = `${path}${query === '' ? '' : `?${query}`}`
  if (next.length > PAGE_URL_LIMIT || safeLocalHref(next) === undefined) {
    return undefined
  }
  return `${next}${hash}`
}

const ORDER = ['filter', 'search', 'strict', 'sort', 'page', 'perPage']

/**
 * The state a history widget writes: the applied query as bare pairs, in
 * the D72 order (filters in table order, search, strict, sort, page,
 * perPage), defaults left out (`queryPairs` already omits page 1, the
 * default sort and page size, empty search and strict off), and a filter
 * whose value is its own `default` left out too (the server applies it
 * anyway). Blank forms of cleared defaults stay.
 */
export function historyState(query: TableQuery, controls: TableControls): Pairs {
  const pairs = queryPairs(query, controls)
  const out: Pairs = []
  for (const control of controls.filters) {
    const prefix = `filter[${control.name}]`
    const own = pairs.filter(([key]) => key === prefix || key.startsWith(`${prefix}[`))
    if (own.length === 0) {
      continue
    }
    if (control.defaultInput !== undefined) {
      const fallback = queryPairs({ ...emptyQuery(), filters: { [control.name]: control.defaultInput } }, { ...controls, filters: [control] })
      if (JSON.stringify(fallback) === JSON.stringify(own)) {
        continue
      }
    }
    out.push(...own)
  }
  for (const base of ORDER.slice(1)) {
    out.push(...pairs.filter(([key]) => (key.split('[')[0] ?? key) === base))
  }
  return out
}

let writes: Promise<void> = Promise.resolve()

/**
 * Replaces the current history entry and the Inertia page `url` without a
 * request. Writes run one after another, each computed from the URL as the
 * previous one left it, so two widgets answering together both land.
 * `next` returns the new URL, or `undefined` to leave it.
 */
export function replacePageUrl(current: () => string, next: (url: string) => string | undefined): void {
  writes = writes.then(
    () =>
      new Promise<void>((resolve) => {
        let url: string | undefined
        try {
          url = next(current())
        } catch {
          url = undefined
        }
        if (url === undefined || url === current()) {
          resolve()
          return
        }
        // A client visit always finishes; the timer only keeps the queue moving if it ever does not.
        const timer = setTimeout(resolve, 2000)
        try {
          router.replace({
            url,
            preserveState: true,
            preserveScroll: true,
            preserveFlash: true,
            onFinish: () => {
              clearTimeout(timer)
              resolve()
            },
          })
        } catch {
          clearTimeout(timer)
          resolve()
        }
      }),
  )
}
