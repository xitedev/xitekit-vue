import { readRetryAfter, sendConfirmed, xitekitHeaders } from '../http'
import { computedTarget } from '../security/href'
import type { Field } from '../spec'
import type { InjectionKey } from 'vue'

/**
 * `file` and `media_gallery` fields (D69, `upload.schema.json`).
 *
 * An item of the value is `{id}` (a stored media that stays, one of the
 * field's `existing`) or `{token}` (a new upload). A `file` without
 * `multiple: true` holds `null` or one item; a `multiple` file and a
 * gallery hold a list, in the user's order.
 */
export type FileField = Extract<Field, { type: 'file' | 'media_gallery' }>
export type FileItem = { id: string | number } | { token: string }

interface Media {
  id: string | number
  url: string
  thumbnail?: string
  name?: string
  mime?: string
  size?: number
}

/** What the renderer shows for an upload it made itself, by token. */
export interface UploadInfo {
  name?: string
  mime?: string
  size?: number
}

const TOKEN = /^[A-Za-z0-9._~-]{22,256}$/
// `upload.schema.json#/$defs/fileName`: a base name.
// eslint-disable-next-line no-control-regex -- control characters are what it refuses
const FILE_NAME = /^(?![.])[^/\\\u0000-\u001f\u007f]{1,255}$/
const MIME = /^[a-z]+\/[a-z0-9.+-]+$/

export function isFileField(field: Field): field is FileField {
  return field.type === 'file' || field.type === 'media_gallery'
}

/** A list field: a `multiple` file or a gallery. */
export function isFileList(field: FileField): boolean {
  return field.type === 'media_gallery' || field.multiple === true
}

function isUploadToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value)
}

function isKey(value: unknown): value is string | number {
  return (typeof value === 'string' && value.length > 0) || (typeof value === 'number' && Number.isSafeInteger(value))
}

/** An item as D69 shapes it (exactly one of `id`, `token`), else `undefined`. */
export function fileItem(value: unknown): FileItem | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }
  // D115: unknown members are ignored (and never sent back); exactly one of `id`, `token`.
  const record = value as Record<string, unknown>
  if (isKey(record.id) && record.token === undefined) {
    return { id: record.id }
  }
  if (record.id === undefined && isUploadToken(record.token)) {
    return { token: record.token }
  }
  return undefined
}

/** The identity of an item: kept media by `String(id)`, uploads by token. */
export function itemKey(item: FileItem): string {
  return 'id' in item ? `id:${String(item.id)}` : `token:${item.token}`
}

/** The items of a value, in order, malformed ones and repeats dropped. */
export function fileItems(value: unknown): FileItem[] {
  const list = Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]
  const seen = new Set<string>()
  const out: FileItem[] = []
  for (const entry of list) {
    const item = fileItem(entry)
    if (item && !seen.has(itemKey(item))) {
      seen.add(itemKey(item))
      out.push(item)
    }
  }
  return out
}

/**
 * The field's `existing` media with a usable `id`. The URL is not checked
 * here: an entry whose link the renderer will not show still stays in the
 * value, or a save would detach it (D69 item 7). Links go through
 * `safeHref` where they are shown.
 */
export function existingMedia(field: FileField): Media[] {
  const list = Array.isArray(field.existing) ? (field.existing as unknown[]) : []
  return list.filter((media): media is Media => media !== null && typeof media === 'object' && isKey((media as Record<string, unknown>).id))
}

/** The value as the form keeps it: a list, or `null` / one item for a single file. */
export function fileValue(field: FileField, items: readonly FileItem[]): FileItem[] | FileItem | null {
  return isFileList(field) ? [...items] : (items[0] ?? null)
}

/**
 * D69 item 7: the value the server sent, else the ids of `existing` in
 * their order (a single file: the first, or `null`).
 */
export function initialFileValue(field: FileField, values: Readonly<Record<string, unknown>>): FileItem[] | FileItem | null {
  const items = Object.prototype.hasOwnProperty.call(values, field.name)
    ? fileItems(values[field.name])
    : existingMedia(field).map((media) => ({ id: media.id }))
  return fileValue(field, isFileList(field) ? items : items.slice(0, 1))
}

/** Most items the field takes: 1 for a single file, else `maxFiles` (at most 1000). */
export function fileLimit(field: FileField): number {
  if (!isFileList(field)) {
    return 1
  }
  const max = (field as { maxFiles?: unknown }).maxFiles
  return typeof max === 'number' && Number.isSafeInteger(max) && max >= 1 ? Math.min(max, 1000) : 1000
}

/**
 * D69 item 11: `accept` entries are `type/subtype` (`*` as the subtype
 * matches any) or `.ext` (case-insensitive, against the end of the name).
 * No `accept`: anything. A media gallery has no `accept`.
 */
