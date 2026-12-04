/* Generated from schema/*.schema.json by scripts/gen-types.mjs for spec 0.2.0-alpha.0. Do not edit. */

/**
 * Auth and profile pages (§8.6): an ordinary `kind: "form"` page form with a `preset` (`auth.*` or `profile.*`). This schema is the form schema plus a required `preset`; the preset rules (page mode, no model, `/_xk/auth|profile/*` endpoint, `autocomplete` on password and email inputs) live in form.schema.json and apply to every form that carries a preset.
 */
export type AuthForm = Form;
/**
 * Form schema (§4, §8.6, §8.15). `model` is optional: without it the form creates or submits a standalone payload (auth, profile, filters). Auth and profile pages are ordinary `kind: "form"` forms with an optional `preset` (`auth.*`, `profile.*`); there is no separate auth kind. Values for fields the schema does not contain are ignored on fill and save (allowlist, §6a.6).
 */
export type Form = FormBody & {
  kind?: "form";
  preset?: FormPreset;
};
/**
 * Contract generation marker `$v`. Breaking wire changes move to `$v: 2` with a new fixture branch.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "schemaVersion".
 */
export type SchemaVersion = 1;
/**
 * Stable id of a table, form, menu entry or command, e.g. `admin.items.edit-form`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "identifier".
 */
export type Identifier = string;
/**
 * Text rendered escaped by the client. Never interpreted as HTML.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "plainText".
 */
export type PlainText = string;
/**
 * Help or description text: plain text or the restricted, server-sanitized inline set `<b>`, `<i>`, `<a href>` (§8.2). No other markup.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "inlineText".
 */
export type InlineText = string;
/**
 * App-relative endpoint path for protocol calls, e.g. `/_xk/table/admin.items`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "endpoint".
 */
export type Endpoint = string;
/**
 * Primary key of a row or model as the server exposes it.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "key".
 */
export type Key = number | string;
/**
 * Optimistic-lock token returned on save; a mismatch is 409.
 */
export type Instant = string;
/**
 * Server-resolved link. Only app-relative paths, query or fragment references, http(s), mailto: and tel: are allowed; script-capable schemes and protocol-relative `//host` (or `/\host`) are rejected.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "href".
 */
export type Href = string;
/**
 * Field primitive (FieldSpec, §4.1, §8.12, §8.15). `type` selects the registered client component. A field the actor may not see is absent from the form; a view-only field is `readonly: true`; a masked field carries the mask string in `values` and any value sent for it is ignored on save (§6a.6). `visible: false` (the result of displayIf) means the field is neither validated nor saved.
 */
export type Field =
  | TextField
  | TextareaField
  | BooleanField
  | SelectField
  | AsyncSelectField
  | DateTimeField
  | TimeField
  | MoneyField
  | PhoneField
  | CheckboxField
  | RadioField
  | RichTextField
  | MarkdownField
  | KeyValueField
  | FileField
  | MediaGalleryField
  | TagsField
  | TextListField
  | ComponentField;
/**
 * Text input. `inputType: password` is never trimmed; `confirmation` expects `<name>_confirmation`; `currentPassword` marks a current-password check (§8.6).
 */
export type TextField = FieldBase & {
  type?: "text";
  inputType?: "text" | "email" | "url" | "tel" | "number" | "password" | "hidden" | "search";
  min?: number;
  max?: number;
  step?: number;
  minLength?: number;
  maxLength?: number;
  /**
   * Name of a server-side value generator (e.g. slug, random password).
   */
  generator?: string;
  trim?: boolean;
  confirmation?: boolean;
  currentPassword?: boolean;
};
export type FieldBase = {
  type:
    | "text"
    | "textarea"
    | "boolean"
    | "select"
    | "async_select"
    | "datetime"
    | "time"
    | "money"
    | "phone"
    | "checkbox"
    | "radio"
    | "rich_text"
    | "markdown"
    | "key_value"
    | "file"
    | "media_gallery"
    | "tags"
    | "text_list"
    | "component";
  name: Name;
  label?: PlainText;
  help?: InlineText;
  placeholder?: PlainText | null;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /**
   * Result of displayIf. False: the field is not rendered, not validated and not saved.
   */
  visible?: boolean;
  size?: GridSize;
  class?: CssClass;
  attrs?: Attrs;
  /**
   * Client-side validation hints only; the server is the source of truth.
   */
  rules?: string[];
  /**
   * Fields whose change triggers `POST {endpoint}/resolve`.
   */
  dependsOn?: Name[];
  /**
   * Disable the field until every `dependsOn` field has a value. Without this flag a dependent field is never disabled implicitly.
   */
  disableUntilDependenciesSet?: boolean;
  can?: Can;
  /**
   * The underlying value is sensitive. Combined with `masked` for actors without access to the raw value.
   */
  sensitive?: boolean;
  /**
   * The value in `values` is already masked for this actor. The field is readonly and any submitted value is ignored.
   */
  masked?: boolean;
  mask?: Mask;
  /**
   * The actor may call `POST {endpoint}/reveal`; every call is audited.
   */
  revealable?: boolean;
  /**
   * Locales of a translatable value. The value becomes `{locale: text}`; errors use `name.locale`.
   */
  translatable?: [Locale, ...Locale[]] | null;
  prepend?: PlainText | null;
  append?: PlainText | null;
  /**
   * Explicit HTML autocomplete token (§8.6), e.g. `username`, `current-password`, `new-password`, `one-time-code`, `off`.
   */
  autocomplete?: string;
};
/**
 * Column, field, filter or attribute name.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "name".
 */
export type Name = string;
/**
 * Width on a 12-column grid.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "size".
 */
export type GridSize = number;
/**
 * Utility class list. Markup and quote characters are rejected.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "cssClass".
 */
export type CssClass = string;
/**
 * BCP 47 language tag limited to language or language-REGION.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "locale".
 */
export type Locale = string;
export type TextareaField = FieldBase & {
  type?: "textarea";
  rows?: number;
  maxLength?: number;
  trim?: boolean;
};
/**
 * Single on/off value. A single checkbox is `variant: checkbox` (§8.12).
 */
export type BooleanField = FieldBase & {
  type?: "boolean";
  variant?: "switch" | "checkbox";
};
export type SelectField = FieldBase & {
  type?: "select";
  options: Option[];
  multiple?: boolean;
  searchable?: boolean;
  nullable?: boolean;
};
/**
 * Icon token resolved by the renderer, e.g. `heroicon-o-pencil` or `i-heroicons-tag`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "icon".
 */
export type Icon = string;
/**
 * Semantic color token (`primary`, `success`, `gray`, ...). Raw CSS colors are not allowed.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "color".
 */
export type Color = string;
/**
 * Options loaded from `GET {endpoint}/options/{source.options}`. `selected` carries labels for the current value.
 */
export type AsyncSelectField = FieldBase & {
  type?: "async_select";
  source: OptionsSource;
  multiple?: boolean;
  tree?: boolean;
  searchable?: boolean;
  nullable?: boolean;
  minInputLength?: number;
  limit?: number;
  selected?: Option[];
  search?: SearchSpec;
  create?: FormRef | null;
  edit?: FormRef | null;
};
/**
 * Dotted attribute path: a name, or a relation path such as `brand.name`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "path".
 */
export type Path = string;
/**
 * Date or date-time picker. Values are `date` strings, or canonical UTC instants when `time` is true; `mode: range` values are `{from, to}`.
 */
export type DateTimeField = FieldBase & {
  type?: "datetime";
  time?: boolean;
  /**
   * Display pattern (Unicode CLDR date pattern).
   */
  format?: string;
  timeFormat?: string;
  mode?: "single" | "range";
  allowClear?: boolean;
  min?: string;
  max?: string;
};
export type TimeField = FieldBase & {
  type?: "time";
  allowClear?: boolean;
  seconds?: boolean;
};
/**
 * Value is `{amount, currency}` (money.schema.json). `precision` allows a scale above the currency exponent.
 */
export type MoneyField = FieldBase & {
  type?: "money";
  currency?: CurrencyCode;
  /**
   * Currencies the user may pick; absent means `currency` is fixed.
   *
   * @minItems 1
   */
  currencies?: [CurrencyCode, ...CurrencyCode[]];
  precision?: number;
  min?: DecimalAmount;
  max?: DecimalAmount;
  step?: DecimalAmount;
  lazy?: boolean;
};
/**
 * ISO 4217 alphabetic code, three uppercase letters. Always present, even when the UI hides the symbol.
 *
 * This interface was referenced by `Money`'s JSON-Schema
 * via the `definition` "currency".
 */
