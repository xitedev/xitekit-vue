/**
 * Wire values of `datetime` and `time` fields, and the strings native
 * `<input type="date|datetime-local|time">` elements use.
 *
 * - `datetime` without `time`: a calendar date `YYYY-MM-DD`
 *   (`common.schema.json#/$defs/date`), edited as it is.
 * - `datetime` with `time: true`: a canonical UTC instant
 *   `YYYY-MM-DDTHH:MM:SSZ` (`#/$defs/instant`, Q5). It is shown and typed
 *   as wall time (a `datetime-local` input) in `xk.datetime.timeZone`
 *   (D88), else in the browser's time zone, and converted to UTC for the
 *   wire.
 * - `mode: "range"`: `{from, to}` of the above.
 * - `time`: `HH:MM`, or `HH:MM:SS` with `seconds: true` (the spec gives no
 *   pattern; see the open questions).
 *
 * A value that does not match is never put into an input (it shows empty)
 * and is never rewritten: only what the user picks is sent.
 */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/

function validDate(year: number, month: number, day: number): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false
  }
  const days = new Date(Date.UTC(2000, month, 0)).getUTCDate()
  const leap = month === 2 && day === 29 ? (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 : true
  return day <= days && leap
}

/** A calendar date `YYYY-MM-DD` that exists. */
export function isDate(value: unknown): value is string {
  const match = typeof value === 'string' ? DATE.exec(value) : null
  return match !== null && validDate(Number(match[1]), Number(match[2]), Number(match[3]))
}

/** A canonical UTC instant `YYYY-MM-DDTHH:MM:SSZ` that exists. */
export function isInstant(value: unknown): value is string {
  const match = typeof value === 'string' ? INSTANT.exec(value) : null
  return (
    match !== null &&
    validDate(Number(match[1]), Number(match[2]), Number(match[3])) &&
    Number(match[4]) <= 23 &&
    Number(match[5]) <= 59 &&
    Number(match[6]) <= 59
  )
}

/** A time of day: `HH:MM`, or `HH:MM:SS` when `seconds` is true. */
export function isTime(value: unknown, seconds = false): value is string {
  const match = typeof value === 'string' ? TIME.exec(value) : null
  return match !== null && (match[3] !== undefined) === seconds
}

import { instantOfWall, wallTime } from '../datetime'

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0')
}

/** The `datetime-local` input value (wall time in `zone`, else the browser's; seconds kept) of a UTC instant, or `''`. */
export function instantToLocal(value: unknown, zone?: string): string {
  if (!isInstant(value)) {
    return ''
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const wall =
    zone === undefined
      ? { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds() }
      : wallTime(date.getTime(), zone)
  if (wall.year < 1 || wall.year > 9999) {
    return ''
  }
  const base = `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}T${pad(wall.hour)}:${pad(wall.minute)}`
  return wall.second === 0 ? base : `${base}:${pad(wall.second)}`
}

/** The UTC instant of a `datetime-local` input value (wall time in `zone`, else the browser's), or `undefined`. */
export function localToInstant(value: unknown, zone?: string): string | undefined {
  const match = typeof value === 'string' ? LOCAL.exec(value) : null
  if (!match) {
    return undefined
  }
  const [year, month, day, hours, minutes, seconds] = match.slice(1).map((part) => Number(part ?? 0)) as [number, number, number, number, number, number]
  if (!validDate(year, month, day) || hours > 23 || minutes > 59 || seconds > 59) {
    return undefined
  }
  const date = zone === undefined ? new Date(year, month - 1, day, hours, minutes, seconds) : new Date(instantOfWall({ year, month, day, hour: hours, minute: minutes, second: seconds }, zone))
  if (Number.isNaN(date.getTime())) {
    return undefined
  }
  const iso = date.toISOString()
  // `toISOString` writes `±YYYYYY` outside years 0–9999.
  return /^\d{4}-/.test(iso) ? `${iso.slice(0, 19)}Z` : undefined
}

/** The input value for a date or instant, by field kind. */
export function toInput(value: unknown, withTime: boolean, zone?: string): string {
  if (withTime) {
    return instantToLocal(value, zone)
  }
  return isDate(value) ? value : ''
}

/** The wire value of an input value, by field kind: `null` for an empty input, `undefined` for one that does not parse. */
export function fromInput(text: unknown, withTime: boolean, zone?: string): string | null | undefined {
  if (text === '' || text === null || text === undefined) {
    return null
  }
  if (withTime) {
    return localToInstant(text, zone)
  }
  return isDate(text) ? text : undefined
}

/** A `{from, to}` range value, read leniently (either side may be missing or bad). */
export function rangeParts(value: unknown): { from: unknown; to: unknown } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { from: undefined, to: undefined }
  }
  const record = value as Record<string, unknown>
  return { from: record.from, to: record.to }
}
