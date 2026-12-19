import { computedTarget } from '../security/href'
import type { Table } from '../spec'
import { withQuery } from './query'

/**
 * Table export (D245): the declaration the renderer accepts, the download
 * target and the file name it saves. Pure functions; `useTableExport` makes
 * the call.
 *
 * The export control exists only when the actor's schema carries a valid
 * `export` (the server sends it only to actors with the export ability). The
 * file is fetched with `X-Xitekit: 1`, never opened as a plain link, with
 * the table's current query minus `page` and `perPage`.
 */

export type ExportFormat = 'csv' | 'xlsx'

export const EXPORT_FORMATS: readonly ExportFormat[] = ['csv', 'xlsx']

/** What the renderer reads of `table.export`: the formats, in the server's order. */
export interface ExportControl {
  formats: ExportFormat[]
  /** `maxRows` (default 10000), for the `too_many` message when the server sends none. */
  maxRows: number
}

const DEFAULT_MAX_ROWS = 10000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The table's export control, or `undefined` when `export` is absent or broken (no control at all). */
export function readExport(table: Pick<Table, 'export'>): ExportControl | undefined {
  const value: unknown = table.export
  if (!isRecord(value) || !Array.isArray(value.formats)) {
    return undefined
  }
  const formats = value.formats
  if (formats.length < 1 || formats.length > 2 || !formats.every((format) => (EXPORT_FORMATS as readonly unknown[]).includes(format)) || new Set(formats).size !== formats.length) {
    return undefined
  }
  const maxRows = typeof value.maxRows === 'number' && Number.isSafeInteger(value.maxRows) && value.maxRows >= 1 && value.maxRows <= 100000 ? value.maxRows : DEFAULT_MAX_ROWS
  return { formats: formats as ExportFormat[], maxRows }
}

/**
 * `GET {endpoint}/export?format=…&<table query>`: the table's pairs without
 * `page` and `perPage` (an export starts at the first row and ignores the
 * page size), `format` first. `undefined` when the endpoint or the result is
 * refused.
 */
export function exportTarget(endpoint: unknown, format: ExportFormat, pairs: readonly (readonly [string, string])[]): string | undefined {
  if (!(EXPORT_FORMATS as readonly string[]).includes(format)) {
    return undefined
  }
  const base = computedTarget(endpoint, 'export')
  if (base === undefined) {
    return undefined
  }
  const query = pairs.filter(([name]) => name !== 'page' && name !== 'perPage' && name !== 'format' && name !== 'selection')
  return withQuery(base, [['format', format], ...query])
}

/** The media types an export answer may carry, by format. */
export const EXPORT_MEDIA_TYPES: Readonly<Record<ExportFormat, string>> = Object.freeze({
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
})

/** Whether a `Content-Type` header is the media type of `format` (parameters such as `charset` allowed). */
export function isExportMediaType(header: string | null, format: ExportFormat): boolean {
  if (header === null) {
    return false
  }
  const type = header.split(';')[0]?.trim().toLowerCase()
  return type === EXPORT_MEDIA_TYPES[format]
}

const MAX_NAME = 120

/**
 * A file name safe to hand to the browser's download: path separators,
 * reserved characters, controls and format characters (bidi overrides,
 * zero-width) removed, white space collapsed, leading dots and spaces
 * stripped, at most 120 code points; `undefined` when nothing usable is left.
 */
export function cleanFileName(name: string): string | undefined {
  const cleaned = name
    .replace(/[\p{White_Space}]/gu, ' ')
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu, '')
    .replace(/ {2,}/g, ' ')
    .replace(/^[. ]+/, '')
    .replace(/ +$/, '')
  const short = [...cleaned].slice(0, MAX_NAME).join('').replace(/ +$/, '')
  return short === '' ? undefined : short
}

function decodeExtValue(value: string): string | undefined {
  // RFC 8187: charset'language'percent-encoded; only UTF-8 is accepted.
  const match = /^utf-8'[A-Za-z0-9-]*'((?:[A-Za-z0-9!#$&+\-.^_`|~]|%[0-9A-Fa-f]{2})+)$/i.exec(value.trim())
  if (!match) {
    return undefined
  }
  try {
    return decodeURIComponent(match[1]!)
  } catch {
    return undefined
  }
}

function quotedValue(value: string): string | undefined {
  const trimmed = value.trim()
  if (trimmed.startsWith('"')) {
    const match = /^"((?:[^"\\]|\\.)*)"$/.exec(trimmed)
    return match ? match[1]!.replace(/\\(.)/g, '$1') : undefined
  }
  return /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(trimmed) ? trimmed : undefined
}

/** Splits header parameters on `;` outside quoted strings. */
function parameters(header: string): string[] {
  const out: string[] = []
  let current = ''
  let quoted = false
  for (let index = 0; index < header.length; index += 1) {
    const char = header[index]!
    if (char === '\\' && quoted && index + 1 < header.length) {
      current += char + header[index + 1]!
      index += 1
      continue
    }
    if (char === '"') {
      quoted = !quoted
    }
    if (char === ';' && !quoted) {
      out.push(current)
      current = ''
      continue
    }
    current += char
  }
  out.push(current)
  return out
}

/**
 * The file name of an export answer: `filename*` (RFC 8187, UTF-8) when it
 * decodes, else `filename`, then cleaned (`cleanFileName`); `fallback` when
 * the header is absent, not `attachment`, or names nothing usable. The
 * extension is forced to the requested format, so a hostile name cannot
 * save as another type.
 */
export function exportFileName(header: string | null, format: ExportFormat, fallback: string): string {
  let picked: string | undefined
  if (header !== null) {
    const [disposition = '', ...rest] = parameters(header)
    if (disposition.trim().toLowerCase() === 'attachment') {
      let plain: string | undefined
      let extended: string | undefined
      for (const part of rest) {
        const at = part.indexOf('=')
        if (at === -1) {
          continue
        }
        const key = part.slice(0, at).trim().toLowerCase()
        const value = part.slice(at + 1)
        if (key === 'filename*' && extended === undefined) {
          extended = decodeExtValue(value)
        } else if (key === 'filename' && plain === undefined) {
          plain = quotedValue(value)
        }
      }
      picked = cleanFileName(extended ?? plain ?? '')
    }
  }
  const name = picked ?? cleanFileName(fallback) ?? 'export'
  const extension = `.${format}`
  return name.toLowerCase().endsWith(extension) ? name : `${name}${extension}`
}
