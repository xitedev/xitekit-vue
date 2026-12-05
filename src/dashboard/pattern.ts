/**
 * CLDR date/time patterns (`formatOptions.pattern`, e.g. `dd.MM.yyyy HH:mm`)
 * on top of `Intl`: each field is formatted alone by `Intl.DateTimeFormat`
 * in the display locale, so month and weekday names stay localised.
 *
 * Supported letters: `y` `yy` `yyyy` (year), `M` `MM` `MMM` `MMMM` `MMMMM`
 * (month, format form) and `L…` (stand-alone), `d` `dd`, `E…` `EEEE`
 * `EEEEE` (weekday), `H` `HH`, `h` `hh`, `m` `mm`, `s` `ss`, `a` (day
 * period). Text in single quotes is literal (`''` is a quote); other
 * non-letters are literal. A pattern with any other letter is not supported:
 * `undefined`, and the caller keeps its locale default.
 */
type Part = { literal: string } | { field: string; size: number }

const TOKEN = /'(?:[^']|'')*'|''|([A-Za-z])\1*|[^A-Za-z']+/g
const SUPPORTED: Record<string, number> = { y: 4, M: 5, L: 5, d: 2, E: 5, H: 2, h: 2, m: 2, s: 2, a: 1 }

const cache = new Map<string, Part[] | null>()

function parse(pattern: string): Part[] | undefined {
  const known = cache.get(pattern)
  if (known !== undefined) {
    return known ?? undefined
  }
  const parts: Part[] = []
  let ok = true
  for (const match of pattern.matchAll(TOKEN)) {
    const token = match[0]
    if (token === "''") {
      parts.push({ literal: "'" })
    } else if (token.startsWith("'")) {
      parts.push({ literal: token.slice(1, -1).replace(/''/g, "'") })
    } else if (match[1] !== undefined) {
      const max = SUPPORTED[match[1]]
      if (max === undefined || (match[1] === 'y' && token.length === 3) || token.length > max) {
        ok = false
        break
      }
      parts.push({ field: match[1], size: token.length })
    } else {
      parts.push({ literal: token })
    }
  }
  // An unterminated quote leaves characters the expression did not match.
  const result = ok && parts.length > 0 && consumed(pattern) ? parts : undefined
  if (cache.size >= 256) {
    cache.clear()
  }
  cache.set(pattern, result ?? null)
  return result
}

function consumed(pattern: string): boolean {
  return [...pattern.matchAll(TOKEN)].reduce((length, match) => length + match[0].length, 0) === pattern.length
}

function piece(date: Date, locale: string, timeZone: string | undefined, options: Intl.DateTimeFormatOptions, type: Intl.DateTimeFormatPartTypes): string {
  // Names follow the display locale, always in the Gregorian calendar.
  const settings: Intl.DateTimeFormatOptions = { ...options, calendar: 'gregory', timeZone }
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat(locale, settings)
  } catch {
    format = new Intl.DateTimeFormat('en', settings)
  }
  return format.formatToParts(date).find((part) => part.type === type)?.value ?? ''
}

interface Numbers {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

// Numbers come from one fixed Gregorian, Latin-digit formatter; padding is ours.
function numbers(date: Date, timeZone: string | undefined): Numbers {
  const parts = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return { year: read('year'), month: read('month'), day: read('day'), hour: read('hour') % 24, minute: read('minute'), second: read('second') }
}

function pad(value: number, size: number): string {
  return String(value).padStart(size, '0')
}

function monthName(date: Date, locale: string, timeZone: string | undefined, size: number, standAlone: boolean): string {
  const month = size === 3 ? 'short' : size === 4 ? 'long' : 'narrow'
  // `M` is the format form (with a day: "5 грудня"), `L` the stand-alone one;
  // some locales switch to a number with a day, so fall back to stand-alone.
  const name = standAlone ? '' : piece(date, locale, timeZone, { month, day: 'numeric' }, 'month')
  return name !== '' && !/^\d+$/.test(name) ? name : piece(date, locale, timeZone, { month }, 'month')
}

function field(date: Date, locale: string, timeZone: string | undefined, values: Numbers, name: string, size: number): string {
  switch (name) {
    case 'y':
      return size === 2 ? pad(values.year % 100, 2) : pad(values.year, size)
    case 'M':
    case 'L':
      return size <= 2 ? pad(values.month, size) : monthName(date, locale, timeZone, size, name === 'L')
    case 'd':
      return pad(values.day, size)
    case 'E':
      return piece(date, locale, timeZone, { weekday: size === 4 ? 'long' : size === 5 ? 'narrow' : 'short' }, 'weekday')
    case 'H':
      return pad(values.hour, size)
    case 'h':
      return pad(values.hour % 12 || 12, size)
    case 'm':
      return pad(values.minute, size)
    case 's':
      return pad(values.second, size)
    default:
      return piece(date, locale, timeZone, { hour: 'numeric', hourCycle: 'h12' }, 'dayPeriod')
  }
}

/** Letters a value of each kind has: a date has no time of day, a time no date. */
export const DATE_LETTERS = 'yMLdE'
export const TIME_LETTERS = 'Hhmsa'

/**
 * `date` formatted by a CLDR `pattern`, else `undefined` (an unsupported
 * pattern, or one with a letter outside `letters`).
 */
export function formatPattern(date: Date, pattern: unknown, locale: string, timeZone?: string, letters = DATE_LETTERS + TIME_LETTERS): string | undefined {
  if (typeof pattern !== 'string' || pattern === '' || pattern.length > 64 || Number.isNaN(date.getTime())) {
    return undefined
  }
  const parts = parse(pattern)
  if (!parts || parts.some((part) => 'field' in part && !letters.includes(part.field))) {
    return undefined
  }
  try {
    const values = numbers(date, timeZone)
    return parts.map((part) => ('literal' in part ? part.literal : field(date, locale, timeZone, values, part.field, part.size))).join('')
  } catch {
    return undefined
  }
}
