import type { Field } from '../spec'

/**
 * `tags` and `text_list` values (D60): arrays of strings. A missing or
 * `null` value reads as `[]`; anything that is not a string is dropped.
 */

/** Hard bound of a value, in items as sent (`stringListValue.maxItems`). */
export const STRING_LIST_MAX = 1000
/** Hard bound of an item, in code points after the trim. */
export const STRING_ITEM_MAX = 255

export type StringListField = Extract<Field, { type: 'tags' | 'text_list' }>

export function isStringListField(field: Field): field is StringListField {
  return field.type === 'tags' || field.type === 'text_list'
}

/** The value as a string array: `[]` for a missing, `null` or broken value, non-string items left out. */
export function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** Items the field accepts at most: its `maxItems`, never above `STRING_LIST_MAX`. */
export function itemLimit(field: StringListField): number {
  const max = field.maxItems
  return typeof max === 'number' && Number.isInteger(max) && max >= 1 ? Math.min(max, STRING_LIST_MAX) : STRING_LIST_MAX
}

function codePoints(value: string): number {
  return Array.from(value).length
}

/** Unicode White_Space (as D37: not U+FEFF, which JS `\s` would also strip). */
const WHITE_SPACE = '[\\u0009-\\u000D\\u0020\\u0085\\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000]'
const EDGES = new RegExp(`^${WHITE_SPACE}+|${WHITE_SPACE}+$`, 'gu')

/** D60 §Cleaning: Unicode White_Space trimmed at both ends. */
export function trimItem(value: string): string {
  return value.replace(EDGES, '')
}

/** A trimmed label the user may add: not empty, no control character, at most 255 code points. */
export function acceptableItem(value: string): boolean {
  // eslint-disable-next-line no-control-regex
  return value !== '' && codePoints(value) <= STRING_ITEM_MAX && !/[\u0000-\u001f\u007f-\u009f]/u.test(value)
}

/**
 * The next `tags` value after the user picked or typed `next`: trimmed,
 * empty and invalid items dropped, duplicates dropped (the first wins),
 * order kept, and with `allowCreate: false` only suggestions (or labels
 * the value already had). Growth past the item limit is refused: the
 * previous value is kept.
 */
export function nextTags(field: Extract<Field, { type: 'tags' }>, previous: readonly string[], next: readonly unknown[]): string[] {
  const suggestions = new Set(Array.isArray(field.suggestions) ? field.suggestions.filter(isSuggestion) : [])
  const had = new Set(previous)
  const out: string[] = []
  for (const raw of next) {
    if (typeof raw !== 'string') {
      continue
    }
    const item = trimItem(raw)
    if (!acceptableItem(item) || out.includes(item)) {
      continue
    }
    if (field.allowCreate === false && !suggestions.has(item) && !had.has(item)) {
      continue
    }
    out.push(item)
  }
  return out.length > itemLimit(field) && out.length > previous.length ? [...previous] : out
}

/** D112 item 10: a tag suggestion is a non-empty string of at most 255 characters (repeats are dropped by the callers' sets). */
export function isSuggestion(item: unknown): item is string {
  return typeof item === 'string' && item !== '' && codePoints(item) <= 255
}
