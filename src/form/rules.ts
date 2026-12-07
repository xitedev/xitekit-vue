import type { Field, Form } from '../spec'
import { isSubmitted } from './model'

/**
 * Client rules (D84): the vocabulary of `form.rulesClient` and `field.rules`,
 * applied on blur and on submit. UX only: only `required` may block a submit,
 * every other rule only shows its message; the server validates every save.
 */

export type Rule =
  | { name: 'required' | 'email' | 'url' | 'integer' | 'numeric' }
  | { name: 'min' | 'max'; value: string }
  | { name: 'between'; min: string; max: string }

/** A message to show: a `form.validation.*` key with its parameters. */
export interface RuleFailure {
  key: string
  params: Record<string, string>
  /** `required`: the only failure that may block the submit. */
  blocks: boolean
}

const SAFE_INTEGER = /^-?(0|[1-9][0-9]{0,15})$/
// D68 canonical decimal: no plus, no exponent, no grouping, no leading zeros, no trailing zero, no negative zero.
const CANONICAL_DECIMAL = /^-?(0|[1-9][0-9]*)\.[0-9]*[1-9]$/
const EMAIL = /^[^\s@]+@[^\s@]+$/
const INTEGER = /^[+-]?[0-9]+$/
const NUMERIC = /^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)$/
// Unicode White_Space (JS `\s` also matches U+FEFF, which is not).
const WS = '[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]'
const WHITE_SPACE = new RegExp(`^${WS}*$`, 'u')
const EDGE_SPACE = new RegExp(`^${WS}+|${WS}+$`, 'gu')

function isParam(text: string): boolean {
  if (SAFE_INTEGER.test(text)) {
    return Number.isSafeInteger(Number(text)) && text !== '-0'
  }
  return text.length <= 40 && CANONICAL_DECIMAL.test(text) && !/^-0\.0*$/.test(text)
}

/** One rule string; `undefined` for an unknown rule or a malformed parameter (ignored). */
export function parseRule(text: unknown): Rule | undefined {
  if (typeof text !== 'string') {
    return undefined
  }
  if (text === 'required' || text === 'email' || text === 'url' || text === 'integer' || text === 'numeric') {
    return { name: text }
  }
  const colon = text.indexOf(':')
  if (colon < 0) {
    return undefined
  }
  const name = text.slice(0, colon)
  const param = text.slice(colon + 1)
  if ((name === 'min' || name === 'max') && isParam(param)) {
    return { name, value: param }
  }
  if (name === 'between') {
    const parts = param.split(',')
    if (parts.length === 2 && isParam(parts[0]!) && isParam(parts[1]!) && compareDecimal(parts[0]!, parts[1]!) <= 0) {
      return { name, min: parts[0]!, max: parts[1]! }
    }
  }
  return undefined
}

/** The union of a field's own `rules` and the form's `rulesClient` entry for it. */
export function fieldRules(form: Pick<Form, 'rulesClient'>, field: Field): Rule[] {
  const own = (field as { rules?: unknown }).rules
  const shared = form.rulesClient?.[field.name]
  const rules: Rule[] = []
  for (const text of [...(Array.isArray(own) ? own : []), ...(Array.isArray(shared) ? shared : [])]) {
    const rule = parseRule(text)
    if (rule !== undefined) {
      rules.push(rule)
    }
  }
  return rules
}

/** Exact order of two decimal strings (optional sign, digits, optional fraction). */
export function compareDecimal(a: string, b: string): number {
  const split = (text: string): { negative: boolean; whole: string; fraction: string } => {
    const negative = text.startsWith('-')
    const body = text.replace(/^[+-]/, '')
    const [whole = '', fraction = ''] = body.split('.')
    return { negative, whole: whole.replace(/^0+(?=.)/, '') || '0', fraction: fraction.replace(/0+$/, '') }
  }
  const x = split(a)
  const y = split(b)
  const zero = (part: { whole: string; fraction: string }) => part.whole === '0' && part.fraction === ''
  const xNegative = x.negative && !zero(x)
  const yNegative = y.negative && !zero(y)
  if (xNegative !== yNegative) {
    return xNegative ? -1 : 1
  }
  let order: number
  if (x.whole.length !== y.whole.length) {
    order = x.whole.length < y.whole.length ? -1 : 1
  } else if (x.whole !== y.whole) {
    order = x.whole < y.whole ? -1 : 1
  } else {
    const width = Math.max(x.fraction.length, y.fraction.length)
    const xf = x.fraction.padEnd(width, '0')
    const yf = y.fraction.padEnd(width, '0')
    order = xf === yf ? 0 : xf < yf ? -1 : 1
  }
  return xNegative ? -order : order
}

type Kind = 'text' | 'number' | 'list' | 'other'

function inputKind(field: Field): Kind {
  const type = field.type ?? 'text'
  const inputType = (field as { inputType?: unknown }).inputType
  if (type === 'money' || (type === 'text' && inputType === 'number')) {
    return 'number'
  }
  if (type === 'text' || type === 'textarea') {
    return inputType === 'hidden' ? 'other' : 'text'
  }
  const multiple = (field as { multiple?: unknown }).multiple === true
  if (type === 'tags' || type === 'text_list' || type === 'media_gallery' || ((type === 'select' || type === 'async_select' || type === 'file') && multiple)) {
    return 'list'
  }
  return 'other'
}

