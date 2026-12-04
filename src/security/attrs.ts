/**
 * Filtering of `field.attrs` (`common.schema.json#/$defs/attrs`) before they
 * are bound to an input.
 *
 * The spec rejects event handlers (`on*`) and `style`. The renderer enforces
 * that itself, and also drops attributes that would override what it binds
 * on its own (identity, value, type, form wiring, URLs, validation limits).
 */

/** The spec attribute-name pattern, verbatim. */
export const SPEC_ATTR_NAME_PATTERN = /^(?![oO][nN])(?![sS][tT][yY][lL][eE]$)[A-Za-z][A-Za-z0-9_:-]*$/

/**
 * Names (lowercase) the renderer controls or that change where data goes:
 * identity and value bindings, form wiring, URLs, and limits that come from
 * dedicated field properties.
 */
const DENIED = new Set([
  'type',
  'name',
  'id',
  'value',
  'checked',
  'form',
  'src',
  'srcset',
  'srcdoc',
  'href',
  'action',
  'autocomplete',
  'list',
  'class',
  'is',
  'key',
  'ref',
  'slot',
  'ui',
  'modelvalue',
  'model-value',
  'readonly',
  'disabled',
  'required',
  'placeholder',
  'minlength',
  'maxlength',
  'min',
  'max',
  'step',
  'rows',
  'aria-invalid',
])

/** Prefixes (lowercase) that are denied: `form*` (formaction, formtarget, ...), `xlink:`, `xmlns`. */
const DENIED_PREFIXES = ['form', 'xlink:', 'xmlns']

export type AttrValue = string | number | boolean

function isAttrValue(value: unknown): value is AttrValue {
  return typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))
}

/** True when `name` may be bound from `field.attrs`. */
export function isAllowedAttrName(name: string): boolean {
  if (!SPEC_ATTR_NAME_PATTERN.test(name)) {
    return false
  }
  const lower = name.toLowerCase()
  return !DENIED.has(lower) && !DENIED_PREFIXES.some((prefix) => lower.startsWith(prefix))
}

/**
 * The allowed part of `field.attrs`, with lowercase names. Lowercase names
 * make Vue set them as plain attributes instead of DOM properties
 * (`innerHTML`, `textContent`, ...). Values must be strings, finite numbers
 * or booleans, as in the spec.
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
