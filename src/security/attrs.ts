/**
 * Filtering of `field.attrs` (`common.schema.json#/$defs/attrs`) before they
 * are bound to an input.
 *
 * The spec rejects event handlers (`on*`) and `style`. The renderer goes
 * further and binds only an **allowlist** of plain input attributes:
 * `aria-*` and `data-*` attributes, plus the names in `ALLOWED`.
 *
 * Why an allowlist: the attrs are bound on Nuxt UI components (`UInput`,
 * `UTextarea`), not on a bare `<input>`. A name that matches a component prop
 * (Vue matches `model-modifiers` to `modelModifiers`) becomes that prop
 * instead of an attribute: `as` replaces the wrapper element, `modelModifiers`
 * trims the typed value (a password too), `defaultValue`, `color`, `size`,
 * `icon`, `loading`, ... change the component. Everything the renderer binds
 * itself (identity, value, type, form wiring, URLs, the limits that have
 * their own field properties: `placeholder`, `minLength`, `maxLength`, `min`,
 * `max`, `step`, `rows`) is therefore not on the list either.
 */

import { isMasked } from './masked'

/** The spec attribute-name pattern, verbatim. */
export const SPEC_ATTR_NAME_PATTERN = /^(?![oO][nN])(?![sS][tT][yY][lL][eE]$)[A-Za-z][A-Za-z0-9_:-]*$/

/** Plain input attributes (lowercase) that `field.attrs` may set. */
export const ALLOWED_ATTRS: ReadonlySet<string> = new Set([
  'inputmode',
  'pattern',
  'title',
  'spellcheck',
  'autocapitalize',
  'autocorrect',
  'enterkeyhint',
  'dir',
  'lang',
  'tabindex',
  'accept',
])

/** `aria-*` and `data-*` (lowercase, after the prefix a letter or digit first). */
const PREFIXED = /^(?:aria|data)-[a-z0-9][a-z0-9_:-]*$/

/**
 * Prefixed names that are still refused: `aria-invalid` is bound by the
 * renderer, `data-slot` is the Nuxt UI styling hook of the component root.
 */
const DENIED_PREFIXED: ReadonlySet<string> = new Set(['aria-invalid', 'data-slot'])

/**
 * Props of `UInput` and `UTextarea` (Nuxt UI 4.13.1), normalized with
 * `normalizeName`. No allowed name may normalize to one of them; the attrs
 * test keeps this list in sync with the installed components.
 */
export const COMPONENT_PROPS: ReadonlySet<string> = new Set(
  [
    'as',
    'id',
    'name',
    'type',
    'placeholder',
    'color',
    'variant',
    'size',
    'required',
    'autocomplete',
    'autofocus',
    'autofocusDelay',
    'autoresize',
    'autoresizeDelay',
    'disabled',
    'highlight',
    'fixed',
    'maxrows',
    'rows',
    'modelValue',
    'defaultValue',
    'modelModifiers',
    'class',
    'ui',
    'icon',
    'avatar',
    'leading',
    'leadingIcon',
    'trailing',
    'trailingIcon',
    'loading',
    'loadingIcon',
  ].map((name) => normalizeName(name)),
)

/**
 * The form Vue compares prop names in, made case-insensitive: Vue camelizes
 * an attribute name (`model-modifiers` -> `modelModifiers`) before it looks
 * for a prop; lowercasing that and dropping the hyphens gives one key for
 * `modelModifiers`, `model-modifiers`, `Model-Modifiers` and `modelmodifiers`.
 */
export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/-/g, '')
}

export type AttrValue = string | number | boolean

// D68: a number in `attrs` is a safe integer; a fraction is a decimal string.
function isAttrValue(value: unknown): value is AttrValue {
  return typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isSafeInteger(value))
}

/** True when `name` may be bound from `field.attrs` (compared case-insensitively). */
export function isAllowedAttrName(name: string): boolean {
  if (!SPEC_ATTR_NAME_PATTERN.test(name)) {
    return false
  }
  const lower = name.toLowerCase()
  const listed = ALLOWED_ATTRS.has(lower) || (PREFIXED.test(lower) && !DENIED_PREFIXED.has(lower))
  return listed && !COMPONENT_PROPS.has(normalizeName(lower))
}

