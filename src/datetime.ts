import { shallowRef } from 'vue'

/**
 * D88: `xk.datetime` `{timeZone?, hourCycle?, dateStyle?, locale?}`, the zone,
 * hour cycle and date style of every instant the renderer shows or edits;
 * D252: `locale` formats dates and times apart from the interface language,
 * and `dateStyle: "numeric"` is `26.12.2026` in `uk`.
 * Instants stay UTC on the wire; calendar dates are never converted.
 *
 * The settings of the last full visit are kept here (a partial reload has
 * no `xk` and keeps them), so the plain formatting functions of cells,
 * stats, charts and notifications read them without each caller passing
 * them; `datetimeView()` reads a ref, so a computed that formats tracks it.
 *
 * A zone the engine rejects is retried under its known alias
 * (`Europe/Kyiv` ↔ `Europe/Kiev`, …); when that fails too the browser's zone
 * is used and named (`fallbackZone`), so no time is read or shown in a zone
 * the user cannot see (item 4).
 */
interface DatetimeView {
  /** The resolved IANA zone; absent: the browser's zone. */
  timeZone?: string
  hourCycle?: 'h23' | 'h12'
  dateStyle: DateStyle
  /** D252: the formatting locale, when sent and the engine has its data; absent: the interface locale. */
  locale?: string
  /** `timeZone` was sent: inputs name the zone they use. */
  zoneSent: boolean
  /** `timeZone` was sent but could not be resolved: the browser's zone, by name. */
  fallbackZone?: string
}

type DateStyle = 'short' | 'medium' | 'long' | 'numeric'

const DATE_STYLES: readonly string[] = ['short', 'medium', 'long', 'numeric']

/** `common.schema.json#/$defs/locale`. */
const LOCALE = /^[a-z]{2,3}(-[A-Z]{2})?$/

/** The locale when it is one and the engine has its data (D252 item 2), else `undefined`. */
function formattingLocale(value: unknown): string | undefined {
  if (typeof value !== 'string' || !LOCALE.test(value)) {
    return undefined
  }
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([value]).length > 0 ? value : undefined
  } catch {
    return undefined
  }
}

const DEFAULT_VIEW: DatetimeView = Object.freeze({ dateStyle: 'medium', zoneSent: false }) as DatetimeView

/** `shared-props.schema.json#/$defs/datetimeSettings` `timeZone`: `UTC` or an IANA name, never an offset. */
const ZONE = /^(UTC|[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){1,2})$/

/** Renamed tz database zones, both ways: engines with an older database know only one name. */
const ZONE_ALIASES: Readonly<Record<string, string>> = {
  'Europe/Kyiv': 'Europe/Kiev',
  'Europe/Kiev': 'Europe/Kyiv',
  'Asia/Kolkata': 'Asia/Calcutta',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Ho_Chi_Minh': 'Asia/Saigon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Kathmandu': 'Asia/Katmandu',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Yangon': 'Asia/Rangoon',
  'Asia/Rangoon': 'Asia/Yangon',
  'America/Nuuk': 'America/Godthab',
  'America/Godthab': 'America/Nuuk',
  'Pacific/Kanton': 'Pacific/Enderbury',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Atlantic/Faroe': 'Atlantic/Faeroe',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
}

function zoneWorks(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(0)
    return true
  } catch {
    return false
  }
}

/** The zone as the engine knows it, its alias, or `undefined`. */
export function resolveTimeZone(zone: unknown): string | undefined {
  if (typeof zone !== 'string' || zone.length > 64 || !ZONE.test(zone)) {
    return undefined
  }
  if (zoneWorks(zone)) {
    return zone
  }
  const alias = ZONE_ALIASES[zone]
  return alias !== undefined && zoneWorks(alias) ? alias : undefined
}

/** The browser's own zone name. */
export function browserZone(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** `xk.datetime`, read; a key that breaks its definition is left out. */
export function readDatetimeSettings(value: unknown): DatetimeView {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return DEFAULT_VIEW
  }
  const settings = value as Record<string, unknown>
  const view: DatetimeView = { dateStyle: 'medium', zoneSent: false }
  if (typeof settings.dateStyle === 'string' && DATE_STYLES.includes(settings.dateStyle)) {
    view.dateStyle = settings.dateStyle as DateStyle
  }
  const locale = formattingLocale(settings.locale)
  if (locale !== undefined) {
    view.locale = locale
  }
  if (settings.hourCycle === 'h23' || settings.hourCycle === 'h12') {
    view.hourCycle = settings.hourCycle
  }
  if (settings.timeZone !== undefined) {
    view.zoneSent = true
    const zone = resolveTimeZone(settings.timeZone)
    if (zone !== undefined) {
      view.timeZone = zone
    } else {
      view.fallbackZone = browserZone()
    }
  }
  return view
}

const current = shallowRef<DatetimeView>(DEFAULT_VIEW)
let currentKey = ''

/** Applies `xk.datetime` of a full visit; the same settings keep the same view. */
export function setDatetimeSettings(value: unknown): void {
  const key = JSON.stringify(value ?? null)
  if (key !== currentKey) {
    currentKey = key
    current.value = readDatetimeSettings(value)
  }
}

/** The settings in force (reactive). */
export function datetimeView(): DatetimeView {
  return current.value
}

/** The locale dates and times are formatted in: `xk.datetime.locale` (D252), else the interface locale `fallback`. */
export function dateLocale(fallback: string, view: DatetimeView = datetimeView()): string {
  return view.locale ?? fallback
}

/** D252 item 1: `numeric`, Gregorian with Latin digits. */
const NUMERIC_DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric', calendar: 'gregory', numberingSystem: 'latn' }