export type CurrencyCode = string;
/**
 * Plain decimal string: optional minus, no plus, no exponent, no grouping, `.` as separator, no leading zeros, no negative zero.
 *
 * This interface was referenced by `Money`'s JSON-Schema
 * via the `definition` "amount".
 */
export type DecimalAmount = string;
/**
 * Value is `{number, country}` (phone.schema.json), where `country` is the region of the number itself. The field option `country` is only the default region for national input (`050 123 4567` with `UA`); it is not copied into the value.
 */
export type PhoneField = FieldBase & {
  type?: "phone";
  /**
   * Default region for input without a `+` prefix, ISO 3166-1 alpha-2.
   */
  country?: string;
  /**
   * Regions offered in the country picker.
   *
   * @minItems 1
   */
  countries?: [string, ...string[]];
};
/**
 * Checkbox group (§8.12). A single checkbox is `boolean` with `variant: checkbox`.
 */
export type CheckboxField = FieldBase & {
  type?: "checkbox";
  options?: Option[];
  multiple?: boolean;
};
export type RadioField = FieldBase & {
  type?: "radio";
  /**
   * @minItems 1
   */
  options: [Option, ...Option[]];
  inline?: boolean;
};
/**
 * Rich text. The stored value is sanitized by the server.
 */
export type RichTextField = FieldBase & {
  type?: "rich_text";
  toolbar?: string[];
  minHeight?: number;
};
export type MarkdownField = FieldBase & {
  type?: "markdown";
  initialEditType?: "markdown" | "wysiwyg";
  previewStyle?: "tab" | "vertical";
  height?: number;
  toolbarItems?: string[][];
};
/**
 * Value is an object of string keys to string values.
 */
export type KeyValueField = FieldBase & {
  type?: "key_value";
  keyLabel?: PlainText;
  valueLabel?: PlainText;
  keyPlaceholder?: PlainText;
  valuePlaceholder?: PlainText;
  addLabel?: PlainText;
};
/**
 * Upload via `POST {endpoint}/upload/{name}` returns a temporary token; the value holds tokens and kept media ids.
 */
export type FileField = FieldBase & {
  type?: "file";
  multiple?: boolean;
  accept?: string[];
  /**
   * Bytes.
   */
  maxSize?: number;
  existing?: Media[];
};
export type MediaGalleryField = FieldBase & {
  type?: "media_gallery";
  collection?: Name;
  sortable?: boolean;
  maxFiles?: number;
  existing?: Media[];
};
/**
 * Provisional (marked ⚠ in §4.1). Value is an array of strings.
 */
export type TagsField = FieldBase & {
  type?: "tags";
  suggestions?: string[];
  allowCreate?: boolean;
  maxItems?: number;
};
/**
 * Provisional (marked ⚠ in §4.1). Value is an ordered array of strings.
 */
export type TextListField = FieldBase & {
  type?: "text_list";
  addLabel?: PlainText;
  maxItems?: number;
};
/**
 * Custom client component registered by name; props are JSON only.
 */
export type ComponentField = FieldBase & {
  type?: "component";
  component: ComponentName;
  props?: {};
};
/**
 * Name of a client component registered in the renderer (`registerColumn`, `registerField`). Never markup.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "componentName".
 */
export type ComponentName = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "instant".
 */
export type Instant1 = string;
/**
 * Server-side preset for auth and profile pages (§8.6). It only names the default fields, titles and buttons the server started from; the server may add or replace fields. The wire stays `kind: "form"`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "preset".
 */
export type FormPreset =
  | "auth.login"
  | "auth.register"
  | "auth.forgot"
  | "auth.reset"
  | "auth.verify"
  | "auth.twofactor"
  | "profile.edit"
  | "profile.password";
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "ability".
 */
export type Ability = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name1 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name2 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name3 = string;
/**
 * App-relative endpoint path for protocol calls, e.g. `/_xk/table/admin.items`.
 */
export type Endpoint1 = string;
/**
 * Dotted attribute path: a name, or a relation path such as `brand.name`.
 */
export type Path1 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name4 = string;
/**
 * Registry of `text` formats. Server-formatted values arrive in `cell.text`/`cell.formatted`; client-side formats (`date`, `datetime`, `time`, `number`, `money`, `phone`) may be re-rendered with Intl or libphonenumber from `cell.v`. `money` cells always carry `formatted`.
 */
export type TextFormat =
  | "plain"
  | "id"
  | "number"
  | "percent"
  | "money"
  | "phone"
  | "email"
  | "uuid"
  | "date"
  | "datetime"
  | "time"
  | "boolean"
  | "enum";
/**
 * Ability required to see the column; without it the column is absent everywhere.
 */
export type Ability1 = string;
/**
 * Comma-separated `sort=` keys, e.g. `-createdAt,name`.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "sortExpression".
 */
export type SortExpression = string;
/**
 * Ability required to save.
 */
export type Ability2 = string;
/**
 * Ability required to see the field; without it the field is absent.
 */
export type Ability3 = string;
/**
 * Ability required to edit; without it the field is `readonly: true`.
 */
export type Ability4 = string;
/**
 * Manifest `case.json` of a conformance case (§7, docs/fixtures.md). `scenario` cases run requests per actor against `seed.sql` and `input.json`; `search` cases assert the set of matching ids; `money` and `phone` cases are codec vectors.
 */
export type ConformanceCase = ScenarioCase | SearchCase | MoneyCase | PhoneCase;
/**
 * Files next to the manifest: `input.json`, `seed.sql`, `actor.json`, `request.json`, and per actor `expected.<actor>.protocol.json` plus optional `expected.<actor>.schema.json` and `expected.<actor>.rows.json`.
 */
export type ScenarioCase = CaseHead & {
  kind?: "scenario";
  subject: "table" | "form";
  /**
   * @minItems 1
   */
  actors: [Name, ...Name[]];
  clock: Instant2;
  /**
   * Values that must not occur anywhere the listed actors can read: expected schema, rows and step bodies here, and the actual response bodies (error bodies included) when a runner executes the case. A value is matched as a substring; a value with at least 7 digits (more than any mask `keep`) is also matched on digits only, so formatted forms such as `+380 50 123 4567` or `050 123 4567` count as leaks.
   */
  leaks?: {
    /**
     * @minItems 1
     */
    actors: [Name, ...Name[]];
    /**
     * @minItems 1
     */
    values: [string, ...string[]];
    reason: string;
  }[];
};
/**
 * Publication date of the ISO 4217 List One the minor units come from.
 */
export type Date = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant2 = string;
/**
 * Builds the table from `input`, loads `seed`, applies the actor scope, filters and search from `url` in one SELECT, and compares the matching primary keys with `expected_ids` as a set.
 */
export type SearchCase = CaseHead & {
  kind?: "search";
  seed: RelativeFile;
  input: RelativeFile;
  actors?: RelativeFile;
  actor?: Name5;
  spec: SearchSpec;
  url: string;
  /**
   * Matching primary keys as a set, written in ascending order.
   */
  expected_ids: Key[];
  expected_ignored?: IgnoredParam[];
};
/**
 * Path relative to the case directory.
 */
export type RelativeFile = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name5 = string;
export type MoneyCase = CaseHead & {
  kind?: "money";
  /**
   * @minItems 1
   */
  vectors: [MoneyVector, ...MoneyVector[]];
};
/**
 * `canonicalize`: rewrite an amount to the canonical scale (ISO 4217 minor unit of the currency, or `precision` when given) without rounding; trailing zeros beyond the scale are dropped, digits beyond it are an error. Codes without a numeric ISO minor unit (XAU, XDR, XTS, XXX, ...) are `invalid_currency`. `divide` and `convert`: HALF_EVEN to the ISO scale of the target. `format`: display string, HALF_UP (away from zero) to the display scale, which defaults to the CLDR currency digits (not the ISO minor unit: HUF and IQD display 0 digits).
 */
export type MoneyVector =
  | ((
      | {
          [k: string]: unknown | undefined;
        }
      | {
          [k: string]: unknown | undefined;
        }
    ) & {
      op: "canonicalize";
      note?: string;
      input: {
        amount: string;
        currency: string;
        precision?: number;
      };
      expected?: Money;
      error?: MoneyError;
    })
  | {
      op: "divide";
      note?: string;
      input: {
        money: Money;
        by: number;
      };
      expected: Money;
    }
  | {
      op: "convert";
      note?: string;
      input: {
        money: Money;
        rate: DecimalAmount;
        to: CurrencyCode;
      };
      expected: Money;
    }
  | {
      op: "format";
      note?: string;
      input: {
        money: Money;
        locale: Locale;
        /**
         * Display scale; defaults to the currency exponent.
         */
        scale?: number;
      };
      expected: {
        formatted: string;
      };
    };
