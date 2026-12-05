// Contract types come from the vendored xitekit-spec (vendor/xitekit-spec,
// pinned by spec.lock). Do not redeclare wire shapes here; only add helpers
// that the renderer needs on top of them.
import type {
  Dashboard,
  Detail,
  ErrorBag,
  Field,
  Form,
  FormPreset,
  SharedProps,
  Table,
  ValidationError,
} from '../vendor/xitekit-spec/types/index'

export type {
  Badge,
  Breadcrumb,
  Cell,
  ClientAction,
  Column,
  Dashboard,
  DashboardGrid,
  DashboardWidget,
  Detail,
  DetailItem,
  DetailModel,
  DetailSection,
  EmbeddedTableWidget,
  ErrorBag,
  ErrorBody,
  Field,
  FieldBase,
  Form,
  FormBody,
  FormPreset,
  FormSaveResponse,
  FormSubmit,
  I18NDictionary,
  InertiaPageEnvelope,
  AuthLinks,
  LazyTableWidget,
  Layout,
  LayoutBrand,
  Menu,
  MenuDivider,
  MenuEntry,
  MenuGroup,
  MenuItem,
  ModalOptions,
  Option,
  PageChrome,
  Notification,
  Row,
  SharedProps,
  SharedUser,
  StatDelta,
  StatValue,
  StatWidget,
  Table,
  TableData,
  TableMeta,
  TableWidget,
  TableWidgetFeatures,
  TableWidgetResponse,
  Toast,
  Tone,
  TopbarItem,
  ValidationError,
  XitekitPage as XitekitPageEnvelope,
  XitekitPageErrors,
  XitekitPagePayload,
  XitekitPageProps,
} from '../vendor/xitekit-spec/types/index'

/** Spec field `type` values. */
export type FieldType = Field['type']

/**
 * A page schema the renderer can dispatch on: an object with a string `kind`.
 * The spec kinds are `form`, `table` and `dashboard`; apps may register more.
 */
export interface PageSchema {
  readonly kind: string
}

/**
 * Identity of a page schema: kind, `id` and `model.key`. Two pages with the
 * same identity show the same record of the same schema; anything else must
 * not share client state (typed values, open dialogs, revealed passwords).
 */
export function schemaIdentity(schema: PageSchema | undefined): string {
  if (!schema) {
    return ''
  }
  const id = schemaValue(schema, 'id')
  const model = schemaValue(schema, 'model') as { key?: unknown } | null | undefined
  return JSON.stringify([schema.kind, id ?? null, model?.key ?? null])
}

/** Reads one top-level key of a page schema without assuming its kind. */
export function schemaValue(schema: PageSchema | undefined, key: string): unknown {
  return schema ? (schema as unknown as Record<string, unknown>)[key] : undefined
}

/** Spec page schemas by `kind`. */
export interface SpecPageSchemas {
  form: Form
  table: Table
  dashboard: Dashboard
  detail: Detail
}

export function isPageSchema(value: unknown): value is PageSchema {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { kind?: unknown }).kind === 'string'
  )
}

export function isFormSchema(value: unknown): value is Form {
  return isPageSchema(value) && value.kind === 'form' && Array.isArray(schemaValue(value, 'fields'))
}

export function isAuthPreset(preset: FormPreset | undefined): boolean {
  return typeof preset === 'string' && preset.startsWith('auth.')
}

/** Reads `props.xk`; returns undefined when it is not an object. */
export function readSharedProps(value: unknown): SharedProps | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  return value as SharedProps
}

/** Errors normalized to the spec ErrorBag shape: dotted keys, non-empty message lists. */
export type NormalizedErrors = Record<string, string[]>

/**
 * Normalizes validation errors from either source to `{key: string[]}`:
 * - the spec 422 body (`validation-error.schema.json`: `{message?, errors: {key: [msg, ...]}}`),
 * - the Inertia `props.errors` bag (`{key: msg}` or `{key: [msg, ...]}`).
 * Empty messages and empty lists are dropped.
 */
export function normalizeErrors(input: unknown): NormalizedErrors {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {}
  }
  const bag = isValidationError(input) ? input.errors : (input as Record<string, unknown>)
  const out: NormalizedErrors = {}
  for (const [key, value] of Object.entries(bag)) {
    const list = (Array.isArray(value) ? value : [value]).filter(
      (message): message is string => typeof message === 'string' && message.length > 0,
    )
    if (list.length > 0) {
      out[key] = list
    }
  }
  return out
}

export function isValidationError(value: unknown): value is ValidationError {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const errors = (value as { errors?: unknown }).errors
  return typeof errors === 'object' && errors !== null && !Array.isArray(errors)
}

export function firstError(errors: NormalizedErrors | ErrorBag, key: string): string | undefined {
  return errors[key]?.[0]
}