export function acceptsFile(field: FileField, file: { name: string; type: string; size: number }): 'type' | 'size' | undefined {
  const accept = field.type === 'file' && Array.isArray(field.accept) ? field.accept : []
  if (accept.length > 0) {
    const name = file.name.toLowerCase()
    const type = file.type.toLowerCase()
    const ok = accept.some((entry) => {
      if (entry.startsWith('.')) {
        return name.endsWith(entry.toLowerCase())
      }
      // Browsers report no type for many files: the server checks the content.
      if (type === '') {
        return true
      }
      const [major, minor] = entry.split('/')
      const [fileMajor, fileMinor] = type.split('/')
      return fileMajor === major && (minor === '*' || fileMinor === minor)
    })
    if (!ok) {
      return 'type'
    }
  }
  const maxSize = field.type === 'file' ? field.maxSize : undefined
  if (typeof maxSize === 'number' && Number.isSafeInteger(maxSize) && file.size > maxSize) {
    return 'size'
  }
  return undefined
}

/** `POST {endpoint}/upload/{name}` (D25), a `localHref`, else `undefined`. */
export function uploadTarget(endpoint: unknown, name: unknown): string | undefined {
  return computedTarget(endpoint, 'upload', name)
}

/** The `UploadResponse` of a 2xx body, checked (unknown keys ignored, D115), else `undefined`. */
export function readUploadResponse(body: unknown): ({ token: string } & UploadInfo) | undefined {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return undefined
  }
  const record = body as Record<string, unknown>
  if (!isUploadToken(record.token)) {
    return undefined
  }
  if (record.name !== undefined && (typeof record.name !== 'string' || !FILE_NAME.test(record.name))) {
    return undefined
  }
  if (record.mime !== undefined && (typeof record.mime !== 'string' || record.mime.length > 255 || !MIME.test(record.mime))) {
    return undefined
  }
  if (record.size !== undefined && (typeof record.size !== 'number' || !Number.isSafeInteger(record.size) || record.size < 0)) {
    return undefined
  }
  const out: { token: string } & UploadInfo = { token: record.token }
  if (typeof record.name === 'string') {
    out.name = record.name
  }
  if (typeof record.mime === 'string') {
    out.mime = record.mime
  }
  if (typeof record.size === 'number') {
    out.size = record.size
  }
  return out
}

type UploadResult =
  | { type: 'uploaded'; token: string; info: UploadInfo }
  | { type: 'refused'; message?: string }
  | { type: 'throttled'; message?: string; retryAfter?: number }
  | { type: 'too_large' }
  | { type: 'failed' }
  | { type: 'expired'; status: 401 | 419 }
  | { type: 'locked'; message?: string }

function firstMessage(body: unknown, name: string): string | undefined {
  const errors = body !== null && typeof body === 'object' ? (body as { errors?: unknown }).errors : undefined
  if (errors === null || typeof errors !== 'object') {
    return undefined
  }
  const list = (errors as Record<string, unknown>)[name]
  const message = Array.isArray(list) ? list[0] : list
  return typeof message === 'string' && message !== '' ? message : undefined
}

function bodyMessage(body: unknown): string | undefined {
  const message = body !== null && typeof body === 'object' ? (body as { message?: unknown }).message : undefined
  return typeof message === 'string' && message !== '' ? message : undefined
}

/**
 * One upload (D69 items 1–4): `multipart/form-data` with one part `file`,
 * same-origin with credentials, the D24 headers (the browser sets the
 * multipart `Content-Type`), no redirect followed. `target` must already be
 * checked (`uploadTarget`).
 */
export async function uploadFile(target: string, file: File, name: string, options: { signal?: AbortSignal; fetch?: typeof fetch; headers?: Readonly<Record<string, string>>; prompt?: boolean } = {}): Promise<UploadResult> {
  const request = options.fetch ?? fetch
  const body = new FormData()
  body.append('file', file)
  let response: Response
  try {
    response = await sendConfirmed(() => request(target, { method: 'POST', credentials: 'same-origin', redirect: 'error', headers: xitekitHeaders(options.headers), body, signal: options.signal }), options.prompt, options.signal)
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    return { type: 'failed' }
  }
  if (response.status === 413) {
    return { type: 'too_large' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(await response.text())
  } catch {
    parsed = undefined
  }
  if (response.status >= 200 && response.status < 300) {
    const answer = readUploadResponse(parsed)
    if (!answer) {
      return { type: 'failed' }
    }
    const { token, ...info } = answer
    return { type: 'uploaded', token, info }
  }
  if (response.status === 422) {
    return { type: 'refused', message: firstMessage(parsed, name) ?? bodyMessage(parsed) }
  }
  if (response.status === 429) {
    return { type: 'throttled', message: bodyMessage(parsed), retryAfter: readRetryAfter(response.headers.get('Retry-After')) }
  }
  if (response.status === 401 || response.status === 419) {
    return { type: 'expired', status: response.status }
  }
  if (response.status === 423) {
    return { type: 'locked', message: bodyMessage(parsed) }
  }
  return { type: 'failed' }
}

/** Human-readable size (B, KB, MB, GB; 1024-based, one decimal). */
export function formatBytes(size: number): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let value = size
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return unit === 0 ? `${value} B` : `${value.toFixed(1)} ${units[unit]}`
}

/**
 * The file fields of a form with uploads still waiting or running, provided
 * by `useSchemaForm`: a save waits for them (the value would miss the file).
 */
export const FORM_UPLOADS: InjectionKey<Set<symbol>> = Symbol('xitekit.formUploads')