export type MoneyError = "invalid_amount" | "invalid_currency" | "scale_exceeds_precision";
export type PhoneCase = CaseHead & {
  kind?: "phone";
  /**
   * @minItems 1
   */
  vectors: [PhoneVector, ...PhoneVector[]];
};
/**
 * `parse`: user input plus the field's default region (`input.country`) → wire value and display strings (libphonenumber metadata), or an error. `value.country` is the region of the parsed number, not `input.country`. Errors, checked in this order: `not_a_number` (nothing parseable), `non_geographic` (calling code +800, +808, +870, +878, +881, +882, +883, +888 or +979: no region, rejected), `invalid_number` (possible but not valid for its region).
 */
export type PhoneVector = (
  | {
      [k: string]: unknown | undefined;
    }
  | {
      [k: string]: unknown | undefined;
    }
) & {
  op: "parse";
  note?: string;
  input: {
    text: string;
    /**
     * Default region for input without a `+` prefix (the field option).
     */
    country?: string;
  };
  expected?: {
    value: Phone;
    international: string;
    national: string;
    uri: string;
  };
  error?: "not_a_number" | "non_geographic" | "invalid_number";
} & (
    | {
        [k: string]: unknown | undefined;
      }
    | {
        [k: string]: unknown | undefined;
      }
  ) & {
    op: "parse";
    note?: string;
    input: {
      text: string;
      /**
       * Default region for input without a `+` prefix (the field option).
       */
      country?: string;
    };
    expected?: {
      value: Phone;
      international: string;
      national: string;
      uri: string;
    };
    error?: "not_a_number" | "non_geographic" | "invalid_number";
  };
/**
 * E.164: `+`, country calling code, national number, 8 to 15 digits in total. Non-geographic calling codes are rejected.
 */
export type E164 = string;
/**
 * Region of the number, derived from `number`.
 */
export type CountryCode = string;
/**
 * Table column (§2.2 v1.1). Ten primitives: `text`, `badge`, `relation`, `media`, `link`, `stack`, `actions`, `checkbox`, `drag_handle`, `component`. `text` takes a `format` from the registry; any column takes composable `decorations`. Legacy class names (IdColumn, MoneyColumn, ...) are server-side presets that expand to these primitives (docs/columns.md). There is no `html` type. A column the actor may not see is absent; a masked column stays with `masked: true` and is never sortable, filterable or searchable (§6a.2-3).
 */
export type Column =
  | TextColumn
  | BadgeColumn
  | RelationColumn
  | MediaColumn
  | LinkColumn
  | StackColumn
  | ActionsColumn
  | CheckboxColumn
  | DragHandleColumn
  | ComponentColumn;
export type TextColumn = ColumnBase & {
  type?: "text";
  format?: TextFormat;
  formatOptions?: TextFormatOptions;
};
export type ColumnBase = {
  type:
    | "text"
    | "badge"
    | "relation"
    | "media"
    | "link"
    | "stack"
    | "actions"
    | "checkbox"
    | "drag_handle"
    | "component";
  name: Name;
  title?: PlainText;
  titleIcon?: Icon;
  /**
   * `true` sorts by `name`; a string names the sort key used in `sort=`.
   */
  sortable?: boolean | Path;
  /**
   * `true` or the filter name used by quick filters from cells.
   */
  filterable?: boolean | Name;
  searchable?: boolean;
  /**
   * Relative width on a 12-column grid.
   */
  width?: number;
  class?: CssClass;
  center?: boolean;
  noWrap?: boolean;
  bold?: boolean;
  small?: boolean;
  decorations?: ColumnDecoration[];
  /**
   * Cells arrive already masked; the raw value is never in the JSON. A masked column is not sortable, filterable or searchable and takes no `copy`, `link` or `quick_filter` decoration.
   */
  masked?: boolean;
  mask?: Mask;
  /**
   * The actor may call `POST {endpoint}/reveal {key, column}`; every call is audited.
   */
  revealable?: boolean;
  /**
   * Sensitive columns this computed column derives from; it inherits their mask (§6a.4).
   */
  dependsOnSensitive?: Name[];
};
/**
 * Composable presentation added to any column. Per-row values (href, tooltip text, popover) come in the cell.
 */
export type ColumnDecoration =
  | {
      kind: "copy" | "tooltip" | "popover" | "link";
    }
  | {
      kind: "icon";
      icon: Icon;
      position?: "start" | "end";
    }
  | {
      kind: "quick_filter";
      filter: Name;
    }
  | {
      kind: "prefix" | "suffix";
      text: PlainText;
    };
/**
 * Colored label. Covers enum and state presets; per-row color comes in `cell.color`.
 */
export type BadgeColumn = ColumnBase & {
  type?: "badge";
  paintOverText?: boolean;
  hideText?: boolean;
};
/**
 * Related record(s). Single: `cell.v` + `cell.href`. Many: `cell.items` + `cell.more`. `count: true` shows only the number.
 */
export type RelationColumn = ColumnBase & {
  type?: "relation";
  many?: boolean;
  limit?: number;
  count?: boolean;
  icon?: Icon;
  modal?: FormRef;
};
/**
 * Image, gallery or downloadable file; `cell.media` holds the items.
 */
export type MediaColumn = ColumnBase & {
  type?: "media";
  display?: "image" | "gallery" | "file";
  collection?: Name;
  thumbnail?: Name;
  count?: number;
  innerClass?: CssClass;
};
/**
 * Link or button-styled link; `cell.href` is computed per row.
 */
export type LinkColumn = ColumnBase & {
  type?: "link";
  target?: "_self" | "_blank";
  appearance?: "link" | "button";
  color?: Color;
  outline?: boolean;
  modal?: FormRef;
};
/**
 * Several columns rendered in one cell. Child cells are keyed by child name in `rows[].cells`.
 */
export type StackColumn = ColumnBase & {
  type?: "stack";
  /**
   * @minItems 1
   */
  columns: [Column, ...Column[]];
  asRow?: boolean;
};
/**
 * Row commands from `buttons.row`, filtered per row by `rows[].buttons`.
 */
export type ActionsColumn = ColumnBase & {
  type?: "actions";
};
/**
 * Row selection; disabled where `rows[].selectable` is false.
 */
export type CheckboxColumn = ColumnBase & {
  type?: "checkbox";
};
/**
 * Drag-sort handle; reorder calls are authorized per model and scope (§8.3.2).
 */
export type DragHandleColumn = ColumnBase & {
  type?: "drag_handle";
};
/**
 * The only way to custom markup (§8.2): a registered client component with JSON props. Per-row props come in `cell.props`.
 */
export type ComponentColumn = ColumnBase & {
  type?: "component";
  component: ComponentName;
  props?: {};
};
/**
 * Single model for buttons and actions (§2.3). `scope` says where it appears: `global` (toolbar), `row` (per row, visibility in `rows[].buttons`), `bulk` (runs on the server-side selection). `kind` says what it does: `link` navigates, `modal` opens a form, `action` posts to the server. `can.*` and visibility are UI hints; the server re-checks policy and scope for every row on every call (§6a.7, §8.3.2).
 */
export type Command = {
  key: string;
  scope: "global" | "row" | "bulk";
  kind: "link" | "modal" | "action";
  title: PlainText;
  icon?: Icon;
  description?: InlineText;
  color?: Color;
  class?: CssClass;
  href?: Href1;
  target?: "_self" | "_blank";
  modal?: FormRef;
  confirm?: Confirm;
  /**
   * Parameters asked before a bulk action runs.
   */
  fields?: Field[];
  size?: GridSize;
  backgroundOnly?: boolean;
  /**
   * Progress is pushed on `private-xk.run.{runId}` in addition to polling.
   */
  realtime?: boolean;
};
/**
 * Server-resolved link. Only app-relative paths, query or fragment references, http(s), mailto: and tel: are allowed; script-capable schemes and protocol-relative `//host` (or `/\host`) are rejected.
 */
export type Href1 = string;
/**
 * Confirmation shown before a command runs. A string is the message.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "confirm".
 */
export type Confirm =
  | PlainText
  | {
      title?: PlainText;
      message: PlainText;
      confirmLabel?: PlainText;
      cancelLabel?: PlainText;
      danger?: boolean;
    };
