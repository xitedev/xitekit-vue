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
  cache.set(pattern, result ?? null)
  return result
}

function consumed(pattern: string): boolean {
  return [...pattern.matchAll(TOKEN)].reduce((length, match) => length + match[0].length, 0) === pattern.length
}

function piece(date: Date, locale: string, timeZone: string | undefined, options: Intl.DateTimeFormatOptions, type: Intl.DateTimeFormatPartTypes): string {
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat(locale, { ...options, timeZone })
  } catch {
    format = new Intl.DateTimeFormat('en', { ...options, timeZone })
  }
  return format.formatToParts(date).find((part) => part.type === type)?.value ?? ''
}

function pad(value: string, size: number): string {
  return size >= 2 ? value.padStart(size, '0') : value
}

function field(date: Date, locale: string, timeZone: string | undefined, name: string, size: number): string {
  switch (name) {
    case 'y': {
      const year = piece(date, locale, timeZone, { year: 'numeric', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions, 'year')
      return size === 2 ? year.slice(-2).padStart(2, '0') : pad(year, size)
    }
    case 'M':
    case 'L': {
      if (size <= 2) {
        return pad(piece(date, locale, timeZone, { month: 'numeric', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions, 'month'), size)
      }
      const month = size === 3 ? 'short' : size === 4 ? 'long' : 'narrow'
      // `M` is the format form (with a day: "5 грудня"), `L` the stand-alone one.
      return piece(date, locale, timeZone, name === 'M' ? { month, day: 'numeric' } : { month }, 'month')
    }
    case 'd':
      return pad(piece(date, locale, timeZone, { day: 'numeric', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions, 'day'), size)
    case 'E':
      return piece(date, locale, timeZone, { weekday: size === 4 ? 'long' : size === 5 ? 'narrow' : 'short' }, 'weekday')
    case 'H':
      return pad(piece(date, locale, timeZone, { hour: 'numeric', hourCycle: 'h23', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions, 'hour'), size)
    case 'h':
      return pad(piece(date, locale, timeZone, { hour: 'numeric', hourCycle: 'h12', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions, 'hour'), size)
    case 'm':
      return pad(String(timeZone === 'UTC' ? date.getUTCMinutes() : date.getMinutes()), size)
    case 's':
      return pad(String(timeZone === 'UTC' ? date.getUTCSeconds() : date.getSeconds()), size)
    default:
      return piece(date, locale, timeZone, { hour: 'numeric', hourCycle: 'h12' }, 'dayPeriod')
  }
}

/** `date` formatted by a CLDR `pattern`, else `undefined` (unsupported pattern). */
export function formatPattern(date: Date, pattern: unknown, locale: string, timeZone?: string): string | undefined {
  if (typeof pattern !== 'string' || pattern === '' || pattern.length > 64 || Number.isNaN(date.getTime())) {
    return undefined
  }
  const parts = parse(pattern)
  if (!parts) {
    return undefined
  }
  try {
    return parts.map((part) => ('literal' in part ? part.literal : field(date, locale, timeZone, part.field, part.size))).join('')
  } catch {
    return undefined
  }
}