/**
 * The allowed part of `field.attrs`, with lowercase names (so Vue sets them
 * as plain attributes, never as DOM properties or component props). Values
 * must be strings, safe integers or booleans, as in the spec (D68).
 */
export function safeAttrs(attrs: unknown): Record<string, AttrValue> {
  const out: Record<string, AttrValue> = {}
  if (typeof attrs !== 'object' || attrs === null || Array.isArray(attrs)) {
    return out
  }
  for (const [name, value] of Object.entries(attrs)) {
    if (isAllowedAttrName(name) && isAttrValue(value)) {
      out[name.toLowerCase()] = value
    }
  }
  return out
}

/**
 * The attrs bound on a field's input: `safeAttrs(field.attrs)`, and nothing
 * at all on a masked field (`isMasked`: any `masked` but `false`/absent). Allowed names such as `title`, `aria-*` and
 * `data-*` would put text in the DOM, and the value of a masked field must
 * not appear there unmasked under any name.
 */
export function fieldAttrs(field: { attrs?: unknown; masked?: unknown }): Record<string, AttrValue> {
  return isMasked(field.masked) ? {} : safeAttrs(field.attrs)
}

/**
 * `aria-*` names a select never takes from `attrs` (D63): the combobox state
 * the renderer keeps, the control's accessible name, and id references.
 */
const SELECT_DENIED_ARIA: ReadonlySet<string> = new Set([
  'aria-expanded',
  'aria-controls',
  'aria-activedescendant',
  'aria-haspopup',
  'aria-autocomplete',
  'aria-invalid',
  'aria-required',
  'aria-disabled',
  'aria-readonly',
  'aria-multiselectable',
  'aria-busy',
  'aria-hidden',
  'aria-selected',
  'aria-checked',
  'aria-pressed',
  'aria-modal',
  'aria-live',
  'aria-atomic',
  'aria-relevant',
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'aria-errormessage',
  'aria-owns',
  'aria-details',
  'aria-flowto',
])

/**
 * `data-*` names the trigger sets itself, which a fallthrough attr would
 * override: the renderer's `data-xk` hook, Nuxt UI's `data-slot` styling hook
 * and the reka-ui state the theme styles on.
 */
const SELECT_DENIED_DATA: ReadonlySet<string> = new Set(['data-xk', 'data-slot', 'data-state', 'data-disabled', 'data-placeholder', 'data-highlighted'])

function isSelectAttrName(lower: string): boolean {
  if (lower === 'title') {
    return true
  }
  if (lower.startsWith('aria-')) {
    return lower.length > 5 && !SELECT_DENIED_ARIA.has(lower)
  }
  return lower.startsWith('data-') && lower.length > 5 && !lower.startsWith('data-xk-') && !lower.startsWith('data-reka-') && !SELECT_DENIED_DATA.has(lower)
}

/**
 * The attrs bound on the focused element of a `select` or `async_select`
 * (D63): plain `aria-*`, `data-*` other than `data-xk-*`, and a string
 * `title`; names lowercased, numbers and booleans as their JSON text, nothing
 * on a masked field.
 */
export function selectAttrs(field: { attrs?: unknown; masked?: unknown }): Record<string, string> {
  const out: Record<string, string> = {}
  const attrs = field.attrs
  if (isMasked(field.masked) || typeof attrs !== 'object' || attrs === null || Array.isArray(attrs)) {
    return out
  }
  for (const [name, value] of Object.entries(attrs)) {
    const lower = name.toLowerCase()
    if (!SPEC_ATTR_NAME_PATTERN.test(name) || !isSelectAttrName(lower) || !isAttrValue(value)) {
      continue
    }
    if (lower === 'title') {
      if (typeof value === 'string') {
        out[lower] = value
      }
    } else {
      out[lower] = String(value)
    }
  }
  return out
}
