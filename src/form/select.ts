import type { Option } from '../spec'

/**
 * Value codec of the `select` field (`field.schema.json#/$defs/select`).
 *
 * Option values are strings, integers or booleans (`common.schema.json#/$defs/option`)
 * and travel back with their JSON type: `"draft"`, `3`, `true`, never their
 * string form. The menu works on string keys (one per option, by position),
 * so `1`, `"1"` and `true` stay three distinct choices.
 *
 * - single: the value is one option value, or `null` when nothing is chosen
 *   (a `nullable` field can be cleared);
 * - `multiple`: the value is a list of option values, in option order.
 */

/** One menu item: key, label, description and `disabled`, all from the option. */
export interface SelectItem {
  value: string
  label: string
  description?: string
  disabled: boolean
}

type SelectValue = string | number | boolean

function isOptionValue(value: unknown): value is SelectValue {
  return typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isSafeInteger(value))
}

/** The options the menu offers: well-formed ones only (value, plain-text label). */
export function selectOptions(options: unknown): Option[] {
  if (!Array.isArray(options)) {
    return []
  }
  return options.filter(
    (option): option is Option =>
      typeof option === 'object' &&
      option !== null &&
      isOptionValue((option as Option).value) &&
      typeof (option as Option).label === 'string',
  )
}

export function selectItems(options: readonly Option[]): SelectItem[] {
  return options.map((option, index) => ({
    value: String(index),
    label: option.label,
    description: typeof option.description === 'string' && option.description !== '' ? option.description : undefined,
    disabled: option.disabled === true,
  }))
}

/** The key of the option whose value is exactly `value` (same JSON type), if any. */
export function selectKey(options: readonly Option[], value: unknown): string | undefined {
  const index = options.findIndex((option) => option.value === value)
  return index === -1 ? undefined : String(index)
}

/** Keys of a list value, in option order; values that are not options are left out. */
export function selectKeys(options: readonly Option[], value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return options.flatMap((option, index) => (value.some((item) => item === option.value) ? [String(index)] : []))
}

/** The option value of a key, or `null` (nothing chosen, or a key the menu does not have). */
export function selectValue(options: readonly Option[], key: unknown): SelectValue | null {
  if (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key)) {
    return null
  }
  const option = options[Number(key)]
  return option === undefined ? null : option.value
}

/** Option values of a list of keys, in option order; keys the menu does not have are left out. */
export function selectValues(options: readonly Option[], keys: unknown): SelectValue[] {
  const list = Array.isArray(keys) ? keys : []
  return options.flatMap((option, index) => (list.includes(String(index)) ? [option.value] : []))
}