function trims(field: Field): boolean {
  const type = field.type ?? 'text'
  return (type === 'text' || type === 'textarea') && (field as { inputType?: unknown }).inputType !== 'password' && (field as { trim?: unknown }).trim !== false
}

/** D84 item 3: `null`, `""`, white space on a trimming input, an empty list, object or file list. Never `0` or `false`. */
export function isEmptyValue(value: unknown, trimming: boolean): boolean {
  if (value === null || value === undefined || value === '') {
    return true
  }
  if (typeof value === 'string') {
    return trimming && WHITE_SPACE.test(value)
  }
  if (Array.isArray(value)) {
    return value.length === 0
  }
  if (typeof FileList !== 'undefined' && value instanceof FileList) {
    return value.length === 0
  }
  if (typeof value === 'object') {
    return Object.keys(value).length === 0
  }
  return false
}

function textOf(value: unknown, trimming: boolean): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }
  if (typeof value !== 'string') {
    return undefined
  }
  return trimming ? value.replace(EDGE_SPACE, '') : value
}

/** The number a number input holds, as a plain decimal string (the money amount; locale parsing is the input's). */
function numberText(field: Field, value: unknown): string | undefined {
  const raw = field.type === 'money' && typeof value === 'object' && value !== null ? (value as { amount?: unknown }).amount : value
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && !/e/i.test(String(raw)) ? String(raw) : undefined
  }
  return typeof raw === 'string' ? raw.trim() : undefined
}

function isUrl(text: string): boolean {
  try {
    const url = new URL(text)
    return (url.protocol === 'http:' || url.protocol === 'https:') && /^https?:\/\//i.test(text)
  } catch {
    return false
  }
}

/**
 * The first failing rule of `field` for `value`, or `undefined`. `required`
 * fails on an empty value; every other rule passes on one. `min`/`max`/
 * `between` count code points on a text input (the value when `integer` or
 * `numeric` is among its rules), bound the value on a number input and the
 * number of items on a list; elsewhere they are ignored.
 */
export function ruleFailure(field: Field, rules: readonly Rule[], value: unknown, attribute: string): RuleFailure | undefined {
  const trimming = trims(field)
  const empty = isEmptyValue(field.type === 'money' && typeof value === 'object' && value !== null ? (value as { amount?: unknown }).amount : value, trimming)
  if (rules.some((rule) => rule.name === 'required') && empty) {
    return { key: 'form.validation.required', params: { attribute }, blocks: true }
  }
  if (empty) {
    return undefined
  }
  let kind = inputKind(field)
  const numericRules = rules.some((rule) => rule.name === 'integer' || rule.name === 'numeric')
  const text = kind === 'number' ? numberText(field, value) : kind === 'text' ? textOf(value, trimming) : undefined
  for (const rule of rules) {
    if (rule.name === 'email' || rule.name === 'url' || rule.name === 'integer' || rule.name === 'numeric') {
      if (text === undefined) {
        continue
      }
      const ok = rule.name === 'email' ? EMAIL.test(text) : rule.name === 'url' ? isUrl(text) : rule.name === 'integer' ? INTEGER.test(text) : NUMERIC.test(text)
      if (!ok) {
        return { key: `form.validation.${rule.name}`, params: { attribute }, blocks: false }
      }
    }
  }
  if (kind === 'text' && numericRules) {
    kind = text !== undefined && NUMERIC.test(text) ? 'number' : 'other'
  }
  for (const rule of rules) {
    if (rule.name !== 'min' && rule.name !== 'max' && rule.name !== 'between') {
      continue
    }
    const min = rule.name === 'min' ? rule.value : rule.name === 'between' ? rule.min : undefined
    const max = rule.name === 'max' ? rule.value : rule.name === 'between' ? rule.max : undefined
    let below: boolean
    let above: boolean
    let suffix: 'length' | 'value' | 'items'
    if (kind === 'number') {
      if (text === undefined || !NUMERIC.test(text)) {
        continue
      }
      below = min !== undefined && compareDecimal(text, min) < 0
      above = max !== undefined && compareDecimal(text, max) > 0
      suffix = 'value'
    } else if (kind === 'text' || kind === 'list') {
      // A translatable value (`{locale: text}`) is no text to count.
      if (kind === 'text' && text === undefined) {
        continue
      }
      const count = kind === 'text' ? [...(text ?? '')].length : Array.isArray(value) ? value.length : typeof FileList !== 'undefined' && value instanceof FileList ? value.length : undefined
      if (count === undefined) {
        continue
      }
      below = min !== undefined && compareDecimal(String(count), min) < 0
      above = max !== undefined && compareDecimal(String(count), max) > 0
      suffix = kind === 'text' ? 'length' : 'items'
    } else {
      continue
    }
    if (below) {
      return { key: `form.validation.min_${suffix}`, params: { attribute, min: min! }, blocks: false }
    }
    if (above) {
      return { key: `form.validation.max_${suffix}`, params: { attribute, max: max! }, blocks: false }
    }
  }
  return undefined
}

/**
 * Fields whose rules apply: inputs the user can change and the save sends
 * (not `visible: false`, readonly, masked or disabled, no hidden input) and
 * not hidden by the caller. A rule on anything else could block a save the
 * user cannot fix.
 */
export function ruleFields(form: Form, hidden: readonly string[] = []): Field[] {
  return form.fields.filter((field) => isSubmitted(field) && field.disabled !== true && !hidden.includes(field.name) && (field as { inputType?: unknown }).inputType !== 'hidden')
}
