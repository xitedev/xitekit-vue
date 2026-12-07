import type { Field, Form } from '../spec'

/**
 * Field groups (D121), repeaters (D122) and wizard steps (D123): the rules a
 * renderer checks before it shows anything (a form that breaks them fails
 * closed, D51), and the values a group or repeater holds and sends.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Field types allowed inside a group or repeater (D121 item 3). */
export const NESTED_TYPES: ReadonlySet<string> = new Set(['text', 'textarea', 'boolean', 'select', 'radio', 'checkbox', 'datetime', 'time', 'money', 'phone', 'tags', 'text_list', 'key_value', 'rich_text', 'markdown', 'group', 'repeater'])
const FORBIDDEN_KEYS = ['masked', 'mask', 'revealable', 'sensitive', 'dependsOn', 'generator'] as const
export const MAX_DEPTH = 3
export const MAX_CHILDREN = 50
export const MAX_ROWS = 100
const STEP_ID = /^[a-z0-9][a-z0-9_.-]*$/

export type NestedField = Field & { type: 'group' | 'repeater'; fields: Field[]; min?: number; max?: number; sortable?: boolean; addLabel?: string }

export function isNestedField(field: unknown): field is NestedField {
  return isRecord(field) && (field.type === 'group' || field.type === 'repeater')
}

/** Repeater bounds: `min` (default 0) and `max` (default 100). */
export function repeaterBounds(field: NestedField): { min: number; max: number } {
  return { min: field.min === undefined ? 0 : (field.min as number), max: field.max === undefined ? MAX_ROWS : (field.max as number) }
}

function forbiddenOn(field: JsonRecord): boolean {
  return FORBIDDEN_KEYS.some((key) => field[key] !== undefined && field[key] !== false)
}

/** One nested child (`inRepeater`: below a repeater; `editable`: the enclosing repeater can be edited). */
function childProblem(child: unknown, depth: number, inRepeater: boolean, editableRepeater: boolean): boolean {
  // A child name becomes an object key of the row: names on Object.prototype
  // (`constructor`, `__proto__`) would read or set inherited members.
  if (!isRecord(child) || typeof child.type !== 'string' || typeof child.name !== 'string' || child.name === '' || child.name.includes('.') || child.name in Object.prototype) {
    return true
  }
  // A translatable child would need the per-locale editor; not supported inside containers.
  if (!NESTED_TYPES.has(child.type) || forbiddenOn(child) || (child.translatable !== undefined && child.translatable !== false)) {
    return true
  }
  if (child.type === 'text' && (child.inputType === 'password' || child.inputType === 'hidden' || child.confirmation === true || child.currentPassword === true || child.autocomplete === 'one-time-code')) {
    return true
  }
  if (editableRepeater && (child.readonly === true || child.disabled === true || child.visible === false)) {
    return true
  }
  if (isNestedField(child)) {
    if (child.type === 'repeater' && inRepeater) {
      return true
    }
    return containerProblem(child, depth + 1, inRepeater, editableRepeater)
  }
  return false
}

function containerProblem(field: NestedField, depth: number, inRepeater: boolean, editableRepeater: boolean): boolean {
  if (depth > MAX_DEPTH || !Array.isArray(field.fields) || field.fields.length === 0 || field.fields.length > MAX_CHILDREN || forbiddenOn(field as unknown as JsonRecord)) {
    return true
  }
  const names = new Set<unknown>()
  for (const child of field.fields as unknown[]) {
    if (isRecord(child)) {
      if (names.has(child.name)) {
        return true
      }
      names.add(child.name)
    }
  }
  const repeater = field.type === 'repeater'
  if (repeater) {
    const { min, max } = repeaterBounds(field)
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < 1 || max > MAX_ROWS || min > max) {
      return true
    }
  }
  const editable = editableRepeater || (repeater && field.readonly !== true && field.disabled !== true)
  return (field.fields as unknown[]).some((child) => childProblem(child, depth, inRepeater || repeater, editable))
}

function valueProblem(field: NestedField, value: unknown): boolean {
  if (value === undefined || value === null) {
    return false
  }
  if (field.type === 'group') {
    if (!isRecord(value)) {
      return true
    }
    return field.fields.some((child) => isNestedField(child) && valueProblem(child, value[child.name]))
  }
  if (!Array.isArray(value) || value.length > repeaterBounds(field).max) {
    return true
  }
  return value.some((row) => !isRecord(row) || field.fields.some((child) => isNestedField(child) && valueProblem(child, row[child.name])))
}