/** `Intl.DateTimeFormat` options for the date part in the date style. */
export function dateOptions(view: DatetimeView = datetimeView()): Intl.DateTimeFormatOptions {
  return view.dateStyle === 'numeric' ? { ...NUMERIC_DATE } : { dateStyle: view.dateStyle }
}

/** `Intl.DateTimeFormat` options for a time of day: `timeStyle: "short"` with the hour cycle. */
export function timeOptions(view: DatetimeView = datetimeView()): Intl.DateTimeFormatOptions {
  return view.hourCycle ? { timeStyle: 'short', hourCycle: view.hourCycle } : { timeStyle: 'short' }
}

/**
 * `Intl.DateTimeFormat` options for an instant: the date style, `timeStyle: "short"` with `time`, the zone and the hour cycle.
 * Not for `numeric` with a time (Intl refuses `timeStyle` beside day fields): use `formatInstant`.
 */
export function instantOptions(time: boolean, view: DatetimeView = datetimeView()): Intl.DateTimeFormatOptions {
  const options: Intl.DateTimeFormatOptions = { dateStyle: view.dateStyle === 'numeric' ? 'short' : view.dateStyle }
  if (time) {
    options.timeStyle = 'short'
    if (view.hourCycle) {
      options.hourCycle = view.hourCycle
    }
  }
  if (view.timeZone) {
    options.timeZone = view.timeZone
  }
  return options
}

function format(locale: string, options: Intl.DateTimeFormatOptions, date: Date): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date)
  } catch {
    return new Intl.DateTimeFormat('en', options).format(date)
  }
}

/**
 * A date (`time: false`) or a date and time in the settings in force: the
 * formatting locale (D252, else `fallback`), date style, hour cycle and
 * `timeZone` (default: the view's zone; `UTC` for calendar dates).
 * With `numeric` the time is formatted on its own and joined with `, `.
 */
export function formatInstant(date: Date, time: boolean, fallback: string, timeZone: string | undefined = undefined, view: DatetimeView = datetimeView()): string {
  const locale = dateLocale(fallback, view)
  const zone = timeZone ?? view.timeZone
  const zoned = zone ? { timeZone: zone } : {}
  if (view.dateStyle !== 'numeric') {
    return format(locale, { ...instantOptions(time, view), ...zoned }, date)
  }
  const day = format(locale, { ...NUMERIC_DATE, ...zoned }, date)
  return time ? `${day}, ${format(locale, { ...timeOptions(view), ...zoned }, date)}` : day
}

const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
]

/**
 * How long ago `date` was, in whole units of the interface language ("2 hours
 * ago"); under a minute, and a time ahead of this device's clock, is "now".
 */
export function formatRelative(date: Date, now: number, locale: string): string {
  const seconds = Math.floor((now - date.getTime()) / 1000)
  const unit = RELATIVE_UNITS.find(([, size]) => seconds >= size)
  const write = (tag: string): string =>
    unit === undefined
      ? new Intl.RelativeTimeFormat(tag, { numeric: 'auto' }).format(0, 'second')
      : new Intl.RelativeTimeFormat(tag).format(-Math.floor(seconds / unit[1]), unit[0])
  try {
    return write(locale)
  } catch {
    // Not a language tag the engine accepts.
    return write('en')
  }
}

/** The short name of `zone` at `date` (`EET`, `GMT+2`) in `locale`, or the zone itself. */
export function zoneShortName(zone: string | undefined, locale: string, date: Date = new Date()): string {
  const name = zone ?? browserZone()
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZone: name, timeZoneName: 'short' }).formatToParts(date).find((entry) => entry.type === 'timeZoneName')
    return part?.value ?? name
  } catch {
    return name
  }
}

interface WallTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const wallFormats = new Map<string, Intl.DateTimeFormat>()

function wallFormat(zone: string): Intl.DateTimeFormat {
  let format = wallFormats.get(zone)
  if (format === undefined) {
    format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    })
    wallFormats.set(zone, format)
  }
  return format
}

function wallOf(time: number, zone: string): WallTime {
  const parts = wallFormat(zone).formatToParts(new Date(time))
  const read = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return { year: read('year'), month: read('month'), day: read('day'), hour: read('hour') % 24, minute: read('minute'), second: read('second') }
}

function wallMs(wall: WallTime): number {
  const date = new Date(Date.UTC(2000, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second))
  date.setUTCFullYear(wall.year)
  return date.getTime()
}

/** The zone's offset from UTC at `time`, in milliseconds. */
function offsetAt(time: number, zone: string): number {
  return wallMs(wallOf(time, zone)) - Math.floor(time / 1000) * 1000
}

/** The wall time of an instant in `zone`. */
export function wallTime(time: number, zone: string): WallTime {
  return wallOf(time, zone)
}

/**
 * The instant of a wall time in `zone` (D88 item 3): a wall time that does
 * not exist (a spring-forward gap) moves forward by the gap, an ambiguous
 * one (fall-back) takes the earlier instant.
 */
export function instantOfWall(wall: WallTime, zone: string): number {
  const guess = wallMs(wall)
  const day = 24 * 60 * 60 * 1000
  const before = offsetAt(guess - day, zone)
  const after = offsetAt(guess + day, zone)
  const candidates = [...new Set([guess - before, guess - after])].filter((time) => wallMs(wallOf(time, zone)) === guess).sort((a, b) => a - b)
  // In a gap no instant has this wall time: the offset from before the jump moves it forward by the gap.
  return candidates[0] ?? guess - before
}
