import type { Component } from 'vue'
import type { FieldType, PageSchema } from './spec'

/**
 * Layouts the renderer picks from. `guest` and `app` are the spec layout kinds
 * (`shared.xk.layout.kind`); `auth` (forms with an `auth.*` preset) and
 * `error` (HTTP error pages) are renderer layouts.
 */
export type LayoutName = 'guest' | 'app' | 'auth' | 'error'

export const LAYOUT_NAMES: readonly LayoutName[] = Object.freeze(['guest', 'app', 'auth', 'error'])

/** Props every page-kind component receives. */
export interface KindComponentProps<S extends PageSchema = PageSchema> {
  schema: S
  /** Inertia `props.errors` of the page, if any (one string per key, D23). */
  errors?: Record<string, string | string[]>
  /** `props.data` of a table page (D16); only `kind: "table"` components get it. */
  data?: unknown
}

export interface RegistryInput {
  /** Page component by schema `kind` (`form`, `table`, ...). */
  kinds?: Readonly<Record<string, Component>>
  /** Form field component by field `type`. */
  fields?: Readonly<Partial<Record<FieldType, Component>> & Record<string, Component>>
  /** Layout overrides. */
  layouts?: Readonly<Partial<Record<LayoutName, Component>>>
  /**
   * Components a `type: "component"` form field names in `component`
   * (`common.schema.json#/$defs/componentName`, the spec's `registerField`).
   * Each gets `modelValue` (the field's value), `field`, `props` (the
   * field's JSON `props`), `values`, `form`, `invalid`, `readonly` and
   * `disabled`, and emits `update:modelValue`.
   */
  fieldComponents?: Readonly<Record<string, Component>>
}

export interface Registry {
  readonly kinds: Readonly<Record<string, Component>>
  readonly fields: Readonly<Record<string, Component>>
  readonly layouts: Readonly<Partial<Record<LayoutName, Component>>>
  readonly fieldComponents: Readonly<Record<string, Component>>
}

/**
 * Declares a set of components for `createXitekit({ registry })`.
 * Registration is explicit: the library never globs for components.
 *
 * ```ts
 * const registry = defineRegistry({
 *   kinds: { report: ReportPage },
 *   fields: { money: MoneyInput },
 * })
 * ```
 */
export function defineRegistry<const T extends RegistryInput>(input: T): T {
  return input
}

/** Merges registries; later entries replace earlier ones with the same key. */
export function mergeRegistries(...inputs: (RegistryInput | undefined)[]): Registry {
  const kinds: Record<string, Component> = {}
  const fields: Record<string, Component> = {}
  const layouts: Partial<Record<LayoutName, Component>> = {}
  const fieldComponents: Record<string, Component> = {}
  for (const input of inputs) {
    if (!input) {
      continue
    }
    Object.assign(kinds, input.kinds)
    Object.assign(fields, input.fields)
    Object.assign(fieldComponents, input.fieldComponents)
    for (const name of LAYOUT_NAMES) {
      const layout = input.layouts?.[name]
      if (layout) {
        layouts[name] = layout
      }
    }
  }
  return Object.freeze({
    kinds: Object.freeze(kinds),
    fields: Object.freeze(fields),
    layouts: Object.freeze(layouts),
    fieldComponents: Object.freeze(fieldComponents),
  })
}

export function resolveKind(registry: Registry, kind: string | undefined): Component | undefined {
  if (kind === undefined || !Object.prototype.hasOwnProperty.call(registry.kinds, kind)) {
    return undefined
  }
  return registry.kinds[kind]
}

export function resolveField(registry: Registry, type: string | undefined): Component | undefined {
  if (type === undefined || !Object.prototype.hasOwnProperty.call(registry.fields, type)) {
    return undefined
  }
  return registry.fields[type]
}

/** The component a `type: "component"` field names, if the host registered it. */
export function resolveFieldComponent(registry: Registry, name: unknown): Component | undefined {
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(registry.fieldComponents, name)) {
    return undefined
  }
  return registry.fieldComponents[name]
}
