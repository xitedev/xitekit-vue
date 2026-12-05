import { codePoints } from './query'

/**
 * `meta.ignored` (`table-data.schema.json#/$defs/ignored`, Q13): the query
 * parameters the server dropped instead of failing, in query-string order.
 * The renderer lists them in a small dismissible notice above the table, as
 * escaped text with one dictionary message per reason
 * (`ui.table.ignored.<reason>`). The parameter and its echoed `value` are the
 * client's own input; they are shown cut to `MAX_LABEL` code points, at most
 * `MAX_ENTRIES` of them, and never sent anywhere.
 */

export const IGNORED_REASONS = ['unknown', 'masked', 'not_allowed', 'disabled'] as const
export type IgnoredReason = (typeof IGNORED_REASONS)[number]

export interface IgnoredNotice {
  /** `param`, or `param=value` when the server echoed the value. */
  label: string
  reason: IgnoredReason
}

const MAX_ENTRIES = 20
const MAX_LABEL = 120

function isReason(value: unknown): value is IgnoredReason {
  return typeof value === 'string' && (IGNORED_REASONS as readonly string[]).includes(value)
}

function cut(value: string): string {
  const short = codePoints(value, MAX_LABEL)
  return short.length < value.length ? `${short}…` : short
}

/** The well-formed entries of `meta.ignored` (others are skipped), for display. */
export function readIgnored(meta: unknown): IgnoredNotice[] {
  const list = typeof meta === 'object' && meta !== null ? (meta as { ignored?: unknown }).ignored : undefined
  if (!Array.isArray(list)) {
    return []
  }
  const out: IgnoredNotice[] = []
  for (const entry of list) {
    if (out.length >= MAX_ENTRIES) {
      break
    }
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      continue
    }
    const { param, value, reason } = entry as { param?: unknown; value?: unknown; reason?: unknown }
    if (typeof param !== 'string' || param === '' || !isReason(reason) || (value !== undefined && typeof value !== 'string')) {
      continue
    }
    out.push({ label: cut(value === undefined ? param : `${param}=${value}`), reason })
  }
  return out
}