/**
 * Why the form's groups, repeaters or steps break D121–D123, or `undefined`.
 * Expects well-formed top-level fields.
 */
export function nestedFormProblem(form: Pick<Form, 'fields' | 'values' | 'preset'> & { steps?: unknown }): string | undefined {
  const values = isRecord(form.values) ? form.values : {}
  for (const field of form.fields) {
    if (!isNestedField(field)) {
      continue
    }
    if (containerProblem(field, 1, false, false) || valueProblem(field, values[field.name])) {
      return 'nested-fields'
    }
  }
  if (form.steps !== undefined && stepsProblem(form)) {
    return 'steps'
  }
  return undefined
}

function stepsProblem(form: Pick<Form, 'fields' | 'preset'> & { steps?: unknown }): boolean {
  const steps = form.steps
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 10) {
    return true
  }
  if (typeof form.preset === 'string' && (form.preset.startsWith('auth.') || form.preset.startsWith('profile.'))) {
    return true
  }
  const top = new Set(form.fields.map((field) => field.name))
  const seen = new Set<string>()
  const ids = new Set<string>()
  for (const step of steps as unknown[]) {
    if (!isRecord(step) || typeof step.id !== 'string' || !STEP_ID.test(step.id) || step.id.length > 191 || ids.has(step.id) || typeof step.title !== 'string' || step.title === '' || !Array.isArray(step.fields) || step.fields.length === 0) {
      return true
    }
    ids.add(step.id)
    for (const name of step.fields as unknown[]) {
      if (typeof name !== 'string' || !top.has(name) || seen.has(name)) {
        return true
      }
      seen.add(name)
    }
  }
  return seen.size !== top.size
}

export interface WizardStep {
  id: string
  title: string
  description?: string
  fields: string[]
}

/** The steps of a form that passed `nestedFormProblem`, or `undefined` for a form without steps. */
export function wizardSteps(form: { steps?: unknown }): WizardStep[] | undefined {
  if (!Array.isArray(form.steps)) {
    return undefined
  }
  return (form.steps as JsonRecord[]).map((step) => ({
    id: step.id as string,
    title: step.title as string,
    ...(typeof step.description === 'string' && step.description !== '' ? { description: step.description } : {}),
    fields: [...(step.fields as string[])],
  }))
}

/** An empty row or group value: `{}` with nested groups `{}` and repeaters `[]` (repeaters filled to `min`). */
export function emptyNestedValue(field: NestedField): unknown {
  if (field.type === 'repeater') {
    return Array.from({ length: repeaterBounds(field).min }, () => emptyRow(field))
  }
  return emptyRow(field)
}

export function emptyRow(field: NestedField): JsonRecord {
  const row: JsonRecord = {}
  for (const child of field.fields) {
    if (isNestedField(child)) {
      row[child.name] = emptyNestedValue(child)
    }
  }
  return row
}

/** The value a group or repeater starts with: the server's value, or an empty one. */
export function initialNestedValue(field: NestedField, value: unknown): unknown {
  if (value === undefined || value === null) {
    return emptyNestedValue(field)
  }
  if (field.type === 'repeater' && Array.isArray(value) && value.length < repeaterBounds(field).min) {
    return [...value, ...Array.from({ length: repeaterBounds(field).min - value.length }, () => emptyRow(field))]
  }
  return value
}

/**
 * Error keys under a container that no rendered input shows (a row-level
 * `lines.0`, a row that is gone, an invisible child): the container lists
 * them under its own message. Keys below an inner container are its own.
 */
export function strayNestedErrors(field: NestedField, value: unknown, errors: Readonly<Record<string, readonly string[]>>, rendered: (child: Field) => boolean): string[] {
  const shown = new Set<string>()
  const inner: string[] = []
  const walk = (container: NestedField, current: unknown, path: string): void => {
    const rows = container.type === 'group' ? [[path, current] as const] : (Array.isArray(current) ? current : []).map((row, index) => [`${path}.${index}`, row] as const)
    for (const [prefix] of rows) {
      for (const child of container.fields) {
        if (!rendered(child)) {
          continue
        }
        const name = `${prefix}.${child.name}`
        shown.add(name)
        if (isNestedField(child)) {
          inner.push(`${name}.`)
        }
      }
    }
  }
  walk(field, value, field.name)
  const messages: string[] = []
  for (const [key, list] of Object.entries(errors)) {
    if (key.startsWith(`${field.name}.`) && !shown.has(key) && !inner.some((prefix) => key.startsWith(prefix))) {
      messages.push(...list)
    }
  }
  return messages
}
