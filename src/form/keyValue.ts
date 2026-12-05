/**
 * `key_value` values (field.schema.json `keyValue`): an object of string keys
 * to string values. The editor keeps rows, so a row can have an empty or a
 * repeated key while it is typed.
 */
export interface KeyValueRow {
  key: string
  value: string
}

function text(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return value === null || value === undefined ? '' : JSON.stringify(value)
}

/** Rows of a value in its key order; anything but a plain object has none. */
export function keyValueRows(value: unknown): KeyValueRow[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return []
  }
  return Object.entries(value as Record<string, unknown>).map(([key, item]) => ({ key, value: text(item) }))
}

/**
 * The value of the rows: rows without a key are left out (a key is what the
 * server stores), and of repeated keys the last row wins, as in JSON.
 */
export function keyValueObject(rows: readonly KeyValueRow[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const row of rows) {
    if (row.key !== '') {
      // A plain object would take `__proto__` as its prototype.
      Object.defineProperty(out, row.key, { value: row.value, enumerable: true, writable: true, configurable: true })
    }
  }
  return out
}

/** True when the rows say the same as the value (same keys, order and texts). */
export function sameKeyValue(rows: readonly KeyValueRow[], value: unknown): boolean {
  const own = Object.entries(keyValueObject(rows))
  const other = Object.entries(keyValueObject(keyValueRows(value)))
  return own.length === other.length && own.every(([key, item], index) => other[index][0] === key && other[index][1] === item)
}

/** Indexes of rows whose key an earlier or later row repeats. */
export function repeatedKeyRows(rows: readonly KeyValueRow[]): Set<number> {
  const seen = new Map<string, number[]>()
  rows.forEach((row, index) => {
    if (row.key !== '') {
      seen.set(row.key, [...(seen.get(row.key) ?? []), index])
    }
  })
  return new Set([...seen.values()].filter((indexes) => indexes.length > 1).flat())
}

/** Indexes of rows with a value but no key: they would not be sent. */
export function keylessRows(rows: readonly KeyValueRow[]): Set<number> {
  return new Set(rows.flatMap((row, index) => (row.key === '' && row.value !== '' ? [index] : [])))
}

/**
 * A `key_value` value as the form keeps and sends it: an object of strings
 * (`{}` for a missing, `null`, list or other value; numbers and booleans as
 * their text).
 */
export function keyValueValue(value: unknown): Record<string, string> {
  return keyValueObject(keyValueRows(value))
}