/**
 * Calendar date without time.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "date".
 */
export type Date1 = string;
/**
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "scalar".
 */
export type Scalar = string | number | boolean;
/**
 * Navigate to a URL or emit a named client event. Exactly one of the two.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "clientAction".
 */
export type ClientAction =
  | {
      url: Href;
    }
  | {
      event: string;
    };
/**
 * Table filter (§2, §8.1). URL form is Spatie style: `filter[name]=v`, `filter[name][]=a&filter[name][]=b`, `filter[name][from]=…&filter[name][to]=…`. Values are validated by filter type; an invalid value is `422` with `errors["filter.<name>"]`, never 500. Masked or hidden columns have no filter.
 */
export type Filter = {
  type:
    | "text"
    | "number"
    | "boolean"
    | "select"
    | "async_select"
    | "date"
    | "date_range"
    | "number_range";
  name: Name;
  title?: PlainText;
  placeholder?: PlainText;
  /**
   * Shape of the value: `scalar`, `list` (multiple) or `range` (`from`/`to`).
   */
  state?: "scalar" | "list" | "range";
  /**
   * Server comparison. `exact` is `=`, `prefix` is `v%`, `in` is `IN (...)`, `range` is `>= from AND <= to`, `custom` is a named server scope.
   */
  strategy?: "exact" | "prefix" | "in" | "range" | "custom";
  size?: GridSize;
  multiple?: boolean;
  searchable?: boolean;
  nullable?: boolean;
  /**
   * Prefill the create form with this filter value.
   */
  fillOnCreate?: boolean;
  options?: Option[];
  source?: OptionsSource;
  /**
   * Filters cleared when this one changes.
   */
  resetOnChange?: Name[];
  default?: FilterValue;
};
/**
 * Typed filter state: scalar, list of scalars, or a range with at least one bound.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "value".
 */
export type FilterValue =
  | (string | number | boolean)
  | [string | number | number | boolean, ...(string | number | number | boolean)[]]
  | FilterRange;
/**
 * This interface was referenced by `Layout`'s JSON-Schema
 * via the `definition` "slot".
 */
export type LayoutSlot =
  "brand" | "sidebar" | "headerLeft" | "topbar" | "breadcrumbs" | "actions" | "footer";
export type MenuEntry = MenuItem | MenuGroup | MenuDivider;
/**
 * Server-resolved link. Only app-relative paths, query or fragment references, http(s), mailto: and tel: are allowed; script-capable schemes and protocol-relative `//host` (or `/\host`) are rejected.
 */
export type Href2 = string;
/**
 * `shared.xk.menu` (§8.4): the menu tree after the server ran canSee, canSeeWhen and badge callbacks. An entry the actor may not see is absent.
 */
export type Menu = MenuEntry[];
/**
 * One cell. `v` is the raw value (scalar, money, phone, or null), already masked when the column is masked. `text` is server-formatted display text; `formatted` is the server display string for client formats (always present for money). A masked cell (`masked: true`) is `{v: mask}` plus at most `class`, `color` and `icon`; every key that could carry or rebuild the raw value (`formatted`, `text`, `href`, `tooltip`, `popover`, `copy`, `filter`, `highlight`, `items`, `media`, `props`, `id`, ...) is rejected (§6a.3).
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "cell".
 */
export type Cell = {
  v?: (string | number | boolean | null) | Money | Phone | (string | number | boolean)[];
  text?: PlainText;
  format?: TextFormat;
  formatted?: PlainText;
  /**
   * `v` is a mask string; the raw value is not in the payload.
   */
  masked?: boolean;
  id?: Key1;
  href?: Href | null;
  class?: CssClass;
  color?: Color;
  icon?: Icon;
  tooltip?: PlainText;
  popover?:
    | PlainText
    | {
        title?: PlainText;
        text: PlainText;
      };
  /**
   * Text placed on the clipboard by the copy decoration.
   */
  copy?: string;
  /**
   * Quick filter applied from this cell: `filter[name]=value`.
   */
  filter?: {
    name: Name;
    value: string | number;
  };
  /**
   * Substrings of `text` (or `v`) that matched the search.
   */
  highlight?: string[];
  /**
   * Many-relation items.
   */
  items?: {
    label: PlainText;
    id?: Key;
    href?: Href;
    color?: Color;
  }[];
  /**
   * Number of many-relation items not listed.
   */
  more?: number;
  media?: Media[];
  /**
   * Per-row JSON props for a `component` column.
   */
  props?: {};
};
/**
 * Primary key of a row or model as the server exposes it.
 */
export type Key1 = number | string;
/**
 * Stable id of a table, form, menu entry or command, e.g. `admin.items.edit-form`.
 */
export type Identifier1 = string;
/**
 * One `sort=` key: a column sort key, `-` prefix for descending.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "sortKey".
 */
export type SortKey = string;
/**
 * `POST {endpoint}/reorder` for `sortableRows` tables (§8.3.2). `up` and `down` (moveUp, moveDown) swap the order value of `key` with its neighbour among the rows the actor can see (actor scope, ordered by the order column, then key); at the edge nothing changes. `order` (drag and drop) gives the new order of `keys`: the server takes the order values those rows already hold, sorts them ascending and assigns them to `keys` in the given order. Every key is loaded through the actor scope first: any key outside it is 404 and nothing changes; then the reorder ability is checked (403). Success is 204 without a body.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "reorderRequest".
 */
export type ReorderRequest =
  | {
      op: "up" | "down";
      key: Key;
    }
  | {
      op: "order";
      /**
       * @minItems 2
       */
      keys: [Key, Key, ...Key[]];
    };

/**
 * Index of every root schema; not a wire type.
 */
export interface XitekitSpec {
  auth?: AuthForm;
  "case-actors"?: CaseActors;
  "case-input"?: CaseInput;
  "case-protocol"?: CaseProtocol;
  "case-request"?: CaseRequest;
  case?: ConformanceCase;
  column?: Column;
  command?: Command;
  common?: Common;
  diff?: Diff;
  envelope?: InertiaPageEnvelope;
  field?: Field;
  filter?: Filter;
  form?: Form;
  i18n?: I18NDictionary;
  layout?: Layout;
  menu?: Menu;
  money?: Money;
  notifications?: NotificationsPage;
  options?: OptionsResponse;
  phone?: Phone;
  reveal?: RevealResponse;
  search?: SearchSpec;
  selection?: Selection;
  "shared-props"?: SharedProps;
  "table-data"?: TableData;
  table?: Table;
  "validation-error"?: ValidationError;
}
/**
 * Keys shared by every form, with or without a preset.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "body".
 */
export interface FormBody {
  $v: SchemaVersion;
  kind: string;
  id: Identifier;
  mode: "modal" | "page";
  title?: PlainText;
  description?: InlineText;
  endpoint: Endpoint;
  model?: FormModel;
  modal?: ModalOptions;
  page?: FormPage;
  /**
   * Initial values keyed by field name. Masked fields carry the mask string. Complex types are structured JSON (money, phone, translatable).
   */
  values: {};
  fields: Field[];
  /**
   * UX hints per field; the server is the source of truth.
   */
  rulesClient?: {
    [k: string]: string[] | undefined;
  };
  submit?: FormSubmit;
  can?: Can;
  locked?: LockedState;
  i18n?: string;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "model".
 */
export interface FormModel {
  key: Key;
  label?: PlainText;
  updatedAt?: Instant;
}
/**
 * Modal and drawer presentation (§8.7). A drawer is `mode: slideover`; there is no separate drawer kind.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "modalOptions".
 */
export interface ModalOptions {
  mode?: "modal" | "slideover";
  side?: "right" | "left";
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl" | "7xl" | "full";
  closeOnEscape?: boolean;
  closeOnClickAway?: boolean;
  destroyOnClose?: boolean;
  skipPrevious?: boolean;
  confirmDirtyClose?: boolean;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "page".
 */
export interface FormPage {
  redirectAfterSave?: Href;
  breadcrumbs?: Breadcrumb[];
  back?: {
    href: Href;
  } | null;
}
/**
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "breadcrumb".
 */
export interface Breadcrumb {
  title: PlainText;
  href?: Href;
}
/**
 * Extra input attributes. Event-handler names (`on*`) and `style` are rejected.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "attrs".
 */
export interface Attrs {
  [k: string]: string | number | boolean | undefined;
}
/**
 * UI hints computed by server policies. Only booleans; the server re-checks every call (§6a.7).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "can".
 */
export interface Can {
  [k: string]: boolean | undefined;
}
/**
 * How a sensitive value is masked before it leaves the server. v1 defines only `phone`: `•••• •• ` followed by the last `keep` digits (constant prefix, so the length does not leak). Other kinds (email, partial, full) are not defined yet and are rejected until they come with vectors.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "mask".
 */
export interface Mask {
  kind: "phone";
  keep?: number;
}
/**
 * Choice for select, checkbox, radio and async options.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "option".
 */
export interface Option {
  value: string | number | boolean;
  label: PlainText;
  description?: PlainText;
  disabled?: boolean;
  /**
   * Nesting level for tree options; 0 is a root.
   */
  depth?: number;
  icon?: Icon;
  color?: Color;
}
/**
 * Where async options come from: `GET {endpoint}/options/{options}`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "source".
 */
export interface OptionsSource {
  options: Name;
}
/**
 * Search declaration of a table or async select (§8.14). The built-in v1 driver is plain SQL in the same SELECT as scope and filters; the driver never bypasses scope or masks. Masked columns must not appear in any list here; hidden columns drop out of every list for the actor that cannot see them. There is no `contains` mode. Matching is case-insensitive for every letter: Unicode default case mapping, locale-independent (LOWER on both sides, not ASCII-only; see docs/decisions.md for the SQLite, PostgreSQL and MySQL requirements). Terms are trimmed of Unicode White_Space, split into tokens on runs of White_Space (U+0009–U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000; not U+FEFF), and measured in Unicode code points. `search=` uses `fields`, `exact` and `relations`; each `search[key]=` runs the same pipeline on that one key (LIKE for a field or relation field, `=` for an `exact` key) and is joined with AND. Every LIKE, in every mode, is `LIKE ? ESCAPE '\'`. Outside strict mode `%`, `_` and `\` in a term are escaped and literal. With `enabled: false` every `search=`, `search[key]=` and `strict=` is ignored with reason `disabled`.
 */
export interface SearchSpec {
  /**
   * `false` switches search off: `search=`, `search[key]=` and `strict=` are ignored and reported with reason `disabled`.
   */
  enabled: boolean;
  /**
   * SearchDriver implementation. Only the built-in SQL driver exists in v1; the key is reserved for external engines.
   */
  driver?: "sql";
  /**
   * Default mode. `hybrid`: the term is split into tokens and every token must match somewhere (AND between tokens, OR between fields and relations); `fields` and relations use the per-field `strategy`, `exact[]` fields are compared with `=`. `exact`: the whole term is compared with `=` on every field and relation field, no tokens, no partial match. `strict` (or `strict=1` when `strictToggle` is true): the whole term is a LIKE pattern (with `ESCAPE '\'`) on root `fields` only; the caller supplies wildcards; no relations, no `keyExact`, no normalizers. In strict mode `search[key]=` on a root key is a LIKE pattern on that key, and a relation key (`brand.name`) is ignored with reason `disabled`.
   */
  mode?: "hybrid" | "exact" | "strict";
  /**
   * Allows `strict=1` in the URL. When false the parameter is ignored and reported in `meta.ignored` as `{"param": "strict", "value": "1", "reason": "disabled"}`.
   */
  strictToggle?: boolean;
  placeholder?: PlainText;
  /**
   * Root columns searched with LIKE (or the per-field `strategy`).
   */
  fields?: Name[];
  /**
   * Root columns compared with `=` (after normalizing) for each token in hybrid mode, for `search=` and for `search[key]=` on that key. Never matched partially.
   */
  exact?: Name[];
  /**
   * Related columns searched through `EXISTS` on the declared relation.
   */
  relations?: SearchRelation[];
  /**
   * Keys accepted as `search[key]=`. Each key must be declared in `fields`, `exact` or a relation's `fields` as `path.field` (checked by `check:schema`). Other keys are ignored and reported in `meta.ignored`: `not_allowed` for a visible column, `unknown` otherwise (including hidden columns). Absent means no per-field search.
   */
  allowlist?: Path[];
  /**
   * Hybrid `search=` only: a fragment of ASCII digits also matches the primary key with `=`. The fragment is read as an unsigned decimal integer without loss: leading zeros are ignored (`007` is key 7), and a value above 2^63-1 matches no key. Never parse it through a float.
   */
  keyExact?: boolean;
  /**
   * Hybrid only: commas split the term into fragments joined with OR; each fragment is tokenized on whitespace.
   */
  splitByComma?: boolean;
  /**
   * Trimmed terms shorter than this many Unicode code points add no constraint.
   */
  minLength?: number;
  /**
   * Per-field normalizer applied to both the term (per token) and the column (SQL `REGEXP_REPLACE` or equivalent). `digits` keeps 0-9; `alnum_upper` keeps ASCII letters and digits and uppercases them. A token that normalizes to an empty string cannot match that field. Not applied in strict mode. Keys must be declared fields.
   */
  normalize?: {
    [k: string]: "digits" | "alnum_upper" | undefined;
  };
  /**
   * Per-field match strategy for hybrid tokens. `like` (default) is `%term%`; `prefix` is `term%`; `full_text` uses the engine full-text index on mysql, mariadb and pgsql and falls back to `like` on sqlite. Keys must be declared fields.
   */
  strategy?: {
    [k: string]: "like" | "prefix" | "full_text" | undefined;
  };
}
/**
 * This interface was referenced by `SearchSpec`'s JSON-Schema
 * via the `definition` "relation".
 */
export interface SearchRelation {
  path: Path;
  /**
   * @minItems 1
   */
  fields: [Name, ...Name[]];
}
/**
 * Effective search state echoed in table `meta`. All keys are always present so the JSON is byte-stable.
 *
 * This interface was referenced by `SearchSpec`'s JSON-Schema
 * via the `definition` "state".
 */
export interface SearchState {
  term: string;
  /**
   * Accepted `search[key]=` values.
   */
  fields: {
    [k: string]: string | undefined;
  };
  strict: boolean;
}
/**
 * Reference to a form opened by id, with an optional presentation override.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "formRef".
 */
export interface FormRef {
  form: Identifier;
  mode?: "modal" | "slideover" | "page";
  /**
   * Prefill map. `$q` is replaced by the current search text. The server still applies its fill allowlist (§6a.6).
   */
  fill?: {
    [k: string]: string | number | boolean | null | undefined;
  };
}
/**
 * Stored file or image, with URLs resolved by the server.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "media".
 */
export interface Media {
  id: Key;
  url: Href;
  thumbnail?: Href;
  name?: PlainText;
  mime?: string;
  /**
   * Bytes.
   */
  size?: number;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "submit".
 */
export interface FormSubmit {
  label?: PlainText;
  icon?: Icon;
  method?: "post" | "put";
}
/**
 * Opaque, server-signed handle for state the client must not change (§8.3.1): the selection, the action being run and its parameters, or locked form values. The client returns the token unchanged. The server reads the locked values from its own storage, scoped to table id and actor, never from the request body or the Referer.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "lockedState".
 */
export interface LockedState {
  token: string;
  expiresAt?: Instant1;
}
/**
 * Rules for a form with a `preset`: a page without a model, posting to `/_xk/auth/*` or `/_xk/profile/*` (answers are 422 or a redirect, `auth.schema.json#/$defs/response`). Every `password` or `email` text input declares `autocomplete`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "presetRules".
 */
export interface FormPresetRules {
  mode?: "page";
  model?: never;
  endpoint?: string;
  fields?: {}[];
}
/**
 * `POST {endpoint}` (create) or `PUT {endpoint}/{key}` (update). Unknown, hidden (`visible: false`), readonly and masked values are ignored by the server.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "saveRequest".
 */
export interface FormSaveRequest {
  values: {};
  updatedAt?: Instant1;
  locked?: LockedState;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "saveResponse".
 */
export interface FormSaveResponse {
  status: "created" | "updated" | "submitted";
  message?: PlainText;
  model?: {
    key: Key;
    label: PlainText;
    updatedAt?: Instant1;
  };
  redirect?: Href;
}
/**
 * 409: `updatedAt` did not match the stored model. `updatedAt` is the current lock token. The response never carries the current values: they would have to pass the same visibility and masking as the form (§6a.6), or a 409 would bypass them.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "conflictResponse".
 */
export interface FormConflictResponse {
  conflict: true;
  message?: PlainText;
  updatedAt?: Instant1;
}
/**
 * `POST {endpoint}/resolve` after a field with dependents changed.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveRequest".
 */
export interface FormResolveRequest {
  values: {};
  changed: Name;
}
/**
 * Only fields that changed, as full field specs, and value patches (dependent fields cleared).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveResponse".
 */
export interface FormResolveResponse {
  fields: Field[];
  values: {};
}
/**
 * `POST {endpoint}/validate` for live validation of one field.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "validateRequest".
 */
export interface FormValidateRequest {
  values: {};
  field: Name;
}
/**
 * Live validation result; an empty object means the field is valid.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "validateResponse".
 */
export interface FormValidateResponse {
  errors: ErrorBag | {};
}
/**
 * This interface was referenced by `ValidationError`'s JSON-Schema
 * via the `definition` "errors".
 */
export interface ErrorBag {
  /**
   * @minItems 1
   */
  [k: string]: [string, ...string[]] | undefined;
}
/**
 * `actor.json` of a conformance case: the users a case runs as, keyed by actor name (`admin`, `manager`, `readonly`, ...). Synthetic data only.
 */
export interface CaseActors {
  [k: string]: CaseActor | undefined;
}
/**
 * This interface was referenced by `CaseActors`'s JSON-Schema
 * via the `definition` "actor".
 */
export interface CaseActor {
  id: Key;
  name: string;
  email?: string;
  locale: Locale;
  roles: Name[];
  abilities: Ability[];
  attributes: {
    [k: string]: string | number | boolean | null | undefined;
  };
}
/**
 * Language-neutral DSL `input.json` of a conformance case (§7): the resource, its row scope, and the table and/or form as a backend would declare them, including server-only rules (abilities, masks, per-row policies) that never reach the client. Abilities are plain strings matched against `actor.json` abilities.
 */
export interface CaseInput {
  $v: SchemaVersion;
  resource: CaseResource;
  scope?: CaseScope;
  table?: CaseTable;
  form?: CaseForm;
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "resource".
 */
export interface CaseResource {
  name: Identifier;
  table: Name;
  key: Name;
  label?: Name1;
  updatedAt?: Name2;
  relations?: {
    [k: string]: CaseRelation | undefined;
  };
}
/**
 * `belongs_to`: `<base>.<foreignKey> = <table>.<ownerKey>`. `has_many`: `<table>.<foreignKey> = <base>.<key>`.
 *
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "relation".
 */
export interface CaseRelation {
  kind: "belongs_to" | "has_many";
  table: Name;
  foreignKey: Name;
  ownerKey?: Name;
}
/**
 * Row scope applied to every read and write. Actors holding `bypass` see every row; everyone else sees rows where each `where` column equals the actor attribute.
 *
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "scope".
 */
export interface CaseScope {
  bypass?: Ability;
  /**
   * @minItems 1
   */
  where: [
    {
      column: Name;
      actor: Name3;
    },
    ...{
      column: Name;
      actor: Name3;
    }[],
  ];
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "table".
 */
export interface CaseTable {
  id: Identifier;
  title?: string;
  endpoint: Endpoint;
  url?: Endpoint1;
  /**
   * @minItems 1
   */
  columns: [CaseColumn, ...CaseColumn[]];
  filters?: CaseFilter[];
  search?: SearchSpec;
  sort?: TableSort;
  perPage?: number;
  selectable?: boolean;
  commands?: CaseCommand[];
  /**
   * Row reordering (`drag_handle`, moveUp, moveDown): the integer `column` that holds the order and the `ability` checked on every reorder call. Calls are authorized per model and scope (§8.3.2).
   */
  reorder?: {
    column: Name;
    ability: Ability;
  };
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "column".
 */
export interface CaseColumn {
  name: Name;
  type:
    | "text"
    | "badge"
    | "relation"
    | "media"
    | "link"
    | "stack"
    | "actions"
    | "checkbox"
    | "drag_handle"
    | "component";
  title?: string;
  source?: Path1;
  currency?: Name4;
  format?: TextFormat;
  sortable?: boolean;
  filterable?: boolean;
  searchable?: boolean;
  see?: Ability1;
  sensitive?: CaseSensitive;
  /**
   * `badge`: color token per raw value.
   */
  colors?: {
    [k: string]: Color | undefined;
  };
  /**
   * `badge`: display text per raw value.
   */
  labels?: {
    [k: string]: string | undefined;
  };
}
/**
 * Sensitive value: masked with `mask` unless the actor holds `unmask`; `reveal` allows `POST reveal` for masked actors.
 *
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "sensitive".
 */
export interface CaseSensitive {
  mask: Mask;
  unmask?: Ability;
  reveal?: Ability;
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "filter".
 */
export interface CaseFilter {
  name: Name;
  type:
    | "text"
    | "number"
    | "boolean"
    | "select"
    | "async_select"
    | "date"
    | "date_range"
    | "number_range";
  column?: Name;
  strategy: "exact" | "prefix" | "in" | "range" | "custom";
  see?: Ability;
  /**
   * Filter title; defaults to the title of the column with the same name.
   */
  title?: string;
}
/**
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "sort".
 */
export interface TableSort {
  default?: SortExpression;
  /**
   * Sort keys accepted in `sort=`; anything else is ignored and reported in `meta.ignored`.
   */
  allowed: Path[];
}
/**
 * Command with its server policy. `ability` is checked on every call; `rows` must hold for each affected row (per-row policy, §8.3.2); `effect` is the update applied to each allowed row.
 *
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "command".
 */
export interface CaseCommand {
  key: string;
  scope: "global" | "row" | "bulk";
  kind: "link" | "modal" | "action";
  title: string;
  ability: Ability;
  rows?: CaseCondition[];
  effect?: {
    set: {
      [k: string]: string | number | boolean | null | undefined;
    };
  };
}
/**
 * Row condition: column equals one of the values.
 *
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "condition".
 */
export interface CaseCondition {
  column: Name;
  /**
   * @minItems 1
   */
  in: [string | number | boolean | null, ...(string | number | boolean | null)[]];
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "form".
 */
export interface CaseForm {
  id: Identifier;
  title?: string;
  endpoint: Endpoint;
  mode: "modal" | "page";
  save?: Ability2;
  /**
   * @minItems 1
   */
  fields: [CaseFormField, ...CaseFormField[]];
}
/**
 * This interface was referenced by `CaseInput`'s JSON-Schema
 * via the `definition` "formField".
 */
export interface CaseFormField {
  name: Name;
  type: string;
  label?: string;
  inputType?: string;
  required?: boolean;
  options?: Option[];
  see?: Ability3;
  update?: Ability4;
  sensitive?: CaseSensitive;
  /**
   * displayIf: the field is visible only when another field's value is in the list.
   */
  visibleWhen?: {
    field: Name;
    /**
     * @minItems 1
     */
    in: [string | number | boolean, ...(string | number | boolean)[]];
  };
  dependsOn?: Name[];
}
/**
 * `expected.<actor>.protocol.json`: expected response of every request step for one actor, and the side effects after the last step. Bodies compare as canonical JSON, except values at the `ignore` JSON pointers (server-generated tokens and run ids), which only need to exist. A step without `body` and `bodyFile` expects no body: for 204 and 302 the body is empty; for 403 and 404 the body is empty or exactly `{message}` (common.schema.json#/$defs/errorBody), whose text is not compared. Runners apply the case `leaks` to the actual responses of every step, error bodies included.
 */
export interface CaseProtocol {
  /**
   * @minItems 1
   */
  steps: [CaseProtocolStep, ...CaseProtocolStep[]];
  effects?: CaseEffects;
}
/**
 * This interface was referenced by `CaseProtocol`'s JSON-Schema
 * via the `definition` "step".
 */
export interface CaseProtocolStep {
  id: string;
  status: 200 | 201 | 204 | 302 | 403 | 404 | 409 | 422;
  /**
   * Schema of the body, relative to `schema/`, e.g. `reveal.schema.json` or `command.schema.json#/$defs/runStarted`.
   */
  schema?: string;
  /**
   * Expected body, compared as canonical JSON. Absent (and no `bodyFile`): no body, or the `{message}` error shape for 403 and 404.
   */
  body?: {
    [k: string]: unknown | undefined;
  };
  /**
   * Body stored in a sibling file such as `expected.admin.rows.json` or, when an actor has several, `expected.admin.<step>.rows.json`.
   */
  bodyFile?: string;
  ignore?: string[];
}
/**
 * This interface was referenced by `CaseProtocol`'s JSON-Schema
 * via the `definition` "effects".
 */
export interface CaseEffects {
  /**
   * Complete list of audit entries written during the case, in order.
   */
  audit?: AuditEntry[];
  /**
   * Row state after the last step, by table. Rows are matched by `id`; only the listed columns are compared.
   */
  db?: {
    [k: string]:
      | {
          [k: string]: string | number | boolean | null | undefined;
        }[]
      | undefined;
  };
}
/**
 * Server-side audit record. It is never sent to the client; fixtures use it to assert side effects.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "auditEntry".
 */
export interface AuditEntry {
  action: "reveal";
  actor: Key;
  resource: Identifier;
  key: Key;
  column?: Name;
  at: Instant1;
}
/**
 * `request.json` of a scenario case: HTTP steps run in order, in one session, for each actor. Bodies are client input and may be deliberately malformed or forged; they are not validated against the protocol schemas.
 */
export interface CaseRequest {
  /**
   * @minItems 1
   */
  steps: [CaseRequestStep, ...CaseRequestStep[]];
}
/**
 * This interface was referenced by `CaseRequest`'s JSON-Schema
 * via the `definition` "step".
 */
export interface CaseRequestStep {
  id: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  /**
   * Path and query. Brackets in Spatie-style keys are written literally for readability; clients may percent-encode them.
   */
  url: string;
  body?: unknown;
}
export interface CaseHead {
  $v: SchemaVersion;
  /**
   * Path of the case directory under `fixtures/`.
   */
  id: string;
  kind: "scenario" | "search" | "money" | "phone";
  title: string;
  description?: string;
  /**
   * Sections of docs/02-schema-contract.md this case pins.
   *
   * @minItems 1
   */
  contract: [string, ...string[]];
  data?: CaseData;
}
/**
 * Versions of the external data sets the expected output depends on. Runners compare data-dependent strings (money `formatted`, phone display strings) byte for byte only when their own versions match the recorded ones; otherwise they skip those strings with a visible warning. Values (`v`, amounts, E.164 numbers, ids, errors) are always compared.
 */
export interface CaseData {
  /**
   * Unicode CLDR version used for money display strings, e.g. `48.0`.
   */
  cldr?: string;
  /**
   * ICU version that shipped that CLDR, e.g. `78.3`.
   */
  icu?: string;
  /**
   * libphonenumber-js release; its metadata decides validity, region and phone display strings.
   */
  libphonenumber?: string;
  iso4217?: Date;
}
/**
 * A query parameter the server dropped instead of failing, in query-string order. `unknown`: not a visible column, filter or search key (a hidden column is reported exactly like a column that does not exist); `masked`: refers to a masked column; `not_allowed`: a visible column that is not in `sort.allowed`, the filters or the SearchSpec allowlist; `disabled`: a feature switched off (e.g. `strict` without `strictToggle`).
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "ignored".
 */
export interface IgnoredParam {
  /**
   * Query key as sent: `filter[status]`, `search[sku]`, `strict`, or `sort`.
   */
  param: string;
  /**
   * For `sort`: the dropped sort key, e.g. `-phone`.
   */
  value?: string;
  reason: "unknown" | "masked" | "not_allowed" | "disabled";
}
/**
 * Money wire value (§8.13). `amount` is a decimal string in major units; `currency` is ISO 4217. Canonical scale equals the currency exponent (`12.50` UAH, `1200` JPY); a larger scale is allowed only when the column or field declares `precision`. Storage (decimal, minor units) is a package detail. Display text travels separately as `formatted`.
 */
export interface Money {
  amount: DecimalAmount;
  currency: CurrencyCode;
}
/**
 * Phone wire value (§8.13). `number` is E.164. `country` is ISO 3166-1 alpha-2 of the region the number itself belongs to, derived from the number (libphonenumber metadata), not the default region the user typed it in: `+1 202 555 0143` entered on a UA form is `US`. The default region for national input is a field option (`field.schema.json#/$defs/phone` `country`). Non-geographic numbers (calling codes +800, +808, +870, +878, +881, +882, +883, +888, +979) have no region and are rejected. Display strings are computed from these two keys.
 */
export interface Phone {
  number: E164;
  country: CountryCode;
}
export interface TextFormatOptions {
  /**
   * CLDR date/time pattern for `date`, `datetime`, `time`.
   */
  pattern?: string;
  precision?: number;
  hideSymbol?: boolean;
  hideZero?: boolean;
  showSign?: boolean;
  /**
   * `phone`: render as a `tel:` link; `email`: as `mailto:`.
   */
  asLink?: boolean;
}
/**
 * `POST {endpoint}/buttons/{key}` for a row `action` command. The row is re-loaded through scope and the policy is checked for it.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "buttonRequest".
 */
export interface RowCommandRequest {
  rowKey: Key;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "buttonResponse".
 */
export interface RowCommandResponse {
  redirect?: Href;
  notify?: Toast[];
}
/**
 * Flash toast in `shared.xk.notify[]`. `id` comes from the server; `timeout` is milliseconds, `null` keeps it until dismissed.
 *
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "toast".
 */
export interface Toast {
  id: string;
  type: "success" | "info" | "warning" | "error";
  message: PlainText;
  description?: PlainText;
  timeout?: number | null;
}
/**
 * `POST {endpoint}/actions/{key}`. There is no key list: the server runs on its stored selection for this table and actor (§8.3.1). Any extra key in the body is ignored.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "runRequest".
 */
export interface BulkRunRequest {
  fields: {};
  background?: boolean;
  state?: LockedState;
}
/**
 * Run handle. A foreground run (`background: false`) also returns its final progress.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "runStarted".
 */
export interface BulkRunStarted {
  runId: string;
  progress?: BulkRunProgress;
}
/**
 * `GET {endpoint}/actions/runs/{runId}`. `failed` counts rows refused by the per-row policy or failing in the handler.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "runProgress".
 */
export interface BulkRunProgress {
  done: number;
  total: number;
  failed: number;
  finished: boolean;
}
/**
 * Container for shared definitions referenced by the other schemas. Validate against a `$defs` entry, not the root.
 */
export interface Common {
  [k: string]: unknown | undefined;
}
/**
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "badge".
 */
export interface Badge {
  text: string;
  color?: Color;
}
/**
 * Body of a 403 or 404 response when the server sends one: a single human-readable `message` and nothing else. The message text is not part of the contract (conformance steps do not compare it), but it must never carry data the actor may not see.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "errorBody".
 */
export interface ErrorBody {
  message: PlainText;
}
/**
 * Audit or print diff (§8.8). The server resolves relations and applies masks; the client shows old → new as text without HTML. Values are JSON scalars, money, phone, or lists of scalars.
 */
export interface Diff {
  kind: "diff";
  properties: DiffValues;
  old: DiffValues;
  labels?: {
    [k: string]: PlainText | undefined;
  };
  /**
   * Resolved display labels for related keys, by field.
   */
  resolvers?: {
    [k: string]:
      | {
          label: PlainText;
        }
      | undefined;
  };
  /**
   * Fields whose values in this diff are masks.
   */
  masked?: Name[];
}
/**
 * This interface was referenced by `Diff`'s JSON-Schema
 * via the `definition` "values".
 */
export interface DiffValues {
  [k: string]:
    string | number | boolean | null | Money | Phone | (string | number | boolean)[] | undefined;
}
/**
 * Minimal Inertia page object. The four core keys are required; additional protocol fields are allowed so later optional keys can be added without a breaking bump.
 */
export interface InertiaPageEnvelope {
  /**
   * Page component name resolved by the frontend adapter.
   */
  component: string;
  /**
   * Page props. Their shape is defined by the page, not by this envelope.
   */
  props: {};
  /**
   * Request path and query as seen by Inertia. Not required to be an absolute URI.
   */
  url: string;
  /**
   * Asset version used for stale-response detection. Empty string means unversioned.
   */
  version: string;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "range".
 */
export interface FilterRange {
  from?: string | number;
  to?: string | number;
}
/**
 * `shared.xk.i18n` and the shared dictionaries in `i18n/<locale>.json` (§8.10). Flat dotted keys in the `ui`, `table`, `form` and `auth` namespaces. Placeholders are `{name}`; every locale must use the same keys and placeholders as `i18n/en.json`.
 */
export interface I18NDictionary {
  [k: string]: string | undefined;
}
/**
 * `shared.xk.layout` (§8.5). Page-level chrome (breadcrumbs, back) is `$defs/page`. Named slot zones: `brand`, `sidebar`, `headerLeft`, `topbar`, `breadcrumbs`, `actions`, `footer`.
 */
export interface Layout {
  kind: "app" | "guest";
  showLocaleSwitcher?: boolean;
  showNotifications?: boolean;
  showThemeToggle?: boolean;
  collapsibleSidebar?: boolean;
  brand?: LayoutBrand;
  topbar?: TopbarItem[];
}
/**
 * This interface was referenced by `Layout`'s JSON-Schema
 * via the `definition` "brand".
 */
export interface LayoutBrand {
  title: PlainText;
  logo?: Href;
  href?: Href;
}
/**
 * This interface was referenced by `Layout`'s JSON-Schema
 * via the `definition` "topbarItem".
 */
export interface TopbarItem {
  id: Identifier;
  icon: Icon;
  title?: PlainText;
  badge?: Badge;
  action: ClientAction;
}
/**
 * Per-page breadcrumbs and an explicit back link (`null` means none; there is no automatic back).
 *
 * This interface was referenced by `Layout`'s JSON-Schema
 * via the `definition` "page".
 */
export interface PageChrome {
  breadcrumbs: Breadcrumb[];
  back: {
    href: Href;
  } | null;
}
export interface MenuItem {
  type: "item";
  id: Identifier;
  title: PlainText;
  icon?: Icon;
  href: Href2;
  external?: boolean;
  method?: "get" | "post";
  target?: ("_self" | "_blank") | null;
  badge?: Badge;
  active?: boolean;
  children?: MenuEntry[];
}
export interface MenuGroup {
  type: "group";
  id: Identifier;
  title: PlainText;
  icon?: Icon;
  badge?: Badge;
  active?: boolean;
  collapsed?: boolean;
  children: MenuEntry[];
}
export interface MenuDivider {
  type: "divider";
  id: Identifier;
}
/**
 * `GET /_xk/notifications?page=` (§8.9). `POST /_xk/notifications/{id}/read` and `POST /_xk/notifications/read-all` answer 204. Updates arrive by polling every `pollMs` or over Reverb.
 */
export interface NotificationsPage {
  items: Notification[];
  unreadCount: number;
  hasMore?: boolean;
}
/**
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "notification".
 */
export interface Notification {
  id: string;
  title: PlainText;
  message?: PlainText;
  url?: Href | null;
  read: boolean;
  createdAt: Instant1;
}
/**
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "settings".
 */
export interface NotificationSettings {
  pollMs?: number;
  channel?: string;
}
/**
 * Response of `GET {endpoint}/options/{name}` for async filters and fields. Items are already scoped and authorized for the actor.
 */
export interface OptionsResponse {
  items: Option[];
  hasMore: boolean;
  /**
   * Opaque cursor for the next page, or null on the last page.
   */
  cursor?: string | null;
}
/**
 * Query parameters of the options endpoint (§8.14): `GET {endpoint}/options/{name}?search=&limit=&cursor=`. `search` runs the field's SearchSpec, `limit` caps the page, `cursor` is the opaque value from the previous response. The §3/§5 spelling `q=` and `page=` is not part of the contract.
 *
 * This interface was referenced by `OptionsResponse`'s JSON-Schema
 * via the `definition` "request".
 */
export interface OptionsRequest {
  search?: string;
  limit?: number;
  cursor?: string;
  /**
   * Current form values or filter state the options depend on (`filterBy`).
   */
  values?: {};
}
/**
 * Reveal v1 (§6a.5, §8.16): `POST {endpoint}/reveal {key, column}` returns the raw value only when the actor holds the reveal right for that column. The row is loaded through the actor scope first (out of scope is 404), then the right is checked (403). Every successful call writes an audit entry (common.schema.json#/$defs/auditEntry). This is the only way a client receives a raw sensitive value.
 */
export interface RevealResponse {
  value: (string | number | boolean | null) | Money | Phone;
}
/**
 * This interface was referenced by `RevealResponse`'s JSON-Schema
 * via the `definition` "request".
 */
export interface RevealRequest {
  key: Key;
  column: Name;
}
/**
 * Server-side selection state (§3, §8.3.1), scoped by table id and actor, never by Referer. Response of `POST {endpoint}/selection` and `meta.selection`. Keys outside the actor scope are dropped; `all` selects within the scope and the current filters.
 */
export interface Selection {
  count: number;
  showSelected: boolean;
  state?: LockedState;
}
/**
 * `add` and `remove` need `keys`; `all`, `clear` and `toggleShowSelected` take none.
 *
 * This interface was referenced by `Selection`'s JSON-Schema
 * via the `definition` "request".
 */
export interface SelectionRequest {
  op: "add" | "remove" | "all" | "clear" | "toggleShowSelected";
  /**
   * @minItems 1
   * @maxItems 1000
   */
  keys?: [Key, ...Key[]];
}
/**
 * `props.xk` shared on every Inertia page (§6, §8.4-8.11). Everything here is already filtered for the current actor.
 */
export interface SharedProps {
  menu?: Menu;
  layout?: Layout;
  page?: PageChrome;
  notify?: Toast[];
  notifications?: NotificationSettings;
  i18n: I18NDictionary;
  locale: Locale;
  locales?: {
    code: Locale;
    label: PlainText;
  }[];
  user?: SharedUser | null;
}
/**
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "user".
 */
export interface SharedUser {
  id: Key;
  name: PlainText;
  email?: string;
  avatar?: Href;
}
/**
 * `POST /_xk/locale` → 204 with cookie/session; core middleware applies the stored locale on every request (§8.11).
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "localeRequest".
 */
export interface LocaleRequest {
  locale: Locale;
}
/**
 * One result of `GET /_xk/palette?q=&module=` (§6).
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteResult".
 */
export interface PaletteResult {
  id: Identifier;
  title: PlainText;
  subtitle?: PlainText;
  icon?: Icon;
  action: ClientAction;
}
/**
 * Table data props `table.rows` and `table.meta` (§2.1), reloaded with Inertia partial reloads. Cells are structured JSON; there is no raw HTML anywhere (§8.2).
 */
export interface TableData {
  rows: Row[];
  meta: TableMeta;
}
/**
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "row".
 */
export interface Row {
  key: Key;
  cells: {
    [k: string]: Cell | undefined;
  };
  class?: CssClass;
  /**
   * Keys of row commands visible for this row (displayIf and the per-row policy already applied).
   */
  buttons?: string[];
  /**
   * Per-row href of `link` commands, by command key.
   */
  links?: {
    [k: string]: Href | undefined;
  };
  selectable?: boolean;
}
/**
 * Effective state after the server applied and cleaned the query. `total` is counted inside the actor scope.
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "meta".
 */
export interface TableMeta {
  page: number;
  perPage: number;
  total: number;
  lastPage: number;
  /**
   * Effective sort expression; empty when unsorted.
   */
  sort: SortExpression | "";
  search: SearchState;
  filters: {
    [k: string]: FilterValue | undefined;
  };
  selection?: Selection;
  ignored: IgnoredParam[];
}
/**
 * Table schema (§2). Cached by the client; data comes separately (table-data.schema.json). Row scoping never appears here (§6a.1). Hidden columns are absent from `columns`, `sort.allowed`, `filters` and `search`; masked columns are not in `sort.allowed`, `filters` or `search`.
 */
export interface Table {
  $v: SchemaVersion;
  kind: "table";
  id: Identifier1;
  title?: PlainText;
  endpoint: Endpoint;
  can?: Can;
  createForm?: FormRef;
  editForm?: FormRef;
  /**
   * @minItems 1
   */
  columns: [Column, ...Column[]];
  filters?: Filter[];
  search?: SearchSpec;
  sort?: TableSort;
  pagination?: TablePagination;
  buttons?: {
    global?: (Command & {
      scope?: "global";
    })[];
    row?: (Command & {
      scope?: "row";
    })[];
  };
  /**
   * Bulk commands.
   */
  actions?: (Command & {
    scope?: "bulk";
  })[];
  selectable?: boolean;
  sortableRows?: boolean;
  breadcrumbs?: Breadcrumb[];
  i18n?: string;
}
/**
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "pagination".
 */
export interface TablePagination {
  perPage: number;
  /**
   * @minItems 1
   */
  perPageOptions?: [number, ...number[]];
  mode?: "numbered" | "simple";
}
/**
 * Body of a 422 response for forms, filters and auth (§5, §8.1): `{message?, errors}`. Keys are dotted paths, never brackets: `name`; `name.uk` for a translatable value; `items.0.name` for a list element (0-based index, then the element key); `filter.status` for a table filter; `filter.createdAt.from` and `filter.createdAt.to` for one bound of a range filter, `filter.createdAt` when the range as a whole is wrong (e.g. `from` after `to`). Each key has at least one message.
 */
export interface ValidationError {
  message?: PlainText;
  errors: ErrorBag;
}
