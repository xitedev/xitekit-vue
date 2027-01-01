/* Generated from schema/*.schema.json by scripts/gen-types.mjs for spec 1.13.0. Do not edit. */

/**
 * Auth and profile pages (§8.6): an ordinary `kind: "form"` page form with a `preset` (`auth.*` or `profile.*`). This schema is the form schema plus a required `preset`; the preset rules (page mode, no model, `/_xk/auth|profile/*` endpoint, `autocomplete` on password and email inputs) live in form.schema.json and apply to every form that carries a preset.
 */
export type AuthForm = Form;
/**
 * Form schema (§4, §8.6, §8.15). `model` is optional: without it the form creates or submits a standalone payload (auth, profile, filters). Auth and profile pages are ordinary `kind: "form"` forms with an optional `preset` (`auth.*`, `profile.*`); there is no separate auth kind. Values for fields the schema does not contain are ignored on fill and save (allowlist, §6a.6).
 */
export type Form = FormBody & {
  [k: string]: unknown | undefined;
} & {
  kind?: "form";
  preset?: FormPreset;
  links?: AuthLinks;
  twoFactor?: TwoFactorState;
  providers?: AuthProviders;
  social?: SocialState;
  consent?: ConsentState;
  mcp?: McpState;
  sessions?: SessionsState;
};
/**
 * Contract generation marker `$v` (D98). It is `1` in every 0.x version and in every 1.x release, including those with breaking changes before 1.0.0 (which `SPEC_VERSION` and the CHANGELOG's breaking mark track). It changes only together with a major `SPEC_VERSION` from 2.0.0 on, and only if that major changes the shape of the payloads that carry `$v`; then the new value gets its own fixture branch. A payload with another value does not validate against this version.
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
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "endpoint".
 */
export type Endpoint = string;
/**
 * Primary key of a row or model as the server exposes it. A string key is never `.` or `..` and never contains `/` or `\`: the client appends keys to endpoints as one percent-encoded path segment and puts them into row links and page URLs, `encodeURIComponent` leaves dot segments unchanged, and `localHref` rejects the `%2F` and `%5C` a slash or backslash would become. Path-like identifiers (file paths, nested slugs) need another key. The update target of a model form is exactly `endpoint + "/" + encodeURIComponent(String(key))` (D25): `endpoint` never ends with `/` and is never `/`, the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`. An integer key is a JSON number within the IEEE 754 safe range, |n| <= 2^53-1 (`#/$defs/safeInteger`, D57): a larger number reaches a JavaScript client as a different id, so `PUT {endpoint}/{key}` could target another record. An id that can exceed 2^53-1 is sent as a string key of its decimal digits (`"9007199254740993"`), never as a number. A client sends a key back with the JSON type it received.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "key".
 */
export type Key = SafeInteger | string;
/**
 * A JSON number on the wire is an integer within the IEEE 754 double safe range, |n| <= 2^53-1 = 9007199254740991 (docs/decisions.md, D19). Any value with a fractional part travels as a decimal string (`#/$defs/decimal`), money as `money.schema.json`. Since D68 this bounds every figure the schemas type: scalars, option values, attrs, fill, cells, filter values, field limits, reveal and diff values. Untyped value maps (form `values`, component `props`, run `fields`) follow the same rule by D68 without a schema check.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "safeInteger".
 */
export type SafeInteger = number;
/**
 * Optimistic-lock token returned on save; a mismatch is 409. With `version` present, `version` is the lock (D67).
 */
export type Instant = string;
/**
 * Opaque optimistic-lock token chosen by the server (D67): when the loaded model has it, it is the lock instead of `updatedAt`. The client returns it unchanged and never parses it. Content-derived tokens are a keyed MAC under a server-only secret; a per-write counter or random value is recommended.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "lockVersion".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "lockVersion".
 */
export type LockVersion = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "localHref".
 */
export type LocalHref = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref1 = string;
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
  | ComponentField
  | GroupField
  | RepeaterField;
/**
 * Text input. `inputType: password` is never trimmed; `confirmation` expects `<name>_confirmation`; `currentPassword` marks a current-password check (§8.6).
 */
export type TextField = FieldBase & {
  type?: "text";
  inputType?: "text" | "email" | "url" | "tel" | "number" | "password" | "hidden" | "search";
  /**
   * Lower bound: a safe integer or a decimal string (D68).
   */
  min?: SafeInteger | Decimal;
  /**
   * Upper bound: a safe integer or a decimal string (D68).
   */
  max?: SafeInteger | Decimal;
  /**
   * Positive step: a safe integer of at least 1 or a positive decimal string (`"0.01"`, D68).
   */
  step?: SafeInteger | Decimal;
  minLength?: number;
  maxLength?: number;
  /**
   * D81: name of a server-side value generator for this input (a slug from the title, a random password, a code). The renderer offers a button (`ui.form.generate`) that calls `POST {endpoint}/generate/{name}` with `form.schema.json#/$defs/generateRequest` and puts the answer's `value` into the input (and its `_confirmation` twin) without saving. Ignored in bulk command fields, on `auth.*` presets and on hidden, readonly or disabled inputs.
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
    | "component"
    | "group"
    | "repeater";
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
   * Client-side validation hints only; the server is the source of truth. Same vocabulary and rules as the form's `rulesClient` (D84); a renderer applies the union of both.
   */
  rules?: string[];
  /**
   * Fields whose change triggers `POST {endpoint}/resolve`. An `async_select` also sends their current values with every options request (`values[<name>]=…`, D58) and drops options loaded for other values.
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
   * Locales of a translatable value. The value becomes `{locale: value}`, each locale holding a value of the field type itself (D71: a string for the text types, a string array for `tags` and `text_list`, an object for `key_value`, option values for `select`, `radio` and `checkbox`); errors use `name.locale` (and `name.locale.index` for list items). Other types SHOULD NOT be translatable (D71).
   */
  translatable?: [Locale, ...Locale[]] | null;
  prepend?: PlainText | null;
  append?: PlainText | null;
  /**
   * Optional explicit HTML autocomplete token (§8.6), e.g. `username`, `current-password`, `new-password`, `one-time-code`, `off`. The server is not required to send it on other inputs. The field named `current_password` MUST send `autocomplete: "current-password"` (D51; `check:schema` since D112), and on `auth.twofactor` `code` sends `one-time-code` and `recovery_code` sends `off` (D112). Label rows match the value on the wire, not a value the renderer fills in.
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
 * How a sensitive value is masked before it leaves the server (D113; vectors in `fixtures/mask/apply/case.json`). The server masks a cell's `v` or a form's `values[name]` (a phone value by its `number`); the masked string replaces it on the wire, and a null value stays null. `phone` (`keep` 0 to 8, default 0): `•••• ••`, followed by a space and the last `keep` digits only when `keep` ≥ 1 and the number is E.164 with at least `keep + 7` digits. `full`: always `••••••••` (eight U+2022); no `keep`. `partial` (`keep` 1 to 4): the value trimmed of White_Space; when it has at least `2 × keep + 4` code points and its last `keep` code points are all `[0-9A-Za-z]`, `•••• ` plus those code points, otherwise `••••••••`; a non-string value gets `••••••••`. Prefixes are constant, so the length does not leak. There is no `email` mask.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "mask".
 */
export type Mask =
  | {
      kind: "phone";
      keep?: number;
    }
  | {
      kind: "full";
    }
  | {
      kind: "partial";
      keep: number;
    };
/**
 * BCP 47 language tag limited to language or language-REGION.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "locale".
 */
export type Locale = string;
/**
 * Non-integral decimal string in canonical form: optional minus, digits, `.`, at least one fractional digit, last fractional digit non-zero (`"3.75"`, `"-0.5"`). No exponent, no grouping, no leading `+`, no leading zeros, no trailing zeros. An integer is never a decimal string (`"128"` and `"128.0"` are invalid; send `128`), so every figure has exactly one encoding. Money keeps its own rule (`money.schema.json#/$defs/amount`, canonical currency scale).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "decimal".
 */
export type Decimal = string;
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
/**
 * Select field. The value of a `multiple` select is always an array, `[]` when nothing is chosen (also when the field is not `nullable`; a server validates any minimum); a single select holds one option `value`, and a `nullable` one clears to `null` (a non-nullable single select has no clear control). A value that is not one of the `options` (exact JSON value: `"1"` is not `1`) SHOULD NOT be sent; a renderer shows the placeholder, keeps and sends back such a single value unchanged until the user picks one, and drops outside values from a list when the user changes the selection. From `attrs` a renderer MAY bind, on the element that holds focus while the menu is closed, only plain `aria-*` names (not the combobox state, the accessible name or id references), `data-*` names other than the reserved `data-xk-*`, and `title`; every other name is ignored, and nothing is bound on a field with `masked: true` (D63). D45.
 */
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
 * Options loaded from `GET {endpoint}/options/{source.options}` (exactly `endpoint + "/options/" + encodeURIComponent(String(source.options))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25). `selected` carries labels for the current value. `attrs` as on a `select` (D63).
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
 * Search declaration of a table or async select (§8.14). The built-in driver is plain SQL in the same SELECT as scope and filters, and the matching rules below (tokens, LIKE, escaping, case) are its rules; with `driver: "engine"` (D124) matching and rank are the engine's while term cleaning stays the server's; the driver never bypasses scope or masks. Masked columns must not appear in any list here; hidden columns drop out of every list for the actor that cannot see them. There is no `contains` mode. Matching is case-insensitive for every letter: Unicode default case mapping, locale-independent (LOWER on both sides, not ASCII-only; see docs/decisions.md for the SQLite, PostgreSQL and MySQL requirements). A term is never a 422: each control character (U+0000–U+001F, U+007F–U+009F) is first replaced with a space; servers SHOULD bound a term's length (255 characters recommended, longer is cut; D41). Terms are trimmed of Unicode White_Space, split into tokens on runs of White_Space (U+0009–U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000; not U+FEFF), and measured in Unicode code points. `search=` uses `fields`, `exact` and `relations`; each `search[key]=` runs the same pipeline on that one key (LIKE for a field or relation field, `=` for an `exact` key) and is joined with AND. Every LIKE, in every mode, is `LIKE ? ESCAPE '\'`. Outside strict mode `%`, `_` and `\` in a term are escaped and literal. With `enabled: false` every `search=`, `search[key]=` and `strict=` is ignored with reason `disabled`.
 */
export type SearchSpec = {
  [k: string]: unknown | undefined;
} & {
  /**
   * `false` switches search off: `search=`, `search[key]=` and `strict=` are ignored and reported with reason `disabled`.
   */
  enabled: boolean;
  /**
   * D124: `sql` (default) runs search in the same SELECT as scope and filters. `engine` uses an external full-text engine the server chooses (the contract names none): hybrid mode over `fields` and `relations` only, so no `exact`, `allowlist`, `keyExact`, `normalize`, `strategy`, `strictToggle` or mode other than `hybrid`. The engine only proposes candidate keys and a rank; the server re-reads them through SQL with the actor's scope and the applied filters, so the engine never widens what the actor sees.
   */
  driver?: "sql" | "engine";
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
   * D247: `true` also folds accents of Latin letters on both sides (`é` matches `e`, `Ö` matches `o`): each character is decomposed (NFD), combining marks (General_Category Mn) that follow a Latin base letter are removed, and the rest is recomposed (NFC), after the case folding of Q9. Marks after a non-Latin base are kept, so Cyrillic `й Й ї Ї ё Ё ў Ў` never fold to `и`, `і`, `е` or `у`, and letters without a canonical decomposition (`ø`, `ł`, `đ`, `ß`, `æ`) stay as they are. Default `false`: accents count, as Q9 says. Applies to every LIKE and `=` the SearchSpec runs, never to normalizer output (`digits`, `alnum_upper`) or `keyExact`; vectors `fixtures/search/fold/*`.
   */
  foldAccents?: boolean;
  /**
   * Per-field match strategy for hybrid tokens. `like` (default) is `%term%`; `prefix` is `term%`; `full_text` uses the engine full-text index on mysql, mariadb and pgsql and falls back to `like` on sqlite. Keys must be declared fields.
   */
  strategy?: {
    [k: string]: "like" | "prefix" | "full_text" | undefined;
  };
};
/**
 * Dotted attribute path: a name, or a relation path such as `brand.name`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "path".
 */
export type Path = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint1 = string;
/**
 * D73: handle for the child form opened from this ref, issued by the server that built the opening form (`#/$defs/parentHandle`). Only on the `create` and `edit` refs of an `async_select` field (`check:schema`). Sent in the `X-Xitekit-Parent` header on every call to the child form's endpoints; never in a query or body.
 */
export type ParentHandle = string;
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
 *
 * This interface was referenced by `Money1`'s JSON-Schema
 * via the `definition` "currency".
 */
export type CurrencyCode = string;
/**
 * Plain decimal string: optional minus, no plus, no exponent, no grouping, `.` as separator, no leading zeros, no negative zero.
 *
 * This interface was referenced by `Money`'s JSON-Schema
 * via the `definition` "amount".
 *
 * This interface was referenced by `Money1`'s JSON-Schema
 * via the `definition` "amount".
 */
export type DecimalAmount = string;
/**
 * Value is `{number, country}` (phone.schema.json), where `country` is the region of the number itself, or null for a non-geographic number on a field with `nonGeographic` (D114). The field option `country` is only the default region for national input (`050 123 4567` with `UA`); it is not copied into the value.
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
  /**
   * D114: accept non-geographic numbers (+800, +808, +870, +878, +881, +882, +883, +888, +979), sent with `country: null`. Absent or `false`: they are refused like today (`non_geographic`). Never on an `auth.*` or `profile.*` form (`check:schema`): a phone account needs a number with a region (D109).
   */
  nonGeographic?: boolean;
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
 * Upload via `POST {endpoint}/upload/{name}` (exactly `endpoint + "/upload/" + encodeURIComponent(String(name))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25), one file per request, answered by `upload.schema.json` with a temporary token (D69). The value is `upload.schema.json#/$defs/value`: without `multiple: true`, `null` or one item; with it, a list. An item is `{id}` (one of `existing`, kept) or `{token}` (a new upload).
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
  /**
   * With `multiple: true`: most items (kept and new together), at least 1 (D69).
   */
  maxFiles?: number;
};
/**
 * Server-resolved link. Only app-relative paths, query or fragment references, http(s), mailto: and tel: are allowed; script-capable schemes and protocol-relative `//host` (or `/\host`) are rejected. Control characters (C0, DEL, C1) and whitespace (including NBSP, U+2028 and U+FEFF) are rejected anywhere in the string: URL parsers strip tab and newline, so `/\t/host` would otherwise resolve to `//host`. Spaces in a path or query are sent percent-encoded (`%20`).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "href".
 */
export type Href = string;
/**
 * A list of stored and newly uploaded media (D69): uploads as for `file`, the value a list of `upload.schema.json#/$defs/item` (`[]` when empty) in the user's order, stored as the media order when `sortable`; at most `maxFiles` items.
 */
export type MediaGalleryField = FieldBase & {
  type?: "media_gallery";
  collection?: Name;
  sortable?: boolean;
  maxFiles?: number;
  existing?: Media[];
};
/**
 * Free-form labels (D60). The value is a JSON array of strings (`#/$defs/stringListValue`), never a joined string; `[]` when empty, never `null`. The server trims each item (Unicode White_Space, as D37), drops empty items and exact duplicates (the first occurrence wins) and keeps the order sent. With `allowCreate: false` every item MUST be one of `suggestions` (compared after the trim, exactly); without it, or with `true`, any item is accepted and `suggestions` are only offered. More than `maxItems` items after cleaning is 422 under `<name>`; an invalid item is 422 under `<name>.<index>`, the index as sent.
 */
export type TagsField = FieldBase & {
  type?: "tags";
  /**
   * Labels offered while typing, in display order: unique, not empty, at most 255 characters each (D112).
   */
  suggestions?: string[];
  /**
   * `false`: only labels in `suggestions` are accepted. Absent or `true`: any label is accepted.
   */
  allowCreate?: boolean;
  maxItems?: number;
};
/**
 * An ordered list of short texts (D60), e.g. aliases. The value is a JSON array of strings (`#/$defs/stringListValue`); `[]` when empty, never `null`. The server trims each item (as D37) and drops empty items; duplicates are kept and the order is significant. More than `maxItems` items after cleaning is 422 under `<name>`; an invalid item is 422 under `<name>.<index>`, the index as sent.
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
 * Name of a client component registered in the renderer (`registerColumn`, `registerField`, `registerBlock`). Never markup.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "componentName".
 */
export type ComponentName = string;
/**
 * D121: a named group of fields whose value is an object keyed by the child names (`{"street": …, "city": …}`); errors at `group.child`. Children are fields (groups and repeaters included) up to a nesting depth of 3 counted from the form; `check:schema` enforces the nested-field rules of D121 item 3. `readonly` and `disabled` apply to every child.
 */
export type GroupField = FieldBase & {
  type?: "group";
  /**
   * @minItems 1
   * @maxItems 50
   */
  fields: [Field, ...Field[]];
  placeholder?: never;
  rules?: never;
  dependsOn?: never;
  disableUntilDependenciesSet?: never;
  sensitive?: never;
  masked?: never;
  mask?: never;
  revealable?: never;
  translatable?: never;
  prepend?: never;
  append?: never;
  autocomplete?: never;
  attrs?: never;
};
/**
 * D122: a list of rows built from the template `fields`; the value is an array of objects keyed by the child names, `[]` when empty; errors at `name.<index>.<child>` (`name` alone for list-level problems). The list is the whole set: a save replaces it. `min` and `max` bound the rows (`max` at most 100, the default). `sortable` lets the user reorder rows. `addLabel` names the add button (default `ui.form.add_item`; rows are removed with `ui.form.remove_item`).
 */
export type RepeaterField = FieldBase & {
  type?: "repeater";
  /**
   * @minItems 1
   * @maxItems 50
   */
  fields: [Field, ...Field[]];
  min?: number;
  max?: number;
  sortable?: boolean;
  addLabel?: PlainText;
  placeholder?: never;
  rules?: never;
  dependsOn?: never;
  disableUntilDependenciesSet?: never;
  sensitive?: never;
  masked?: never;
  mask?: never;
  revealable?: never;
  translatable?: never;
  prepend?: never;
  append?: never;
  autocomplete?: never;
  attrs?: never;
};
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "instant".
 */
export type Instant1 = string;
/**
 * Server-side preset for auth and profile pages (§8.6). It only names the default fields, titles and buttons the server started from; the server may add or replace fields. The wire stays `kind: "form"`. `auth.twofactor` is the sign-in challenge and `profile.twofactor` the two-factor settings of the signed-in actor (D76). `auth.otp` is the one-time-code step of a phone flow: sign-in by code, finishing a phone sign-up (D109). `profile.social` lists the actor's sign-in providers and links or unlinks them (D215). `auth.consent` is the page where a signed-in actor approves an AI agent's connection to the application's MCP server (D241); `profile.mcp` manages the actor's MCP tokens and connected agents (D242). `auth.confirm` asks a signed-in actor for the current password before a protected action (D253). `profile.sessions` lists where the actor is signed in now and ends those sign-ins (D254). `auth.browser` asks for a mailed one-time code when a browser is new (D256).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "preset".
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
  | "auth.otp"
  | "auth.twofactor"
  | "profile.edit"
  | "profile.password"
  | "profile.twofactor"
  | "profile.social"
  | "auth.consent"
  | "profile.mcp"
  | "auth.confirm"
  | "profile.sessions"
  | "auth.browser";
/**
 * Navigation-only link that may leave the app (D21): a `localHref`, or an absolute `https://` URL such as an external identity provider's sign-up page. The absolute form has a host of letters, digits, `-` and `.`, an optional port, then an optional path, query and fragment; never `http:`, another scheme (`javascript:`, `data:`, `mailto:`), a protocol-relative `//host`, userinfo (`https://user@host`), a backslash, whitespace or a control character anywhere. It is rendered as a link and never used as a submit, load or redirect target. Used by the auth `links`.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "navHref".
 */
export type NavHref = LocalHref;
/**
 * D215: sign-in through an external identity provider on an `auth.login` page: one button per entry, below the form after a divider (`auth.login.or`), in this order. Ids are unique (`check:schema`). A provider the application has not configured is absent. The renderer draws its built-in brand mark for `google` and `telegram` (inline SVG shipped in the renderer, never a remote image), otherwise `icon` or a generic sign-in mark, and renders `href` as a plain link with a full document load (never an Inertia visit) and `rel="nofollow"`. Sent only to renderers pinned on a release with D215 (the form is closed).
 *
 * @minItems 1
 * @maxItems 8
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authProviders".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authProviders".
 */
export type AuthProviders =
  | [AuthProvider]
  | [AuthProvider, AuthProvider]
  | [AuthProvider, AuthProvider, AuthProvider]
  | [AuthProvider, AuthProvider, AuthProvider, AuthProvider]
  | [AuthProvider, AuthProvider, AuthProvider, AuthProvider, AuthProvider]
  | [AuthProvider, AuthProvider, AuthProvider, AuthProvider, AuthProvider, AuthProvider]
  | [
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
    ]
  | [
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
      AuthProvider,
    ];
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref2 = string;
/**
 * Icon token resolved by the renderer, e.g. `heroicon-o-pencil` or `i-heroicons-tag`.
 */
export type Icon1 = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant2 = string;
/**
 * A host name in lowercase A-labels (punycode, never Unicode), or a loopback address, with a port only for loopback.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpHost".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpHost".
 */
export type McpHost = string;
/**
 * A host name in lowercase A-labels (punycode, never Unicode), or a loopback address, with a port only for loopback.
 */
export type McpHost1 = string;
/**
 * The level preselected: the highest the agent asked for, capped by the actor's levels.
 */
export type McpLevel = "read" | "write" | "full";
/**
 * D241: an MCP access level. `read` reaches read tools, `write` also write tools, `full` also destructive tools (D243). A tool also needs the actor's own permission.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpLevel".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpLevel".
 */
export type McpLevel1 = "read" | "write" | "full";
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant3 = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant4 = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant5 = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref3 = string;
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "ability".
 */
export type Ability = string;
/**
 * D111: the actor's phone number, the account identifier of a phone case (`input.json` `auth.identifier: "phone"`), as the phone field sends it.
 */
export type Phone = GeographicPhone | NonGeographicPhone;
/**
 * E.164: `+`, country calling code, national number, 7 to 15 digits in total, with a geographic calling code.
 */
export type E164 = string;
/**
 * Region of the number, derived from `number`.
 */
export type CountryCode = string;
/**
 * Language-neutral DSL `input.json` of a conformance case (§7): the resource, its row scope, and the table, form, dashboard, sign-in flow, notifications inbox and/or palette search as a backend would declare them, including server-only rules (abilities, masks, per-row policies) that never reach the client. Abilities are plain strings matched against `actor.json` abilities.
 */
export type CaseInput = {
  [k: string]: unknown | undefined;
} & {
  $v: SchemaVersion1;
  auth?: CaseAuth;
  dashboard?: CaseDashboard;
  detail?: CaseDetail;
  engine?: CaseEngineIndex;
  form?: CaseForm;
  media?: CaseMedia;
  notifications?: CaseNotifications;
  palette?: CasePalette;
  /**
   * D132: the backend's broadcast auth endpoint (D82 item 1; Laravel `/broadcasting/auth`), outside `/_xk/`. A step `POST <auth>` with `{socket_id, channel_name}` subscribes to a private channel: `private-xk.run.{runId}` answers `200 {auth}` (`/auth` ignored) only to the actor and login session that started the run, else `403`. `notifications` names the notifications channel (D137).
   */
  realtime?: {
    auth: string;
    /**
     * D137: the name of an actor's notifications channel (`settings.channel`, D82 item 3) with `{id}` standing for the actor's `id`, as the backend names it (for example `private-xk.notifications.{id}`). Only in a case with `notifications`: a step `POST <auth>` with that name for the signed-in actor answers `200 {auth}` (`/auth` ignored, `no-store`); the name of another actor of the case, or any other name (another id or id form, a suffix, a `presence-` or public form), a bare `403`. Not in the `private-xk.run.` namespace (D132).
     */
    notifications?: string;
  };
  resource?: CaseResource;
  scope?: CaseScope2;
  /**
   * D162: the host's sign-out route, for cases outside subject `auth` (whose sign-in the test adapter does). A step `POST {endpoint}` sent as an Inertia visit signs the actor out; it answers `303` to `redirect` with `Clear-Site-Data` naming `"cache"`. Until the next `restart` only steps with the signed-out session's cookies (`jarFrom` naming the sign-out step), which are refused, and Inertia visits of `redirect` as a guest, which carry `clearHistory: true`, follow.
   */
  signOut?: {
    /**
     * Sign-out route, a same-origin path without query.
     */
    endpoint: string;
    /**
     * Where sign-out sends the visitor (the sign-in page), a same-origin path.
     */
    redirect: string;
  };
  idleSession?: CaseIdleSession;
  table?: CaseTable;
  changeLog?: CaseChangeLog;
};
/**
 * Contract generation marker `$v` (D98). It is `1` in every 0.x version and in every 1.x release, including those with breaking changes before 1.0.0 (which `SPEC_VERSION` and the CHANGELOG's breaking mark track). It changes only together with a major `SPEC_VERSION` from 2.0.0 on, and only if that major changes the shape of the payloads that carry `$v`; then the new value gets its own fixture branch. A payload with another value does not validate against this version.
 */
export type SchemaVersion1 = 1;
/**
 * Sign-in flow with the TOTP two-factor challenge (D76) as a backend declares it, for `subject: "auth"` cases. `check:cases` replays the steps against this declaration, the actor's credentials (`actor.json` `password`, `twoFactor`) and the step times (`clock` plus `at`) and checks that every expected answer is the one D76 requires: the challenge opens only after a correct password and signs in only after a valid code; a code is valid for the steps `t-1`, `t` and `t+1` and only after the last accepted step, a recovery code once; a challenge dies after `lifetimeSeconds`, after `maxAttempts` failed codes, and when the credentials change (a password reset); the per-actor throttle refuses every second-factor check after `throttle.maxFailures` failures within `throttle.windowSeconds`, across challenges; a password reset and a remember-me cookie never sign the actor in; the `settings` actions are plain-JSON only, re-authenticated, refused with `403` when not offered now, and a session that must enroll is confined to them (D76 item 7). Storage and policy stay the backend's: a runner provisions the declared credentials through the backend's test adapter.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "auth".
 */
export type CaseAuth = {
  [k: string]: unknown | undefined;
} & {
  login: CaseAuthPage;
  /**
   * D178: the backend's login submit limit (D26), as its test adapter configures it: after `maxAttempts` failed logins for one email within `decaySeconds`, every login of that email is refused until the window ends, a correct password included (`429` with `Retry-After` to a JSON client, `303` back to `login.url` with the message under `email` to an Inertia visit). A refused attempt does not count; a correct password clears the count. `check:cases` models it only in a case that declares it; cases without it stay under any limit (or lift it, D106).
   */
  loginThrottle?: {
    maxAttempts: number;
    decaySeconds: number;
  };
  password?: CaseAuthPage1;
  challenge: CaseAuthPage2;
  forgot?: CaseAuthPage3;
  register?: CaseAuthRegister;
  reset?: CaseAuthReset;
  settings?: CaseAuthPage4;
  /**
   * D138: the app offers remember-device on the challenge (D76 item 5). A valid TOTP code with `remember_device: true` sets the cookie `cookie` (expected `rememberDevice: "issued"`), a recovery code or a code without it sets none; a correct password with a token issued under the current credentials and not revoked (password reset, `disable`, `recovery-codes`) skips only the challenge. `maxDays` is the lifetime the test configuration sets, 30 at most. Not in phone cases.
   */
  rememberDevice?: {
    cookie: string;
    maxDays: number;
  };
  home: LocalHref6;
  /**
   * Lifetime of a challenge and of a pending setup; at most 15 minutes (D76 items 2, 3). A step exactly at the boundary is ambiguous and fails `check:cases`.
   */
  lifetimeSeconds: number;
  /**
   * Failed codes a challenge allows; the last one discards it (at most 5). The same cap applies to the confirms of a pending setup.
   */
  maxAttempts: number;
  throttle: CaseTwoFactorThrottle;
  /**
   * Endpoints and pages the enrollment guard lets through besides the settings (sign-out, the locale switch; D76 item 7). A step on one of them is not checked against the guard.
   */
  exempt?: LocalHref[];
  /**
   * D111: how the case's accounts are named. `email` (the default) or `phone` (D109): a phone case sends `values.phone` (`phone.schema.json`) in place of `values.email` on login, forgot and register, declares `codeLogin`, `code` and `codes`, and the actor carries a `phone`.
   */
  identifier?: "email" | "phone";
  codeLogin?: CaseAuthPage5;
  code?: CaseAuthPage6;
  codes?: CaseAuthCodes;
};
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref4 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint2 = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref5 = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref6 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint3 = string;
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "dashboardWidget".
 */
export type CaseDashboardWidget = CaseStatWidget | CaseTableWidget | CaseChartWidget;
/**
 * Ability required to receive the widget at all; without it the widget is absent.
 */
export type Ability1 = string;
/**
 * `count`: number of rows, a JSON integer. `sum`: exact decimal sum of `column` as money `{amount, currency}` at the canonical scale of `currency`. Both run inside the actor scope (`#/$defs/scope`) and over the rows matching every `where` condition.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "aggregate".
 */
export type CaseAggregate =
  | {
      fn: "count";
      where?: CaseCondition[];
    }
  | {
      fn: "sum";
      column: Name;
      currency: CurrencyCode;
      where?: CaseCondition[];
    };
/**
 * Same-origin absolute path under `/_xk/` for a lazily loaded widget (or a detail activity page, D99), without query or fragment. Segment-wise (`common.schema.json#/$defs/endpoint`): no `.` or `..` segment, no empty segment (`//`), no `%` at all (so no `%2e`, `%2f` or `%5c`), no `\`, no whitespace or control characters; the first segment is exactly `_xk` and the next one starts with `a-z` or `0-9`. A URL parser therefore cannot resolve it outside `/_xk/`. Transport: docs/dashboard.md, lazy widget transport. `GET` answers 200 with `#/$defs/tableWidgetResponse` (table widget), `#/$defs/statWidgetResponse` (lazy stat, D56), `#/$defs/chartWidgetResponse` (lazy chart, D78), `#/$defs/listWidgetResponse` or `#/$defs/progressWidgetResponse` (D119), or 403/404 with an empty body or `common.schema.json#/$defs/errorBody`.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "widgetUrl".
 */
export type WidgetUrl = Endpoint;
/**
 * Single model for buttons and actions (§2.3). `scope` says where it appears: `global` (toolbar), `row` (per row, visibility in `rows[].buttons`), `bulk` (runs on the server-side selection). `kind` says what it does: `link` navigates, `modal` opens a form, `action` posts to the server. `can.*` and visibility are UI hints; the server re-checks policy and scope for every row on every call (§6a.7, §8.3.2). A renderer MUST NOT show or run a command that does not validate against this schema for its scope; the whole command is dropped (D43). A command's `key` MUST be unique within its scope (`buttons.global`, `buttons.row` or `actions` separately); the same `key` MAY appear in more than one scope (D39; `check:schema` checks it on tables, detail pages and dashboards, D68, D100). D87: an `action` without a form (row, global, bulk with absent or empty `fields`) is confirmed by default; only `confirm: false` runs it in one click. D251: every command has an icon; an application-facing backend builder refuses a command without `icon`, while `icon` stays optional on the wire (older payloads and fixtures stay valid) and a renderer shows a stand-in where the icon is the whole button.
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
  href?: LocalHref7;
  target?: "_self" | "_blank";
  modal?: FormRef;
  confirm?: Confirm;
  /**
   * Parameters asked before a bulk action runs. No `group` or `repeater` (D121, D122).
   */
  fields?: (Field & {
    type?: {
      [k: string]: unknown | undefined;
    };
  })[];
  size?: GridSize;
  backgroundOnly?: boolean;
  /**
   * D82: progress is also pushed on the private channel `private-xk.run.{runId}` as event `xk.run.progress` with a `runProgress` payload. Polling stays the authority; a renderer without a realtime client only polls.
   */
  realtime?: boolean;
};
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref7 = string;
/**
 * Confirmation shown before a command runs or a confirmed `link` navigates. A string is the message. `""` still shows the dialog (title only; D43). D87: an `action` command that runs without a form (every row and global `action`, and a bulk `action` without `fields`) is confirmed by default: without `confirm` the renderer shows the default dialog (`ui.confirm.title`, `ui.confirm.run` with the command title); only `confirm: false` runs it in one click. `false` on a `link` or `modal` command means the same as no `confirm`. A renderer drops a command whose `confirm` is malformed rather than run it unconfirmed (D43). D96: a `table-data` row may reword it for that row (`rows[].confirms`), never remove or weaken it.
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
    }
  | false;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref8 = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref9 = string;
/**
 * The form payload the modal endpoint serves on load; a create form (no `model`) whose `id` and `endpoint` match the button.
 */
export type Form1 = FormBody & {
  [k: string]: unknown | undefined;
} & {
  kind?: "form";
  preset?: FormPreset;
  links?: AuthLinks;
  twoFactor?: TwoFactorState;
  providers?: AuthProviders;
  social?: SocialState;
  consent?: ConsentState;
  mcp?: McpState;
  sessions?: SessionsState;
};
/**
 * Column, field, filter or attribute name.
 */
export type Name1 = string;
/**
 * D157: page ability. An actor without it gets a bare `403` for the page and every activity call, after the `400` guard and before the record (D99 item 4). Without this key the case checks no page ability. Only with `activity`.
 */
export type Ability2 = string;
/**
 * D157: ability that shows the block; without it the page leaves the block out and a call to its `url` answers a bare `404` after the record check, like an unknown block.
 */
export type Ability3 = string;
/**
 * Ability that shows the widget and allows calls to its endpoint.
 */
export type Ability4 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name2 = string;
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "form".
 */
export type CaseForm = {
  id: Identifier;
  title?: string;
  endpoint: Endpoint;
  url?: LocalHref10;
  mode: "modal" | "page";
  save?: Ability5;
  /**
   * @minItems 1
   */
  fields: [CaseFormField, ...CaseFormField[]];
  throttle?: CaseThrottle;
  twin?: Endpoint5;
  /**
   * D160: every create save of this plain-JSON form (`POST {endpoint}` without a key) creates a secret shown once: a valid create by an actor with `save` answers `200` `saveResponse` with `status: "created"`, the next key and `secret` `{label, value}` with this `label`; the value is the only ignored pointer and is captured, so the runner scans every later header and body for it (D126). No query on the create; only blank required fields are modelled as `422`. `400` without `X-Xitekit`, a bare `403` without `save`, a `422` for a blank required field, updates and loads carry no `secret`. Not on a page form.
   */
  secret?: {
    label: string;
  };
};
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref10 = string;
/**
 * Ability required to save.
 */
export type Ability5 = string;
/**
 * Ability required to see the field; without it the field is absent.
 */
export type Ability6 = string;
/**
 * Ability required to edit; without it the field is `readonly: true`.
 */
export type Ability7 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name3 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name4 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name5 = string;
/**
 * D202: the ability to edit a child record. The `edit` ref is sent only to actors who hold it (beside `ability`), and its handle is refused (the `404` of D73 item 7, the `422` on a save) once the actor no longer holds it. With it the edit save `PUT {endpoint}/{key}` with a live `edit` handle answers `200` (`saveResponse` `updated` with the key and the new label).
 */
export type Ability8 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name6 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint4 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint5 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name7 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name8 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name9 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name10 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name11 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name12 = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref11 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint6 = string;
/**
 * Dotted attribute path: a name, or a relation path such as `brand.name`.
 */
export type Path1 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name13 = string;
/**
 * Registry of `text` formats. Server-formatted values arrive in `cell.text`/`cell.formatted`; client-side formats (`date`, `datetime`, `time`, `number`, `percent`, `id`, `boolean`, `money`, `phone`) may be re-rendered with Intl or libphonenumber from `cell.v`. `money` cells always carry `formatted`. D198: `cell.v` of `percent` is a safe integer or canonical decimal string in percent units (`12.5` is 12.5 %; may be negative), of `time` a wall-clock `HH:MM` or `HH:MM:SS` (24-hour, never converted between zones), of `boolean` `true` or `false`, of `email` the address (a renderer may link only addresses it deems plain), of `uuid` the lowercase 8-4-4-4-12 form (the server lowercases), of `id` a non-negative safe integer (a string key stays `plain`). D206: `cell.v` of `enum` is the stored value (a string or a safe integer) and `cell.text` its label, the server's display text; a renderer shows `text`, else `v`.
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
export type Ability9 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name14 = string;
/**
 * The filter's `default` (D36), sent in the table schema and applied by the server when a step's URL has no `filter[name]` parameter of any shape; a blank parameter clears it (D37).
 */
export type FilterValue =
  | ((string | boolean) | SafeInteger)
  | [(string | boolean) | SafeInteger, ...((string | boolean) | SafeInteger)[]]
  | FilterRange;
/**
 * Comma-separated `sort=` keys, e.g. `-createdAt,name`.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "sortExpression".
 */
export type SortExpression = string;
/**
 * Page sizes the table offers (`pagination.perPageOptions`). A `perPage` outside them (and other than `perPage`) falls back to `perPage` and is reported in `meta.ignored` as `not_allowed`; without them any `perPage` is ignored as `disabled` (D42).
 *
 * @minItems 1
 */
export type PerPageOptions = [number, ...number[]];
/**
 * File formats offered, in the order the renderer lists them.
 *
 * @minItems 1
 * @maxItems 2
 */
export type Formats = ["csv" | "xlsx"] | ["csv" | "xlsx", "csv" | "xlsx"];
/**
 * Column, field, filter or attribute name.
 */
export type Name15 = string;
/**
 * This interface was referenced by `CaseProtocol`'s JSON-Schema
 * via the `definition` "step".
 */
export type CaseProtocolStep = {
  [k: string]: unknown | undefined;
} & {
  /**
   * Id of the request step this entry answers.
   */
  id: string;
  /**
   * Expected HTTP status. A step with none of `body`, `bodyFile`, `schema`, `file` and `document` expects no body: 204, 302 and 303 empty, 400, 401, 403 and 404 empty or exactly `{message}`, 419 (only on a D225 `csrf` step) empty or exactly `{message}`, 429 exactly `{message}` (`docs/fixtures.md`).
   */
  status?:
    200 | 201 | 204 | 302 | 303 | 400 | 401 | 403 | 404 | 405 | 409 | 413 | 415 | 419 | 422 | 429;
  /**
   * D133: instead of `status`, the answer's status is any of these. Only on an `OPTIONS` step, which then pins no body. D163: also `[200, 403]` on a credentialed `POST` from a foreign `Origin` in `access/security-headers`, again without a body: the server may answer as usual or refuse the origin (a refusal by `Origin` is a bare `403`). D199: also `[200, 302, 303]` on a signed-in Inertia visit of a sign-in page in an `auth` case, without a body: the app may show the page or send the actor home. D214: also `[200, 206]` on a served `Range` `GET` of the media endpoint, with `file.range` and without `Content-Range` in `headers`: 200 is the whole file with no `Content-Range` (the Range ignored), 206 is bytes `start` to `end` with `Content-Range: bytes <start>-<end>/<size>`, size being the synthetic file's. D216: also `[200, 416]` on a served `Range` `GET` that starts at or past the end of the file, with that `file.range`: 200 is the whole file with no `Content-Range` (the Range ignored), 416 has no body, `Cache-Control: no-store` and `Content-Range: bytes * /<size>`, and of the step's `headers` only those two and a pinned-absent `Access-Control-Allow-Origin` apply to it. D218: a reversed `file.range` (`start` after `end`) is invalid and takes `[200, 416]` too; an `end` at or past the size with a `start` inside the file takes `[200, 206]`, 206 being bytes `start` to the last byte.
   *
   * @minItems 2
   */
  statusIn?: [
    200 | 204 | 302 | 303 | 206 | 400 | 416 | 403 | 404 | 405,
    200 | 204 | 302 | 303 | 206 | 400 | 416 | 403 | 404 | 405,
    ...(200 | 204 | 302 | 303 | 206 | 400 | 416 | 403 | 404 | 405)[],
  ];
  location?: LocalHref12;
  /**
   * D143: the `Location` of a `302` is a temporary storage URL. The runner parses it as an absolute URL without userinfo or fragment: its origin is `origin`, its path is exactly `path`, it carries `expiresParam` exactly once as Unix seconds after the step's case time and at most `maxSeconds` after it, and `dispositionParam` exactly once equal to `disposition` when that is given and not at all otherwise. No value of the request's own query occurs in it (the grant is never forwarded). The runner does not follow it. Not with `location`.
   */
  temporaryLocation?: {
    /**
     * D143: the storage origin the target starts with.
     */
    origin: string;
    /**
     * D143: the exact path of the target: `/<media table>/<id>/<name>` of the media the signed URL names.
     */
    path: string;
    expiresParam: Name16;
    /**
     * D143: the longest lifetime accepted: the smaller of `media.signed.redirect.maxSeconds` and the seconds left of the D134 URL at the step's case time.
     */
    maxSeconds: number;
    /**
     * D143: the query parameter holding the content-disposition override.
     */
    dispositionParam: string;
    /**
     * D143: the exact override value, `attachment; filename="<name>"`, for every type but the raster images of D130; absent for those.
     */
    disposition?: string;
  };
  /**
   * Expected response headers, by name (compared case-insensitively). Only the listed headers are compared: a string value must equal the header's value exactly, `null` means the header must be absent. `Location` is not listed here; it is `location`. `Retry-After` is whole seconds (`"60"`), computed against the case's frozen `clock`; a 429 to a rate-limited plain-JSON call carries it, the 303 to an Inertia visit must not (`"Retry-After": null`, D26, D47).
   */
  headers?: {
    [k: string]: string | null | undefined;
  };
  /**
   * D133: expected response headers whose value the server chooses within a rule: header name (compared case-insensitively) → a regular expression matched case-insensitively against the whole header value (repeated headers joined with `, `); a missing header fails. Rules use only the syntax common to ECMAScript (flags `iu`) and the Rust `regex` crate: no lookaround and no backreferences. A name is not listed in both `headers` and `headersLike`.
   */
  headersLike?: {
    [k: string]: string | undefined;
  };
  /**
   * D133: `strict`: the `Content-Security-Policy` header (repeated headers joined with `, `) passes the strict rule of `docs/fixtures.md` (vectors `fixtures/csp/strict`, `cspStrictProblems` in `scripts/lib.mjs`).
   */
  csp?: "strict";
  /**
   * D135: checked by `setCookiesStrictProblems` (vectors `fixtures/cookies/strict`) over the answer's `Set-Cookie` lines as the application sent them, one cookie per line, never joined: every cookie, cleared ones included, has `Secure`, `SameSite=Lax` or `SameSite=Strict`, `Path=/` and no `Domain` (every occurrence of an attribute counts, names in any case), and `HttpOnly` unless its name is exactly `XSRF-TOKEN`; at least one is a live session cookie (`HttpOnly`, not `XSRF-TOKEN`, a value with one pair of surrounding quotes stripped, not cleared: every `Max-Age` a positive integer and every `Expires` an HTTP-date in GMT after the step's case time, `clock` plus `at`; anything unparseable clears). Required on every sign-in step of an `auth` case (a correct password, a valid code). In a case with `auth.rememberDevice` that cookie never counts as the live session cookie (D138).
   */
  setCookies?: "strict";
  /**
   * D138: checked by `rememberDeviceProblems` (vectors `fixtures/cookies/remember-device`) over the answer's `Set-Cookie` lines with the case's `auth.rememberDevice` and the step's case time. `issued`: exactly one live line named `auth.rememberDevice.cookie` (others of that name only clear it), persistent for at most `maxDays` (every `Max-Age`, and every `Expires` with 60 s of slack), a value of 22 or more cookie octets, `Secure`, `HttpOnly`, `SameSite=Lax` or `Strict`, `Path=/`, no `Domain`; `none`: every line of that name is an unambiguous clear (an empty value, `Max-Age` 0 or less, or a valid `Expires` in the past). Required on every challenge submit of a case with `auth.rememberDevice` and only there. In such a case the runner keeps the last issued remember-device cookie in its jar until the case ends, ignoring its expiry and every line that clears it (a stolen copy), so revocation and expiry are the server's.
   */
  rememberDevice?: "issued" | "none";
  /**
   * D133: the body is an HTML document (a full page load) that the runner does not compare. Only on a `200` `GET` step without `body`, `bodyFile` or `schema`.
   */
  document?: true;
  /**
   * Schema of the body, relative to `schema/`, e.g. `reveal.schema.json` or `command.schema.json#/$defs/runStarted`.
   */
  schema?: string;
  /**
   * Expected body, compared as canonical JSON. Absent (and no `bodyFile`): no body, or the `{message}` error shape for 400, 401, 403 and 404; exactly that shape for 429.
   */
  body?: {
    [k: string]: unknown | undefined;
  };
  /**
   * Body stored in a sibling file such as `expected.admin.rows.json` or, when an actor has several, `expected.admin.<step>.rows.json`.
   */
  bodyFile?: string;
  /**
   * JSON pointers removed from the actual and the expected body before the byte-for-byte comparison of canonical JSON. Every pointer must exist in the actual body.
   */
  ignore?: string[];
  /**
   * JSON pointers that must exist in the body of a 200 step that names only `schema` (no `body`): the content is the backend's own, and only these keys are pinned, e.g. `/props/errors/email` (D91).
   *
   * @minItems 1
   */
  has?: [string, ...string[]];
  /**
   * D133: JSON pointer → the exact JSON value the body holds there, on a schema-only `200` page step (like `has`), e.g. `{"/encryptHistory": true}`.
   */
  bodyValues?: {};
  /**
   * D177: the page's own title on a schema-only `200` page step. Each of `props.xk.head.title`, the title of the last entry of `props.xk.page.breadcrumbs`, of `props.schema.breadcrumbs` (table and detail payloads), of `props.schema.page.breadcrumbs` (forms) and `props.schema.title` that is non-empty after the cleaning of D125 item 2 must equal this value, itself a cleaned title; a page with none of them conforms, since its document title is then the dictionary title. The application name is not compared.
   */
  pageTitle?: string;
  /**
   * D130: the body is the synthetic file of `kind` (`docs/fixtures.md`, D126), byte for byte, as the test adapter stored it from the seed. Only on a `200` step without `body`, `bodyFile` or `schema`; D214: with `range`, only on a step with `statusIn` `[200, 206]`, and the body is the whole file on 200 or that part of it on 206; D216: or `[200, 416]` for a range that starts past the end of the file (200 the whole file, 416 no body).
   */
  file?: {
    /**
     * The synthetic file the answer body must equal byte for byte (D130).
     */
    kind: "text" | "png" | "svg-script" | "html";
    /**
     * D214: the byte range the step's `Range` header asks for: a 206 body is bytes `start` to `end` (both included, counted from 0) of the synthetic file, a 200 body the whole file. D216: a `start` at or past the file's size is unsatisfiable: the step has `statusIn` `[200, 416]`. D218: so is a `start` after `end` (invalid); an `end` at or past the size ends the part at the file's last byte.
     */
    range?: {
      /**
       * The first byte of the range, counted from 0.
       */
      start: number;
      /**
       * The last byte of the range, included.
       */
      end: number;
    };
  };
  /**
   * D245: the body is a table export file, parsed by the runner and compared cell by cell with `rows` (the header row first). `csv`: the body starts with the UTF-8 BOM, every record (the last included) ends with CRLF, fields are split by the table's `export.delimiter` (`,` by default) and unquoted as RFC 4180 says; each cell is the field's text. `xlsx`: a ZIP package with exactly one worksheet; the rows of that sheet, each cell `{s}` for a string cell (shared or inline string), `{n}` for a number cell with its value as a decimal string (compared exactly as a decimal), `null` for an empty or absent cell up to the row's last non-empty one; `_xHHHH_` escapes are decoded; a formula (`<f>`), a formula-string cell (`t="str"`), a `definedName`, an external link part, a hyperlink relationship with `TargetMode="External"`, a data validation or conditional format, or a part that is not XML anywhere in the package fails the step. Only on a `200` step without `body`, `bodyFile`, `schema`, `file` or `document`. The leak scan reads the decoded CSV text and the text of every XML part of the XLSX package, document properties included.
   */
  export?: {
    /**
     * The file format the runner parses the answer as (D245 item 5).
     */
    format: "csv" | "xlsx";
    /**
     * Every row of the file in order, the header row first; CSV cells are the decoded field strings, XLSX cells are `{s}` (a shared or inline string), `{n}` (a number, plain decimal) or `null` (an empty cell).
     *
     * @minItems 1
     */
    rows: [
      (
        | string
        | null
        | {
            /**
             * An XLSX string cell: the text the runner reads from the shared or inline string.
             */
            s: string;
          }
        | {
            /**
             * The number as a plain decimal string (`-12.5`, `1200`), compared by value.
             */
            n: string;
          }
      )[],
      ...(
        | string
        | null
        | {
            /**
             * An XLSX string cell: the text the runner reads from the shared or inline string.
             */
            s: string;
          }
        | {
            /**
             * The number as a plain decimal string (`-12.5`, `1200`), compared by value.
             */
            n: string;
          }
      )[][],
    ];
  };
  /**
   * D126: values this actor's answer issues, kept for later steps of the same actor (`{{name}}` in `case-request`); the answer to an `as` step issues them to the other actor and keeps them for the running actor's later steps (D151): a JSON pointer into the body (`/token`), or `header:<Name>` (exactly one such header; a missing or repeated one fails the step). The value must exist and be a string or a safe integer; one used in a header must be visible ASCII. A missing value fails the step. A body pointer needs a pinned `body` or `bodyFile` (where it resolves to a string or safe integer listed in `ignore`) or a `schema`. The runner treats every captured value as a leak value in the running actor's later answers, but those `reissue` names.
   */
  capture?: {
    [k: string]: string | undefined;
  };
  /**
   * D246: names of this step's `capture` that hold the id of a record the running actor owns and the server answers again on its later steps (a saved view's `/view/id`): they fill placeholders like any capture but are no leak values of the running actor's later answers. Only on a step the running actor sends (no `as`).
   *
   * @minItems 1
   */
  reissue?: [string, ...string[]];
};
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref12 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name16 = string;
/**
 * This interface was referenced by `CaseRequest`'s JSON-Schema
 * via the `definition` "step".
 */
export type CaseRequestStep = {
  [k: string]: unknown | undefined;
} & {
  /**
   * Step id, unique in the file. The expected protocol file of every actor has a step with the same id at the same position.
   */
  id: string;
  /**
   * HTTP method. `OPTIONS` is a preflight: no body, only its `headers`, no cookie and no CSRF token (D126). D164: `HEAD` only on media steps (the media endpoint and signed media URLs), whose answer pins the `GET` headers and no body.
   */
  method: "GET" | "POST" | "PUT" | "DELETE" | "OPTIONS" | "HEAD";
  /**
   * Path and query. Brackets in Spatie-style keys are written literally for readability; clients may percent-encode them. D126: may hold placeholders `{{name}}` (`vars`), inserted as `encodeURIComponent(value)`; or be exactly one placeholder, inserted raw, whose value must be a `localHref` outside `/_xk/` (a captured page, media or mail link), else the step fails. Default headers are chosen from the substituted URL.
   */
  url: string;
  /**
   * Request headers, by name (compared case-insensitively). Without `headers`, a runner sends the session cookie plus, on a step whose `url` is under `/_xk/` (a plain-JSON call), `Accept: application/json` and `X-Xitekit: 1` (D24); on a page URL a runner MUST send a `GET` of the case's `table.url` as the plain-JSON table data call (`Accept: application/json`, `X-Xitekit: 1`; an in-process runner gives it the plain-JSON class) and a `GET` of any other page URL (`dashboard.url`) as an Inertia visit (`X-Inertia: true`, `X-Inertia-Version`), never as a bare document request (D48). With `headers`, the runner sends exactly these (plus the session cookie, and `X-Inertia-Version` with the backend's current asset version on an Inertia `GET`, D30; for a backend without a versioned build the version is `""`, and an absent header is a match, D53): Inertia visits set `X-Inertia: true` (and never get `X-Xitekit` added), and a step under `/_xk/` that sets headers without `X-Xitekit: 1` tests the rejection and expects 400 (`check:cases` enforces this). A server classifies a request as an Inertia visit (`X-Inertia: true`), else a plain-JSON client (`X-Xitekit: 1`), else a document request (D48); an Inertia visit of the table page sets `X-Inertia: true`. D126: an `OPTIONS` step sends exactly its `headers` (which it must have, with `Origin`) and no cookie and no default header. The runner always adds the body's `Content-Type` (`application/json`, or `multipart/form-data` with its boundary) and the session's CSRF token. Header values may hold placeholders `{{name}}` (`vars`), such as `X-Xitekit-Parent: {{handle}}`; a preflight is an `OPTIONS` step with `Origin` and `Access-Control-Request-Method` headers.
   */
  headers?: {
    [k: string]: string | undefined;
  };
  /**
   * Request body, sent as JSON. D126: string values may hold placeholders `{{name}}` (`vars`); a string that is exactly one placeholder takes the captured value with its JSON type (a key captured as a number is sent as a number). Not with `multipart`; an `OPTIONS` step has no body.
   */
  body?: {
    [k: string]: unknown | undefined;
  };
  /**
   * Seconds after the case `clock` at which the step runs; the server clock stands still in between. Never smaller than the previous step's `at`; absent means the previous step's time (0 on the first step). Outside `subject: "auth"` only in cases with `media.signed` (D134), `detail.cursorMinutes`, `palette.cursorMinutes` or `idleSession` (D161).
   */
  at?: number;
  as?: Name17;
  becomes?: Name18;
  /**
   * Before this step the runner ends the browser session: it drops every cookie without `Expires` or `Max-Age` and keeps the persistent ones (a remember-me or remember-device cookie). Tests that no persistent cookie signs an actor in who never passed the second factor (D76 item 2). D126: outside `subject: "auth"` the runner drops every cookie (persistent ones too), leaves the old server session alive (not logged out), and signs the same actor in again through its test adapter, so the next steps run in a new login session of the same actor (tests binding to the login session: upload tokens, handles, cursors). Captured values survive a restart.
   */
  restart?: true;
  /**
   * D162: in a case with `signOut`, the step names the sign-out step of the current login session and is sent with the cookies as they stood just before it (the signed-out session's), discarding the answer's `Set-Cookie`; it must be refused (never `2xx`). D135, `subject: "auth"` cases only: the runner sends this step with the cookies as they stood just before the sign-in step named here (the step that signed the actor in, who is still signed in on that session), discards the answer's `Set-Cookie` (neither jar changes) and goes on with the current cookies; it fails the step if that snapshot holds no cookie. A visit of the home page with them must be signed out (the redirect to the login page), which shows the session id changed at sign-in (no session fixation). D173, also in `auth` cases: on a plain-JSON submit of `auth.challenge.endpoint` after the challenge's cap, the step names an earlier submit on it sent while it lived, below the cap, and is sent with the cookies as they stood just before that submit (a replayed client-side session), discarding the answer's `Set-Cookie` as above; it sends a code that would be valid on a live challenge, and the challenge stays dead.
   */
  jarFrom?: string;
  /**
   * D172, `subject: "auth"` cases with `auth.rememberDevice`: this step, a login submit with the running actor's correct password while the actor has two-factor (its own token may be valid or not), is sent with the remember-device cookie issued to the named other actor of `actor.json` (not in `case.json` `actors`) in place of the running actor's for this step only. Just before the step, at the current case time, the runner earns that cookie in a separate cookie jar of the other actor: a JSON `auth.login` with its password, then the challenge with the RFC 6238 code of its `twoFactor.secret` (offset 0) and `remember_device: true`; it fails the step unless that challenge answers 200 with the redirect to `auth.home` and issues the cookie. Then, still before the step, it signs the other actor in once more from a fresh jar holding only that cookie, and fails the step unless its correct password alone skips the challenge (200 with the redirect to `auth.home`), so the token works for its owner when presented and the actor binding is the only cause. Neither sign-in of the other actor is a case step: their answers are not compared or scanned, and their cookies never reach the running actor's jar. Only on a login submit, without `sameAs` or `account`.
   */
  deviceOf?: string;
  /**
   * D172, `subject: "auth"` email cases with `auth.rememberDevice`: before this step, after its `restart` and before its request, the runner changes the running actor's account through the test adapter by the application's own path for that change, writing the account and token stores as that path does in production: `password` sets the new password `password` as a password change that proved the actor does (the actor's other login sessions may end; remembered devices are revoked); `other-sessions` ends the actor's other login sessions as "log out other sessions" does (remembered devices are revoked). The step is a login submit with `restart` in an email case without mail, after a sign-in without remember-me, for an actor with two-factor (so no login session of the case is the one the change keeps), without `deviceOf` or `sameAs`; it uses the new password from then on, which joins the automatic leak values of the case. The runner keeps the remember-device cookie, as D138 item 3 does. `check:cases` counts the revocation only for a token that skipped the challenge from two new browser sessions just before the change and is still inside its lifetime.
   */
  account?: {
    /**
     * `password` (a password change) or `other-sessions` ("log out other sessions").
     */
    change: "password" | "other-sessions";
    /**
     * The new password, with `change: "password"` only.
     */
    password?: string;
  };
  /**
   * D134: the runner alters the substituted signed URL (its grant is in the query) before sending it, working on the raw query text (not percent-decoded; a parameter without `=` has an empty value; parameters are joined with `&`). `values`: the step is sent once per query parameter, with the first character of that parameter's value changed (a digit to the next digit, 9 to 0; a letter to the next letter of the same case, z to a; anything else, or an empty value, to `0`); `truncate`: the last character is dropped; `append`: `&x=1` is added; `repeat`: the step is sent three times per query parameter: with a changed copy of it (changed as for `values`) added at the end, with that copy put before the original, and with an exact copy added at the end. Every request of the step must get the expected answer. One of `tamper`, `queryFrom` and `anonymous` per step, only on a step whose `url` is exactly one placeholder, in a case with `media.signed`.
   */
  tamper?: "values" | "truncate" | "append" | "repeat";
  /**
   * D134: the runner sends the path of the substituted URL with the query of the placeholder named here (another media's signed URL), so a signature that does not cover the path is caught. Only on a step whose `url` is exactly one placeholder, in a case with `media.signed`.
   */
  queryFrom?: string;
  /**
   * D134: the runner sends this step without any cookie (a URL that leaked from a log, history or proxy), and the login session stays as it was for the next steps. Only on a step whose `url` is exactly one placeholder, in a case with `media.signed`. D164: also on a media step of a `subject: "media"` case, which then answers the same bare `404` as an unknown id. D169: also on exactly one plain-JSON `POST` under `/_xk/` of `access/security-headers`, which answers a bare `401`. An `anonymous` step carries no CSRF token either (a token without a cookie is D225's `csrf`).
   */
  anonymous?: true;
  factor?: CaseFactor;
  /**
   * D196, `subject: "auth"` cases: this step is a plain Inertia visit (headers exactly `{"X-Inertia": "true"}`, answered 200) of the two-factor challenge page and names an earlier plain Inertia visit of the login page made as a guest before any submit; both expected steps pin `has: ["/props/xk/head"]`. Besides comparing each answer with its expected step, the runner compares the two actual answers' `props.xk.head` with `title` left out: every other key equal. Any difference, or a key on one side only, is a failure: the challenge page's head is the sign-in pages' own, never built for the account.
   */
  headAs?: string;
  /**
   * D106, `subject: "auth"` cases, (D175) `subject: "detail"` cases, where a call of an unknown activity block names an earlier call of a known block of the same record with the same query, both answered `404` (a block that became unseen), compared like D156 twins, and (D156) `subject: "notifications"` cases, where a read of an unknown notification id names an earlier read of another actor's id one twin per read, and the runner compares the two actual answers' status, headers as D159 defines (except `Date` and `Set-Cookie`; `X-Request-Id` and `X-Trace-Id` fresh values of one shape; CSP and CSP Report-Only nonces of the same length read as `'nonce'`), `twinCookieNames` of the `Set-Cookie` lines (D174) and body bytes; no limits are lifted. In `auth` cases: this step is the unknown-account twin of the earlier step named here, a `POST` submit of `auth.login`, `auth.forgot`, `auth.register` (D107) or `auth.reset` or the Inertia visit that follows one. A twin submit has the same method, URL and headers and a body that differs only in `values.email`; a twin visit opens the same redirect. Outside a device pair, both run in the same guest session, which the runner keeps (cookies, CSRF token); the test adapter lifts the D26 submit limits for the case (not a per-account resend limit, which must answer like a success), and a run whose limits cannot be lifted fails. Besides comparing each answer with its expected step, the runner compares the two actual answers with each other after replacing, in the unknown twin's answer, every string exactly equal to its email (for a visit, the email of the submit before it) by the known email, case-sensitively: for submits the status, `Location` and whole body; for visits the status, `component`, `url`, `props.errors`, `props.schema`, `props.xk.head` (D174; absent on both sides counts as equal) and `props.xk.notify` without toast `id`s. For submits and visits alike it also compares `twinCookieNames` of the two answers' `Set-Cookie` lines (D174, vectors `fixtures/cookies/twin-names`): each line's name, followed by `; cleared` when the line clears its cookie, sorted, duplicates kept. On pair visits it also checks that `props.errors` is exactly `{email: <catalog text>}` after a login or reset pair and `props.xk.notify` exactly one `success` toast with the `auth.forgot.sent` text after a forgot pair (`auth.register.sent` after an accepted sign-up pair; `{password: <catalog text>}` errors after a refused one). Other headers and the other `Set-Cookie` attributes and values are not compared. Any difference is an account-enumeration failure. D172, a device pair in an `auth` case with `auth.rememberDevice`: a wrong-password `auth.login` submit of the actor's own email sent while a remember-device token is in the jar (valid, or revoked) names an earlier submit with the same method, URL, headers and body sent before any token was issued, in the session the case had then; neither carries `at`, `restart`, `factor`, `deviceOf`, `account` or `jarFrom`. The runner compares the two answers' status, `Location`, whole body unchanged (no email to replace) and `twinCookieNames` of their `Set-Cookie` lines (D174); the limits are lifted as for any `sameAs` in an `auth` case, for the whole case. D187: in a reset pair the known twin may instead name an email with an unfinished sign-up earlier in the case (any non-empty token).
   */
  sameAs?: string;
  multipart?: CaseMultipart;
  /**
   * D225: the runner sends this step with the session's cookies but without a valid CSRF token, as a cross-site forgery would: `Sec-Fetch-Site: cross-site`, no `Origin`, and either no token at all (`absent`) or the token `xitekit-wrong-csrf-token` in both `X-XSRF-TOKEN` and `X-CSRF-TOKEN` (`wrong`). The runner takes the answer's cookies as on any step; the server keeps the login session, which the same request with its token proves later. The step has only `id`, `method`, `url`, `body` and `csrf`; signed in, and on the login, it follows a step of the running actor's own session (another guest submit may be the first step: a guest without any cookie is refused alike). The next step that is not a `csrf` step is the same request with its token, served, or (D229, in `access/form-readonly`) refused by the save ability with `403` for an actor who may not save; a forged sign-out (D230) is the exception below. Only on a plain-JSON `POST` under `/_xk/` of `access/security-headers` while signed in, on the `auth.login.endpoint` submit of `access/two-factor-challenge` before the first sign-in and its `auth.challenge.endpoint` submit while the challenge is open, (D226) on the `auth.register.endpoint` and `auth.reset.endpoint` submits of `access/sign-up-link`, and (D227) on the `auth.forgot.endpoint` submit of `access/account-enumeration` and the `auth.forgot.endpoint`, `auth.codeLogin.endpoint`, (D231) `auth.code.endpoint` and (D232) `auth.reset.endpoint` submits of `access/phone-enumeration` (the code submits right after the actor's own code request, the code login's or the forgot submit's; their control sends a wrong code on purpose and is refused with `422`, past the token, which does not prove the pending code was kept); (D229) on the form save `PUT` of `access/form-readonly`, a case signed in throughout; (D230) on the sign-out of `access/security-headers` (a `POST` to exactly `signOut.endpoint` without a body, sent as an Inertia request, while signed in, answered without `Clear-Site-Data`; its control is a later step of the same login session served while its `jarFrom` twin after the real sign-out is refused, and the real sign-out with its token answering `303`); the expected answer is `419` without a body pin (empty or exactly `{message}`).
   */
  csrf?: "absent" | "wrong";
};
/**
 * Column, field, filter or attribute name.
 */
export type Name17 = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name18 = string;
/**
 * What the second-factor value of the step body is (`values.code`, or `values.recovery_code`), so `check:cases` can verify it against the actor's `twoFactor` and the step time: `totp` with `offset` is the RFC 6238 code (HMAC-SHA1, 6 digits, 30-second steps) of the step `floor(time / 30) + offset`; `recovery` is the actor's recovery code at `index`; `wrong` is a code that is none of these. Runners send the body as written and ignore this key, except a `totp` with `uri` (D155), whose `TOTP` marker they replace with the code of the captured secret.
 */
export type CaseFactor =
  | {
      /**
       * `totp`: the body carries the RFC 6238 code of the actor at step `floor(time / 30) + offset`, or, with `uri`, the marker `TOTP` that the runner replaces with the code of a server-generated secret (D155).
       */
      type: "totp";
      /**
       * Offset in 30-second steps from the step time, -10 to 10.
       */
      offset: number;
      uri?: Name19;
    }
  | {
      /**
       * `recovery`: the body carries the actor's recovery code at `index`.
       */
      type: "recovery";
      /**
       * Zero-based index into the actor's `twoFactor.recoveryCodes`.
       */
      index: number;
    }
  | {
      /**
       * `wrong`: the body carries a code that is neither a valid TOTP code nor a recovery code of the actor.
       */
      type: "wrong";
    };
/**
 * Column, field, filter or attribute name.
 */
export type Name19 = string;
/**
 * Manifest `case.json` of a conformance case (§7, docs/fixtures.md). `scenario` cases run requests per actor against `seed.sql` and `input.json`; `search` cases assert the set of matching ids; `money`, `phone` and `mask` cases are codec vectors; `widgetQuery` cases are the D72 mapping between the page URL and the query of a lazy table widget; `documentTitle` cases are the D125 title chain. `cspStrict` cases are D133 vectors of the strict Content-Security-Policy rule. `cookieStrict` cases are D135 vectors of the strict `Set-Cookie` rule. `cookieRememberDevice` cases are D138 vectors of the remember-device cookie rule. `cookieTwinNames` cases are D174 vectors of the cookie names a `sameAs` pair compares. `exportCell` and `exportFilename` cases are D245 vectors of the CSV formula guard and the export file name. `sort` cases are D247 vectors of NULL placement and the key tie-breaker, run on SQLite. `devSchema`, `devDocsPage` and `devDocsSearch` cases are D248 vectors of the development MCP server's redaction, docs index and docs search. `changeLogSecret` cases are D249 vectors of the attribute names that are secret by name.
 */
export type ConformanceCase =
  | ScenarioCase
  | SearchCase
  | MoneyCase
  | PhoneCase
  | WidgetQueryCase
  | MaskCase
  | DocumentTitleCase
  | CspStrictCase
  | CookieStrictCase
  | CookieRememberDeviceCase
  | CookieTwinNamesCase
  | ExportCellCase
  | ExportFilenameCase
  | SortCase
  | DevSchemaCase
  | DevDocsPageCase
  | DevDocsSearchCase
  | ChangeLogSecretCase;
/**
 * Files next to the manifest: `input.json`, `seed.sql`, `actor.json`, `request.json`, and per actor `expected.<actor>.protocol.json` plus optional `expected.<actor>.schema.json` and `expected.<actor>.rows.json`. A `dashboard` subject declares `dashboard` in `input.json`; its expected schema files are `kind: "dashboard"`. An `auth` subject declares `auth` in `input.json` and runs one actor with credentials (D76). A `changeLog` subject declares `changeLog` in `input.json` (D249).
 */
export type ScenarioCase = CaseHead & {
  kind?: "scenario";
  /**
   * What `input.json` declares and which oracle `check:cases` applies (`docs/fixtures.md`).
   */
  subject:
    | "table"
    | "form"
    | "dashboard"
    | "auth"
    | "notifications"
    | "palette"
    | "detail"
    | "media"
    | "changeLog";
  /**
   * Actors the case runs, by their names in `actor.json`, in order; each has `expected.<actor>.protocol.json`.
   *
   * @minItems 1
   */
  actors: [Name, ...Name[]];
  clock: Instant6;
  /**
   * Values that must not occur anywhere the listed actors can read: expected schema, rows and step bodies here, and the actual response bodies (error bodies included) when a runner executes the case. A value is matched as a substring; a value with at least 7 digits (more than any mask `keep`) is also matched on digits only, so formatted forms such as `+380 50 123 4567` or `050 123 4567` count as leaks.
   */
  leaks?: {
    /**
     * Actors that must never receive these values.
     *
     * @minItems 1
     */
    actors: [Name, ...Name[]];
    /**
     * Strings that must not appear in anything these actors receive: bodies, decoded JSON, `location` and other headers. Matched as substrings and, with 7 or more digits, also on digits alone.
     *
     * @minItems 1
     */
    values: [string, ...string[]];
    /**
     * Why the values must not reach these actors, for readers.
     */
    reason: string;
    /**
     * Step ids whose answers the leak covers; absent means every step. Lets a sign-in case keep the account out of the guest steps while its signed-in pages show the user (D91).
     *
     * @minItems 1
     */
    steps?: [string, ...string[]];
  }[];
  /**
   * How the session starts: `actor` (default) signed in as the actor, `guest` signed out, so the steps sign in themselves with the actor's credentials (`subject: "auth"`, D76).
   */
  session?: "actor" | "guest";
};
/**
 * Contract generation marker `$v` (D98). It is `1` in every 0.x version and in every 1.x release, including those with breaking changes before 1.0.0 (which `SPEC_VERSION` and the CHANGELOG's breaking mark track). It changes only together with a major `SPEC_VERSION` from 2.0.0 on, and only if that major changes the shape of the payloads that carry `$v`; then the new value gets its own fixture branch. A payload with another value does not validate against this version.
 */
export type SchemaVersion2 = 1;
/**
 * Publication date of the ISO 4217 List One the minor units come from.
 */
export type Date = string;
/**
 * UTC RFC 3339 instant with second precision, uppercase T and Z (docs/canonical-json.md).
 */
export type Instant6 = string;
/**
 * Builds the table from `input`, loads `seed`, applies the actor scope, filters and search from `url` in one SELECT, and compares the matching primary keys with `expected_ids` as a set.
 */
export type SearchCase = CaseHead & {
  kind?: "search";
  seed: RelativeFile;
  input: RelativeFile;
  actors?: RelativeFile;
  actor?: Name20;
  spec: SearchSpec1;
  /**
   * The table request URL with its search query.
   */
  url: string;
  /**
   * Matching primary keys as a set, written in ascending order.
   */
  expected_ids: Key[];
  /**
   * The `meta.ignored` entries the answer must carry.
   */
  expected_ignored?: IgnoredParam[];
};
/**
 * Path relative to the case directory.
 */
export type RelativeFile = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name20 = string;
/**
 * Search declaration of a table or async select (§8.14). The built-in driver is plain SQL in the same SELECT as scope and filters, and the matching rules below (tokens, LIKE, escaping, case) are its rules; with `driver: "engine"` (D124) matching and rank are the engine's while term cleaning stays the server's; the driver never bypasses scope or masks. Masked columns must not appear in any list here; hidden columns drop out of every list for the actor that cannot see them. There is no `contains` mode. Matching is case-insensitive for every letter: Unicode default case mapping, locale-independent (LOWER on both sides, not ASCII-only; see docs/decisions.md for the SQLite, PostgreSQL and MySQL requirements). A term is never a 422: each control character (U+0000–U+001F, U+007F–U+009F) is first replaced with a space; servers SHOULD bound a term's length (255 characters recommended, longer is cut; D41). Terms are trimmed of Unicode White_Space, split into tokens on runs of White_Space (U+0009–U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000; not U+FEFF), and measured in Unicode code points. `search=` uses `fields`, `exact` and `relations`; each `search[key]=` runs the same pipeline on that one key (LIKE for a field or relation field, `=` for an `exact` key) and is joined with AND. Every LIKE, in every mode, is `LIKE ? ESCAPE '\'`. Outside strict mode `%`, `_` and `\` in a term are escaped and literal. With `enabled: false` every `search=`, `search[key]=` and `strict=` is ignored with reason `disabled`.
 */
export type SearchSpec1 = {
  [k: string]: unknown | undefined;
} & {
  /**
   * `false` switches search off: `search=`, `search[key]=` and `strict=` are ignored and reported with reason `disabled`.
   */
  enabled: boolean;
  /**
   * D124: `sql` (default) runs search in the same SELECT as scope and filters. `engine` uses an external full-text engine the server chooses (the contract names none): hybrid mode over `fields` and `relations` only, so no `exact`, `allowlist`, `keyExact`, `normalize`, `strategy`, `strictToggle` or mode other than `hybrid`. The engine only proposes candidate keys and a rank; the server re-reads them through SQL with the actor's scope and the applied filters, so the engine never widens what the actor sees.
   */
  driver?: "sql" | "engine";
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
   * D247: `true` also folds accents of Latin letters on both sides (`é` matches `e`, `Ö` matches `o`): each character is decomposed (NFD), combining marks (General_Category Mn) that follow a Latin base letter are removed, and the rest is recomposed (NFC), after the case folding of Q9. Marks after a non-Latin base are kept, so Cyrillic `й Й ї Ї ё Ё ў Ў` never fold to `и`, `і`, `е` or `у`, and letters without a canonical decomposition (`ø`, `ł`, `đ`, `ß`, `æ`) stay as they are. Default `false`: accents count, as Q9 says. Applies to every LIKE and `=` the SearchSpec runs, never to normalizer output (`digits`, `alnum_upper`) or `keyExact`; vectors `fixtures/search/fold/*`.
   */
  foldAccents?: boolean;
  /**
   * Per-field match strategy for hybrid tokens. `like` (default) is `%term%`; `prefix` is `term%`; `full_text` uses the engine full-text index on mysql, mariadb and pgsql and falls back to `like` on sqlite. Keys must be declared fields.
   */
  strategy?: {
    [k: string]: "like" | "prefix" | "full_text" | undefined;
  };
};
export type MoneyCase = CaseHead & {
  kind?: "money";
  /**
   * Money codec vectors: each names an `op`, its `input` and the `expected` result or `error`.
   *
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
      /**
       * The codec operation the vector exercises.
       */
      op: "canonicalize";
      /**
       * What the vector shows, for readers.
       */
      note?: string;
      /**
       * Arguments of the operation.
       */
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
        money: Money1;
        by: number;
      };
      expected: Money1;
    }
  | {
      op: "convert";
      note?: string;
      input: {
        money: Money1;
        rate: DecimalAmount;
        to: CurrencyCode;
      };
      expected: Money1;
    }
  | {
      op: "format";
      note?: string;
      input: {
        money: Money1;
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
/**
 * The error the operation must raise instead of a result.
 */
export type MoneyError = "invalid_amount" | "invalid_currency" | "scale_exceeds_precision";
export type PhoneCase = CaseHead & {
  kind?: "phone";
  /**
   * @minItems 1
   */
  vectors: [PhoneVector, ...PhoneVector[]];
};
/**
 * `parse`: user input plus the field's default region (`input.country`) → wire value and display strings (libphonenumber metadata), or an error. `value.country` is the region of the parsed number, not `input.country`. Errors, checked in this order: `not_a_number` (nothing parseable), `non_geographic` (calling code +800, +808, +870, +878, +881, +882, +883, +888 or +979: no region; rejected unless `input.nonGeographic`, D114, which yields `country: null`), `invalid_number` (possible but not valid for its region or, for a non-geographic number, its calling code).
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
    /**
     * D114: the field option `nonGeographic`.
     */
    nonGeographic?: boolean;
  };
  expected?: {
    value: Phone1;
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
      /**
       * D114: the field option `nonGeographic`.
       */
      nonGeographic?: boolean;
    };
    expected?: {
      value: Phone1;
      international: string;
      national: string;
      uri: string;
    };
    error?: "not_a_number" | "non_geographic" | "invalid_number";
  };
/**
 * Phone wire value (§8.13). `number` is E.164. `country` is ISO 3166-1 alpha-2 of the region the number itself belongs to, derived from the number (libphonenumber metadata), not the default region the user typed it in: `+1 202 555 0143` entered on a UA form is `US`. The default region for national input is a field option (`field.schema.json#/$defs/phone` `country`). A non-geographic number (calling codes +800, +808, +870, +878, +881, +882, +883, +888, +979) has no region: its `country` is null, and a field accepts it only with `nonGeographic: true` (D114). Display strings are computed from these two keys.
 */
export type Phone1 = GeographicPhone | NonGeographicPhone;
/**
 * D72 vectors. `read`: the page query and a lazy table widget (`id`, `features`) give the query the renderer sends on the widget's `url`. `write`: the page query and the widget's current state (bare pairs) give the new page query. `serialize`: the page query as the serialized query string (D74).
 */
export type WidgetQueryCase = CaseHead & {
  kind?: "widgetQuery";
  /**
   * @minItems 1
   */
  vectors: [WidgetQueryVector, ...WidgetQueryVector[]];
};
/**
 * `read` and `write` expect pairs; `serialize` expects the query string (without `?`) that the WHATWG `application/x-www-form-urlencoded` serializer (`URLSearchParams.toString()`) writes for `input.page`, so a key or value holding `&`, `=`, `#`, `%`, `+` or a space never injects or splits a parameter (D74).
 */
export type WidgetQueryVector = {
  op: "read" | "write" | "serialize";
  note?: string;
  input: {
    widget: Identifier;
    features: TableWidgetFeatures;
    page: QueryPairs;
    state?: QueryPairs;
  };
  expected: QueryPairs | string;
} & {
  op: "read" | "write" | "serialize";
  note?: string;
  input: {
    widget: Identifier;
    features: TableWidgetFeatures;
    page: QueryPairs;
    state?: QueryPairs;
  };
  expected: QueryPairs | string;
};
/**
 * A decoded query string (`application/x-www-form-urlencoded`, as `URLSearchParams` yields it) as ordered `[key, value]` pairs; keys are flat strings, never decoded into nested objects.
 */
export type QueryPairs = [string, string][];
/**
 * D113: vectors of the mask kinds; `check:vectors` applies each mask and compares.
 */
export type MaskCase = CaseHead & {
  kind?: "mask";
  /**
   * @minItems 1
   */
  vectors: [MaskVector, ...MaskVector[]];
};
/**
 * D125: vectors of the document title chain; `check:vectors` computes each title and compares.
 */
export type DocumentTitleCase = CaseHead & {
  kind?: "documentTitle";
  /**
   * @minItems 1
   */
  vectors: [DocumentTitleVector, ...DocumentTitleVector[]];
};
/**
 * D133: vectors of the strict Content-Security-Policy rule (`docs/fixtures.md`); `check:vectors` runs `cspStrictProblems` and compares whether it passes.
 */
export type CspStrictCase = CaseHead & {
  kind?: "cspStrict";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: string;
      expected: boolean;
    },
    ...{
      note?: string;
      input: string;
      expected: boolean;
    }[],
  ];
};
/**
 * D135: vectors of the strict `Set-Cookie` rule (`docs/fixtures.md`); `check:vectors` runs `setCookiesStrictProblems(input.setCookie, input.now)` and compares whether it passes.
 */
export type CookieStrictCase = CaseHead & {
  kind?: "cookieStrict";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
        /**
         * D138: the remember-device cookie name, which never counts as the live session cookie.
         */
        deviceCookie?: string;
      };
      expected: boolean;
    },
    ...{
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
        /**
         * D138: the remember-device cookie name, which never counts as the live session cookie.
         */
        deviceCookie?: string;
      };
      expected: boolean;
    }[],
  ];
};
/**
 * D138: vectors of the remember-device cookie rule (`docs/fixtures.md`); `check:vectors` runs `rememberDeviceProblems(input.setCookie, input.now, input.device)` and compares whether it passes.
 */
export type CookieRememberDeviceCase = CaseHead & {
  kind?: "cookieRememberDevice";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
        device: {
          cookie: string;
          maxDays: number;
          issued: boolean;
        };
      };
      expected: boolean;
    },
    ...{
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
        device: {
          cookie: string;
          maxDays: number;
          issued: boolean;
        };
      };
      expected: boolean;
    }[],
  ];
};
/**
 * D174: vectors of the cookie names a `sameAs` pair compares (`docs/fixtures.md`); `check:vectors` runs `twinCookieNames(input.setCookie, input.now)` and compares the list it returns.
 */
export type CookieTwinNamesCase = CaseHead & {
  kind?: "cookieTwinNames";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
      };
      /**
       * The names in code-unit order, one per line, each followed by `; cleared` when that line clears its cookie.
       */
      expected: string[];
    },
    ...{
      note?: string;
      input: {
        /**
         * The `Set-Cookie` header lines of one answer, one cookie each, as the application sent them.
         */
        setCookie: string[];
        now: string;
      };
      /**
       * The names in code-unit order, one per line, each followed by `; cleared` when that line clears its cookie.
       */
      expected: string[];
    }[],
  ];
};
/**
 * D245 item 7: vectors of one CSV cell; `check:vectors` applies the formula guard and the RFC 4180 quoting and compares.
 */
export type ExportCellCase = CaseHead & {
  kind?: "exportCell";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * The text the cell would hold (`formatted`, else `v` as text), or a JSON number or boolean `v`.
         */
        value: string | number | boolean | null;
        /**
         * The cell belongs to a number or money column, so a value that is a D19 decimal is written unguarded.
         */
        number?: boolean;
        delimiter?: "," | ";";
      };
      /**
       * The field exactly as written between delimiters (quoted when needed).
       */
      expected: string;
    },
    ...{
      note?: string;
      input: {
        /**
         * The text the cell would hold (`formatted`, else `v` as text), or a JSON number or boolean `v`.
         */
        value: string | number | boolean | null;
        /**
         * The cell belongs to a number or money column, so a value that is a D19 decimal is written unguarded.
         */
        number?: boolean;
        delimiter?: "," | ";";
      };
      /**
       * The field exactly as written between delimiters (quoted when needed).
       */
      expected: string;
    }[],
  ];
};
/**
 * D245 item 4: vectors of the export file name; `check:vectors` builds the `Content-Disposition` value and compares.
 */
export type ExportFilenameCase = CaseHead & {
  kind?: "exportFilename";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * `export.filename`, else the table id; any text, since the vectors show the cleaning.
         */
        base: string;
        date: Date1;
        format: "csv" | "xlsx";
      };
      /**
       * The `Content-Disposition` header value.
       */
      expected: string;
    },
    ...{
      note?: string;
      input: {
        /**
         * `export.filename`, else the table id; any text, since the vectors show the cleaning.
         */
        base: string;
        date: Date1;
        format: "csv" | "xlsx";
      };
      /**
       * The `Content-Disposition` header value.
       */
      expected: string;
    }[],
  ];
};
/**
 * Calendar date without time.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "date".
 */
export type Date1 = string;
/**
 * D247: vectors of NULL placement and the key tie-breaker; `check:vectors` loads the rows into SQLite, orders them with the emulation of D247 item 1 and the key as the last key, and compares the pages.
 */
export type SortCase = CaseHead & {
  kind?: "sort";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * Rows `{key, value}`: an integer key and a text, integer or null value, in insertion order.
         *
         * @minItems 1
         * @maxItems 50
         */
        rows: [
          {
            key: number;
            value: string | number | null;
          },
          ...{
            key: number;
            value: string | number | null;
          }[],
        ];
        /**
         * `value` or `-value`.
         */
        sort: "value" | "-value";
        /**
         * The column's `sortNulls` (default `last`).
         */
        nulls?: "last" | "first";
        perPage: number;
      };
      /**
       * The keys of every page, in order.
       *
       * @minItems 1
       */
      expected: [number[], ...number[][]];
    },
    ...{
      note?: string;
      input: {
        /**
         * Rows `{key, value}`: an integer key and a text, integer or null value, in insertion order.
         *
         * @minItems 1
         * @maxItems 50
         */
        rows: [
          {
            key: number;
            value: string | number | null;
          },
          ...{
            key: number;
            value: string | number | null;
          }[],
        ];
        /**
         * `value` or `-value`.
         */
        sort: "value" | "-value";
        /**
         * The column's `sortNulls` (default `last`).
         */
        nulls?: "last" | "first";
        perPage: number;
      };
      /**
       * The keys of every page, in order.
       *
       * @minItems 1
       */
      expected: [number[], ...number[][]];
    }[],
  ];
};
/**
 * D248 item 5: vectors of `page-schema` redaction with the table `fixtures/dev-mcp/defs/redaction/valid/keys.json`: `input.payload` is a payload, `expected` what the tool answers for it.
 */
export type DevSchemaCase = CaseHead & {
  kind?: "devSchema";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        payload: {};
      };
      expected: {};
    },
    ...{
      note?: string;
      input: {
        payload: {};
      };
      expected: {};
    }[],
  ];
};
/**
 * D248 item 3: vectors of how one Markdown file becomes one page of the docs index.
 */
export type DevDocsPageCase = CaseHead & {
  kind?: "devDocsPage";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        page: string;
        markdown: string;
        fallbackTitle: string;
      };
      expected: Items;
    },
    ...{
      note?: string;
      input: {
        page: string;
        markdown: string;
        fallbackTitle: string;
      };
      expected: Items;
    }[],
  ];
};
/**
 * D248 item 3: vectors of `search-docs` ranking and excerpts over the given indexes.
 */
export type DevDocsSearchCase = CaseHead & {
  kind?: "devDocsSearch";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        indexes: DevDocsIndex[];
        query: string;
        area?: string;
      };
      expected: Matches;
    },
    ...{
      note?: string;
      input: {
        indexes: DevDocsIndex[];
        query: string;
        area?: string;
      };
      expected: Matches;
    }[],
  ];
};
/**
 * @maxItems 10
 */
export type Matches =
  | []
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ]
  | [
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
      {
        page: string;
        title: string;
        heading: string;
        /**
         * The section's index in its page, for `read-doc`.
         */
        section: number;
        excerpt: string;
      },
    ];
/**
 * D249 item 3: vectors of `changeLogSecret`, whether an attribute name is secret by name alone; `check:vectors` runs the function and compares.
 */
export type ChangeLogSecretCase = CaseHead & {
  kind?: "changeLogSecret";
  /**
   * @minItems 1
   */
  vectors: [
    {
      note?: string;
      input: {
        /**
         * An attribute name as a model declares it (snake_case or camelCase).
         */
        name: string;
      };
      /**
       * `true` when the name is secret.
       */
      expected: boolean;
    },
    ...{
      note?: string;
      input: {
        /**
         * An attribute name as a model declares it (snake_case or camelCase).
         */
        name: string;
      };
      /**
       * `true` when the name is secret.
       */
      expected: boolean;
    }[],
  ];
};
/**
 * D249 item 2: one stored change-log entry, a row of the `activity_log` table in the spatie laravel-activitylog v5 layout, as JSON with the column names as keys (a storage format, not a wire payload: D248's redaction table leaves it out). `event` and `description` are the event (one of the three model events, or since D250 an application's own); `subject_type` is the model's morph name; `attribute_changes` holds what changed, never a secret value (item 3); `properties.xitekit` is xitekit's own member and every other member of `properties` belongs to the application. Every backend writes entries a peer backend reads.
 */
export type ChangeLogEntry = {
  id: SafeInteger;
  /**
   * The spatie log name; `default` unless the application names another.
   */
  log_name: string;
  /**
   * The event name, as spatie writes it for model events: equal to `event` (`check:schema`).
   */
  description: ("created" | "updated" | "deleted") | ChangeLogOwnEvent;
  subject_type: Name21;
  /**
   * The record key.
   */
  subject_id: SafeInteger | string;
  /**
   * D249 item 2: the model event; D250 item 1: or an application's own event.
   */
  event: ("created" | "updated" | "deleted") | ChangeLogOwnEvent;
  /**
   * The acting user's morph name, or `null` without a user (console, system).
   */
  causer_type: Name | null;
  causer_id: SafeInteger | string | null;
  attribute_changes: ChangeLogAttributeChanges;
  /**
   * Spatie's properties; xitekit writes and reads only `xitekit`.
   */
  properties: {
    xitekit: ChangeLogProperties;
  };
  batch_uuid?: string | null;
  created_at: Instant1;
  updated_at?: Instant1 | null;
};
/**
 * D250 item 1: an application's own event: lower-case letters, digits and `_`, starting with a letter, at most 64 characters, never one of the three model events.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "ownEvent".
 */
export type ChangeLogOwnEvent = string;
/**
 * Column, field, filter or attribute name.
 */
export type Name21 = string;
/**
 * D249 item 5: where the write came from, set by the server only.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "origin".
 */
export type ChangeLogOrigin = "ui" | "api" | "mcp" | "console" | "queue" | "system";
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
   * `true` or the name of the filter this column's header offers. Click to filter from cells uses the `quick_filter` decoration and `cell.filter` instead (D90).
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
 * Colored label. Covers enum and state presets; per-row color comes in `cell.color`, per-row icon in `cell.icon`. `variant` (D90) picks the drawing; a status is usually `dot`.
 */
export type BadgeColumn = ColumnBase & {
  type?: "badge";
  paintOverText?: boolean;
  hideText?: boolean;
  variant?: BadgeVariant;
};
/**
 * D90: how a badge or a relation chip is drawn: `soft` (default, tinted background), `solid` (filled), `outline`, `subtle` (text color only) or `dot` (a colored dot before plain text, for statuses). The color is `cell.color` (or an item's `color`), a token; the variant never replaces the text, so meaning never rests on color alone.
 */
export type BadgeVariant = "soft" | "solid" | "outline" | "subtle" | "dot";
/**
 * Related record(s). Single: `cell.v` + `cell.href` (the related record's page). Many: `cell.items` + `cell.more`, drawn as chips (`display: "chips"`, default) or as comma-separated text (`display: "text"`). `count: true` shows only the number in `cell.v`, a link when `cell.href` leads to the related table filtered by this record (D90).
 */
export type RelationColumn = ColumnBase & {
  type?: "relation";
  many?: boolean;
  limit?: number;
  count?: boolean;
  icon?: Icon;
  modal?: FormRef;
  display?: "chips" | "text";
  variant?: BadgeVariant;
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
 * D90: several columns' cells in one cell (`StackColumn`): `columns` top to bottom, or side by side with `asRow`. Each child is a full column whose cell comes from `row.cells[child.name]`; children show no header and the stack sorts by its own `sortable`. A renderer draws `text`, `badge`, `relation`, `media`, `link` and `component` children and skips `actions`, `checkbox`, `drag_handle` and nested `stack` children.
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
 * A string, a boolean or a safe integer (D68); a fractional value is a decimal string.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "scalar".
 */
export type Scalar = (string | boolean) | SafeInteger;
/**
 * D96: a row-specific confirmation (`table-data` `rows[].confirms`): a message, or `{title?, message, confirmLabel?, cancelLabel?, danger?}`; every text has a non-space character. It rewords, for one row, a confirmation the command already shows (its own `confirm` or the D87 default); it never adds or removes one. A `title` or label it leaves out comes from the command's `confirm`; `danger` is true when either the entry or the command's `confirm` says so, so a row cannot weaken it. `false` and blank text are not allowed.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "rowConfirm".
 */
export type RowConfirm =
  | PlainText
  | {
      /**
       * Escaped plain text (`#/$defs/plainText`) with at least one non-space character.
       */
      title?: PlainText;
      /**
       * Escaped plain text (`#/$defs/plainText`) with at least one non-space character.
       */
      message: PlainText;
      /**
       * Escaped plain text (`#/$defs/plainText`) with at least one non-space character.
       */
      confirmLabel?: PlainText;
      /**
       * Escaped plain text (`#/$defs/plainText`) with at least one non-space character.
       */
      cancelLabel?: PlainText;
      danger?: boolean;
    };
/**
 * Navigate to a same-origin URL (`#/$defs/localHref`) or emit a named client event. Exactly one of the two.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "clientAction".
 */
export type ClientAction =
  | {
      url: LocalHref;
    }
  | {
      event: string;
    };
/**
 * D73: opaque server-issued handle that binds a child form to the form that opened it (actor, login session, parent form id, field, ref, child form id, parent record or parent load, depth). D66 hygiene: at least 128 bits from a CSPRNG or a reference with a 128-bit MAC, no identifier in clear; never rotated, alive as long as the login session and the parent record. The server re-checks the parent's ability and scope on every call. The client sends it only in the `X-Xitekit-Parent` request header on the child form's own calls, never in a URL or body, never persisted beyond the Inertia page object or the loaded form, never logged; servers and proxies do not log the header.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "parentHandle".
 */
export type ParentHandle1 = string;
/**
 * Stable id of a table, form, menu entry or command, e.g. `admin.items.edit-form`.
 */
export type Identifier1 = string;
/**
 * One widget, discriminated by `type`: `stat`, `table`, `chart` (D78), `list` or `progress` (D119). An unknown `type` is invalid.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "widget".
 */
export type DashboardWidget =
  StatWidget | TableWidget | DashboardChart | ListWidget | ProgressWidget;
/**
 * A single figure or value with an optional change indicator. Without `valueType` the value is a number or money (D14, D19); with `valueType` it is a text, a date, an instant, a badge or a link (D55). The client formats `value` (and `delta.value`) with the display locale; there is no `formatted` key. A stat carries either `value` (embedded) or `url` (lazy, D56), never both and never neither; a lazy stat MAY refresh itself with `refreshMs` (D110). A stat the actor may not see, or whose value derives from a value the actor would only see masked, is absent: stats are hidden, never masked.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "stat".
 */
export type StatWidget = {} & {
  [k: string]: unknown | undefined;
} & StatValueRules & {
    type: "stat";
    id: Identifier;
    /**
     * Server-localized label, not empty.
     */
    label: PlainText;
    value?: AnyStatValue;
    valueType?: StatValueType;
    url?: WidgetUrl1;
    delta?: StatDelta;
    icon?: Icon;
    href?: LocalHref13;
    span?: GridSize1;
    /**
     * D110: live update of a lazy stat, as a lazy chart (D78 item 7): re-`GET {url}` every `refreshMs` milliseconds (15000 to 3600000) while the page is visible, keeping the shown value meanwhile; failures keep it marked stale with `ui.dashboard.stale`. Only with `url`. Table widgets have no timer. See docs/dashboard.md, "Lazy stats".
     */
    refreshMs?: number;
  };
/**
 * Rules shared by an embedded stat and the answer of a lazy stat (`#/$defs/statWidgetResponse`) over `valueType`, `value` and `delta`. Without `valueType` the value follows the number rule (D19) and `delta` may be present; with `valueType` there is no `delta`, and the value is the variant's encoding or `null` (no value yet, D55).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statValueRules".
 */
export type StatValueRules = {
  [k: string]: unknown | undefined;
};
/**
 * The value, embedded in the page. Its encoding depends on `valueType` (`#/$defs/statValueRules`). Exactly one of `value` and `url`.
 */
export type AnyStatValue = StatValue | StatText | Date1 | Instant1 | Badge | StatLink | null;
/**
 * The figure, in exactly one encoding (docs/decisions.md, D19): an integer is a JSON number within the safe range (`common.schema.json#/$defs/safeInteger`); a non-integral figure is a canonical decimal string (`common.schema.json#/$defs/decimal`: `"3.75"`; `"128"`, `"128.0"` and `"3.750"` are invalid); money is `{amount, currency}` with the amount at the canonical currency scale (ISO 4217 minor unit, decision S4; a stat has no `precision`). A fractional JSON number, an integer above 2^53-1 and exponent forms are invalid.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statValue".
 */
export type StatValue = SafeInteger | Decimal | Money1;
/**
 * Value of a `text` stat: server-localized plain text, not empty, at most 120 characters. Rendered escaped, never as HTML.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statText".
 */
export type StatText = PlainText;
/**
 * Kind of a stat value that is not a number (D55). Absent: a number or money (D19), the only kind that may carry a `delta`. `text`: short plain text. `date`: a calendar date. `datetime`: an instant, shown in the display time zone. `badge`: a label with a color token. `link`: a label that links into the app. The client formats dates and instants with the display locale (`xk.datetime.locale` when sent, D252); the server sends no display text for them.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statValueType".
 */
export type StatValueType = "text" | "date" | "datetime" | "badge" | "link";
/**
 * Same-origin absolute path under `/_xk/` for a lazily loaded widget (or a detail activity page, D99), without query or fragment. Segment-wise (`common.schema.json#/$defs/endpoint`): no `.` or `..` segment, no empty segment (`//`), no `%` at all (so no `%2e`, `%2f` or `%5c`), no `\`, no whitespace or control characters; the first segment is exactly `_xk` and the next one starts with `a-z` or `0-9`. A URL parser therefore cannot resolve it outside `/_xk/`. Transport: docs/dashboard.md, lazy widget transport. `GET` answers 200 with `#/$defs/tableWidgetResponse` (table widget), `#/$defs/statWidgetResponse` (lazy stat, D56), `#/$defs/chartWidgetResponse` (lazy chart, D78), `#/$defs/listWidgetResponse` or `#/$defs/progressWidgetResponse` (D119), or 403/404 with an empty body or `common.schema.json#/$defs/errorBody`.
 */
export type WidgetUrl1 = Endpoint;
/**
 * Change against a comparison period chosen by the server. `value` is the magnitude, never negative; the sign is `direction`. It follows the value rule of the stat (D19): a non-negative safe integer or non-negative canonical decimal string, or, for a money stat without `unit`, a non-negative money amount string at the canonical currency scale (`"430.00"` USD). With `unit: "percent"` the value is a percentage (`"12.5"` is 12.5 %); without `unit` it is in the unit of the stat value. `up` and `down` need a non-zero magnitude; `flat` may carry a small non-zero change the server considers negligible. `tone` says whether the change is good or bad and is independent of `direction` (rising costs are `up` and `danger`); without it the tone is `neutral`. Tone `danger` corresponds to notification `type: "error"`. A server MAY name the comparison period in `label` ("vs last month"); when the period is not obvious it SHOULD name it there or in the stat `label` (D64).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "delta".
 */
export type StatDelta = {
  [k: string]: unknown | undefined;
} & {
  value: StatDeltaMagnitude;
  direction: "up" | "down" | "flat";
  tone?: Tone;
  unit?: "percent";
  /**
   * Comparison period (D64): server-localized plain text on one line, 1 to 60 code points, not blank, no control characters, naming the period only (no figures; the client formats figures, D19). Rendered escaped as visible text after the change, read once, in the order direction, change, `label`; never only in a tooltip, wrapped rather than cut.
   */
  label?: PlainText;
};
/**
 * Non-negative magnitude of a delta: a safe integer, a canonical decimal string, or a money amount string. The stat narrows it (`#/$defs/stat`).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "deltaMagnitude".
 */
export type StatDeltaMagnitude = NumberMagnitude | MoneyMagnitude;
/**
 * Non-negative figure under the number rule (D19): an integer from 0 to 2^53-1, or a positive canonical decimal string.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "numberMagnitude".
 */
export type NumberMagnitude = number | Decimal;
/**
 * Non-negative money amount string (`money.schema.json#/$defs/amount`) at the canonical scale of the stat's currency.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "moneyMagnitude".
 */
export type MoneyMagnitude = DecimalAmount;
/**
 * Semantic tone of an indicator; the renderer maps it to its palette.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "tone".
 */
export type Tone = "success" | "danger" | "warning" | "neutral" | "info";
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref13 = string;
/**
 * Width on a 12-column grid.
 */
export type GridSize1 = number;
/**
 * A table inside the dashboard: either embedded (`table` with its first page in `data`) or loaded lazily from `url`, never both. Every table rule applies unchanged: scoping, hidden and masked columns, 403/404 bodies, and selection scope by `table.id` plus actor; the widget's `table.id` is never the id of a full-page table (D17). Interactive controls are opt-in per widget through `features` (`#/$defs/tableFeatures`); without it the widget is a read-only first page with row links, row commands and reveal.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "table".
 */
export type TableWidget = EmbeddedTableWidget | LazyTableWidget;
/**
 * Width on a 12-column grid.
 */
export type GridSize2 = number;
/**
 * Stable id of a table, form, menu entry or command, e.g. `admin.items.edit-form`.
 */
export type Identifier2 = string;
/**
 * Table filter (§2, §8.1). URL form is Spatie style: `filter[name]=v`, `filter[name][]=a&filter[name][]=b`, `filter[name][from]=…&filter[name][to]=…`. Values are validated by filter type; an invalid value is `422` with `errors["filter.<name>"]` for a plain-JSON client, never 500; an Inertia visit or a document request gets the page instead, with the invalid filter dropped and its message in `props.errors` (D48). A `text`, text range or `async_select` value with a control character (U+0000–U+001F, U+007F–U+009F), or an `async_select` value longer than 255 characters, is such a 422 (D41); the control-character test runs after the blank test and the trim of D37, so a value that is only whitespace (a tab, a line feed) is blank, not a 422. Filter `name`s are unique within a table (D41). A `boolean` filter without `options` is sent as `filter[name]=1` (true) or `filter[name]=0` (false), and any other value is such a 422; a `boolean` filter with `options` sends the chosen option's `value` (docs/decisions.md, D32). A `boolean` filter has three states: *any* (a blank parameter, or no parameter when the filter has no `default`: a missing parameter applies the `default`, D36), *yes* (`1`) and *no* (`0`); `0` never matches NULL (D35; `nullable` on every type: D61). A parameter whose every value is blank (empty or whitespace: the value, both range bounds, every list item) means no value: nothing applied, nothing in `meta.ignored`, no 422; text values are trimmed of Unicode White_Space (the set of `search.schema.json`, N3; not an ASCII-only trim), other values are read as sent; a range with one bound is half-open; an all-blank parameter of a shape the filter does not take (`filter[flag][]=` on a scalar filter) is blank too, not a 422; a renderer sends the blank form that matches `state` (D37). Masked or hidden columns have no filter.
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
  /**
   * The underlying value can be NULL (D35, D61). It adds no wire value and no option on any filter type. Under `strategy` `exact`, `prefix`, `in` and `range` no value (a select value, a text term, a number or date, either range bound) matches a NULL row, which appears only when the filter is not applied; under `custom` the server scope decides. A "not set" choice is a declared value (a `select` or `async_select` option) with `strategy: "custom"`; text, number, date and range filters need a separate filter for it. On a `boolean` filter `0` matches false only, and `nullable` rules out a two-state switch (D35).
   */
  nullable?: boolean;
  /**
   * D80: while this filter is applied (it is in `meta.filters` of the latest data answer), every `global` `modal` command of the same table loads its form with `fill[<filter name>]` set to the applied value (D58 encoding; a range or `null` is not sent), replacing a `formRef.fill` entry of the same name. The server's fill allowlist still applies. Never on a filter over a masked, `sensitive` or secret value (D74).
   */
  fillOnCreate?: boolean;
  options?: Option[];
  source?: OptionsSource;
  /**
   * Filters cleared when this one changes.
   */
  resetOnChange?: Name[];
  default?: FilterValue1;
};
/**
 * Applied by the server, exactly as if the client had sent it, when the request has no `filter[name]` parameter of any shape and the filter is sent to the actor; `meta.filters` then reports it. A blank parameter (`filter[name]=`, D37) clears it, and a renderer keeps sending that blank form on later requests while the filter is absent from `meta.filters`, for a filter the user cleared (its control is shown: a page table, or a widget table with `features.filters` on; a widget with `filters` off sends no `filter[...]` parameter at all). It MUST be a valid value for this filter (a boolean for a `boolean` filter without `options`, one of the `options` values, a non-empty list for `list`, a range with a bound for `range`, a safe integer or a decimal string for `number`, D68 (1)); the server checks that when it builds the schema and never sends a schema with an invalid default. Not machine-checked (D68 (4), checked by `check:schema`). D36.
 */
export type FilterValue1 =
  | ((string | boolean) | SafeInteger)
  | [(string | boolean) | SafeInteger, ...((string | boolean) | SafeInteger)[]]
  | FilterRange;
/**
 * Typed filter state: scalar, list of scalars, or a range with at least one bound.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "value".
 */
export type FilterValue2 =
  | ((string | boolean) | SafeInteger)
  | [(string | boolean) | SafeInteger, ...((string | boolean) | SafeInteger)[]]
  | FilterRange;
/**
 * The state of the actor's default view, already reduced to the pairs the actor may use now. Sent only when the actor has a default view and at least one pair remains. A renderer applies it once, with a history `replace`, when the page URL (or, for a widget, its namespace) holds no key of the table; never when it holds one.
 *
 * @maxItems 100
 */
export type TableViewState = never[][];
/**
 * One `sort=` key: a column sort key, `-` prefix for descending.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "sortKey".
 */
export type SortKey = string;
/**
 * `POST {endpoint}/reorder` (exactly `endpoint + "/reorder"`, D25) for `sortableRows` tables (§8.3.2). `up` and `down` (moveUp, moveDown) swap the order value of `key` with its neighbour among the rows the actor can see (actor scope, ordered by the order column, then key); at the edge nothing changes. `order` (drag and drop) gives the new order of `keys`: the server takes the order values those rows already hold, sorts them ascending and assigns them to `keys` in the given order. Checks, in this order (D52): `X-Xitekit: 1` missing is 400 (D24); a body that breaks this definition, or names one row twice by `String(key)` (`[1, "1"]`), is 400 with `{message}` (not 422, the input never quoted); a table without `sortableRows` is 404; every key is loaded through the actor scope (any key outside it is 404 and nothing changes); then the reorder ability is checked (403). Success is 204 without a body. At most 500 `keys` (`maxItems`, D68; more is a 400 like any body that breaks this definition); string keys are compared exactly as sent, never trimmed. Since D92/D93 renderers send only `order`, naming rows on screen, in the default order; servers keep accepting `up` and `down`.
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
       * @maxItems 500
       */
      keys: [Key, Key, ...Key[]];
    };
/**
 * D246: the query pairs a saved view restores, as a decoded query string yields them (`URLSearchParams` order, duplicates kept for list filters), with bare keys only (D72 item 2): `filter[...]` (any bracket suffix), `search`, `search[...]`, `strict`, `sort` and `perPage`. Never `page`, a selection, a token (D66), a locked value, a handle or a namespaced key. At most 100 pairs, a value of at most 1000 code points without control characters, and 4096 bytes of UTF-8 in all keys and values together (`check:schema`). Applied as an ordinary query: the server checks every pair as it checks the address (D36 to D42, D48, D208, D209).
 *
 * @maxItems 100
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewState".
 */
export type TableViewState1 = never[][];
/**
 * D246: the pairs a client asks a view to keep, usually the current page query of the table. Any key is accepted on the wire; the server keeps only the pairs `#/$defs/viewState` allows and the actor may use now, and lists every other pair in `meta.ignored` of the answer (never a `422` for a key). More than 100 pairs, more than 4096 bytes of UTF-8 in all keys and values together, or a control character in a filter value (D41 item 4, after the blank test and trim of D37) is a `422` under `state`.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewStateInput".
 */
export type TableViewStateInput = never[][];
/**
 * D246: an opaque id issued by the server (at least 96 random bits or a MACed reference), never a sequence number. Bound to the actor, the tenant and the table: any other id, another actor's, another tenant's or another table's answers the same bare `404`.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewId".
 */
export type TableViewId = string;
/**
 * D246: plain text, 1 to 60 code points after the server trims Unicode White_Space, no control character, unique among the actor's views of the table (compared after the trim, exactly). Shown escaped.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewName".
 */
export type TableViewName = string;
/**
 * One cell. `v` is the raw value (scalar, money, phone, or null), already masked when the column is masked. `text` is server-formatted display text; `formatted` is the server display string for client formats (always present for money). A masked cell (`masked: true`) is `{v: mask}` plus at most `class`, `color` and `icon`; every key that could carry or rebuild the raw value (`formatted`, `text`, `href`, `tooltip`, `popover`, `copy`, `filter`, `highlight`, `items`, `media`, `props`, `id`, ...) is rejected (§6a.3).
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "cell".
 *
 * This interface was referenced by `TableData1`'s JSON-Schema
 * via the `definition` "cell".
 *
 * This interface was referenced by `TableData2`'s JSON-Schema
 * via the `definition` "cell".
 */
export type Cell = {
  v?:
    | ((string | boolean | null) | SafeInteger)
    | Money1
    | Phone1
    | ((string | boolean) | SafeInteger)[];
  text?: PlainText;
  format?: TextFormat;
  formatted?: PlainText;
  /**
   * `v` is a mask string; the raw value is not in the payload.
   */
  masked?: boolean;
  id?: Key1;
  /**
   * D90: on a `relation` cell (and its `items[].href`) a link only when it is a `localHref`, otherwise plain text; on a single relation, the related record's page; on a `count` or many relation, the related table page filtered by this record (`?filter[<name>]=<key>`), sent only when that page declares the filter, the key is a valid value of it and the actor may open the page, whether or not related rows exist.
   */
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
   * Quick filter applied from this cell (D90): `filter[name]=value` on the same table, shown only when the column has a `quick_filter` decoration naming `name` and the table declares that filter for the actor.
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
 * Primary key of a row or model as the server exposes it. A string key is never `.` or `..` and never contains `/` or `\`: the client appends keys to endpoints as one percent-encoded path segment and puts them into row links and page URLs, `encodeURIComponent` leaves dot segments unchanged, and `localHref` rejects the `%2F` and `%5C` a slash or backslash would become. Path-like identifiers (file paths, nested slugs) need another key. The update target of a model form is exactly `endpoint + "/" + encodeURIComponent(String(key))` (D25): `endpoint` never ends with `/` and is never `/`, the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`. An integer key is a JSON number within the IEEE 754 safe range, |n| <= 2^53-1 (`#/$defs/safeInteger`, D57): a larger number reaches a JavaScript client as a different id, so `PUT {endpoint}/{key}` could target another record. An id that can exceed 2^53-1 is sent as a string key of its decimal digits (`"9007199254740993"`), never as a number. A client sends a key back with the JSON type it received.
 */
export type Key1 = SafeInteger | string;
/**
 * Width on a 12-column grid.
 */
export type GridSize3 = number;
/**
 * D78: a chart widget (also a detail block, D77). `title` is required (the accessible name). Exactly one of `data` (embedded) and `url` (lazy, loaded like a lazy stat, D56, answered with `#/$defs/chartWidgetResponse`); `refreshMs` only with `url`. `stacked` only on `line`, `area`, `bar` and `bar_horizontal`; `xType` only on category charts; `xUnit` only with `xType` `date` or `datetime` (`hour` only with `datetime`); `xLabel` and `yLabel` only on line, area, bars and scatter; `yScale`, `yMin` and `yMax` only on unstacked line and scatter charts, `yMin` not with `yScale: "zero"` (D108). Values are computed in the actor's scope; a chart whose figures derive from values the actor would only see masked or not at all is absent. Labels, series labels and tooltips are plain text rendered escaped; colors are tokens.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chart".
 */
export type DashboardChart = {
  [k: string]: unknown | undefined;
} & {
  type: "chart";
  id: Identifier;
  /**
   * Server-localized title, required: it is the chart's accessible name.
   */
  title: PlainText;
  description?: PlainText;
  span?: number;
  chart: ChartKind;
  stacked?: boolean;
  /**
   * Category axis of a category chart: `category` (default, plain labels in the order sent), `date` (labels `YYYY-MM-DD`, strictly ascending, shown without time-zone conversion: the server buckets days in the application's or actor's zone) or `datetime` (labels UTC instants, strictly ascending, shown in the browser's time zone or `xk.datetime.timeZone` (D88) as D55 `datetime`). A time axis is spaced evenly, one step per label.
   */
  xType?: "category" | "date" | "datetime";
  /**
   * Plot height: `sm`, `md` (default) or `lg`; the renderer maps them to its sizes.
   */
  height?: "sm" | "md" | "lg";
  /**
   * Show the legend; default `true` when the received data has two or more series or the chart is part-of-whole. A gauge has no legend.
   */
  legend?: boolean;
  valueFormat?: ChartValueFormat;
  data?: ChartData;
  url?: WidgetUrl;
  /**
   * Live update of a lazy chart (D78 item 7): re-`GET {url}` every `refreshMs` milliseconds (15000 to 3600000) while the page is visible. See docs/dashboard.md, "Lazy and live".
   */
  refreshMs?: number;
  /**
   * Bucket size of a `date` or `datetime` axis, for label formatting only: `hour`, `day`, `week`, `month`, `quarter` or `year`. Default `day` for `date`, `hour` for `datetime`.
   */
  xUnit?: "hour" | "day" | "week" | "month" | "quarter" | "year";
  /**
   * Axis title of the category (or scatter x) axis, plain text.
   */
  xLabel?: PlainText;
  /**
   * Axis title of the value (or scatter y) axis, plain text.
   */
  yLabel?: PlainText;
  /**
   * D108: where the value axis of an unstacked `line` or `scatter` chart starts. `auto` (the default) fits the axis to the data and to `yMin`/`yMax`, never extending it to zero for its own sake (it includes zero when the data or a bound crosses it), so 41 to 45 is not drawn as a flat line on a zero-based axis; `zero` always includes zero and covers every value, with an optional positive `yMax`. Bars, areas and stacked lines always include zero, so they never carry these keys; radar, part-of-whole charts and gauges have no such axis. The keys sit on the widget, never in a lazy answer.
   */
  yScale?: "auto" | "zero";
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   */
  yMin?: SafeInteger | Decimal;
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   */
  yMax?: SafeInteger | Decimal;
};
/**
 * D78: the ten base chart types, and `waterfall` (D228). Category charts (`line`, `area`, `bar`, `bar_horizontal`, `radar`) plot `series[].values` against `labels`; part-of-whole charts (`pie`, `donut`, `funnel`) plot one series against `labels`; `scatter` plots `series[].points`; `gauge` shows one `value` between `min` and `max`. `waterfall` (D228) plots one series of changes against `labels`, each bar starting where the previous ended; the labels at `totals` are bars from zero showing the running sum.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chartKind".
 */
export type ChartKind =
  | "line"
  | "area"
  | "bar"
  | "bar_horizontal"
  | "radar"
  | "pie"
  | "donut"
  | "funnel"
  | "scatter"
  | "gauge"
  | "waterfall";
/**
 * D78: the data of a chart, embedded as the widget's `data` or answered by `GET {url}`: values only, no markup, no formatting code. Either the series group (`series`, at most 20, and `labels`, at most 1000 unique plain-text labels, or ascending dates or instants per `xType`; `labels` required once a series has `values`) or the gauge group (`value`, `min`, `max`), never both. `series: []` (or no plotted value) means no data. Per-kind rules (which group, equal lengths, signs, one series for part-of-whole charts, radar at least 3 labels, scatter points only, gauge `min` <= `value` <= `max` with `min` < `max`), unique series keys and labels, and date and instant labels are checked by `check:schema` (`chartProblems`).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chartData".
 */
export type ChartData = {
  [k: string]: unknown | undefined;
} & {
  /**
   * @maxItems 1000
   */
  labels?: PlainText[];
  /**
   * @maxItems 20
   */
  series?:
    | []
    | [ChartSeries]
    | [ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ];
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  value?: SafeInteger | Decimal;
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  min?: SafeInteger | Decimal;
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  max?: SafeInteger | Decimal;
  /**
   * D228: on a `waterfall` only, the indexes of the labels that show the running total instead of a change: ascending, unique, below the number of labels; the value at each equals the sum of the non-total values before it, compared exactly (`check:schema`).
   *
   * @maxItems 100
   */
  totals?: number[];
};
/**
 * D119: a short list of labelled rows (latest orders, top sellers, tasks). Flat: no nested lists, no row commands, no selection. Lazy with `url` (answer `#/$defs/listWidgetResponse`), live with `refreshMs` like a lazy stat (D110).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "list".
 */
export type ListWidget = {} & {
  [k: string]: unknown | undefined;
} & {
  type: "list";
  id: Identifier;
  icon?: Icon;
  span?: GridSize4;
  url?: WidgetUrl2;
  /**
   * Live update as D110 for lazy stats: only with `url`, 15000 to 3600000.
   */
  refreshMs?: number;
  /**
   * Server-localized title, the list's accessible name.
   */
  title: PlainText;
  items?: ListItems;
};
/**
 * Width on a 12-column grid.
 */
export type GridSize4 = number;
/**
 * Same-origin absolute path under `/_xk/` for a lazily loaded widget (or a detail activity page, D99), without query or fragment. Segment-wise (`common.schema.json#/$defs/endpoint`): no `.` or `..` segment, no empty segment (`//`), no `%` at all (so no `%2e`, `%2f` or `%5c`), no `\`, no whitespace or control characters; the first segment is exactly `_xk` and the next one starts with `a-z` or `0-9`. A URL parser therefore cannot resolve it outside `/_xk/`. Transport: docs/dashboard.md, lazy widget transport. `GET` answers 200 with `#/$defs/tableWidgetResponse` (table widget), `#/$defs/statWidgetResponse` (lazy stat, D56), `#/$defs/chartWidgetResponse` (lazy chart, D78), `#/$defs/listWidgetResponse` or `#/$defs/progressWidgetResponse` (D119), or 403/404 with an empty body or `common.schema.json#/$defs/errorBody`.
 */
export type WidgetUrl2 = Endpoint;
/**
 * D119: one row of a list widget: a label, an optional second line, an optional value under the stat value rules (`valueType` as D55; without it a number or money), an optional icon and an optional same-origin link. An item the actor may not see is absent; an item whose value the actor would only see masked is absent (never masked).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "listItem".
 */
export type ListItem = {
  [k: string]: unknown | undefined;
} & {
  label: PlainText;
  description?: PlainText;
  value?: AnyStatValue1;
  valueType?: StatValueType;
  icon?: Icon;
  href?: LocalHref14;
};
/**
 * Every encoding a stat value may have; `#/$defs/statValueRules` narrows it by `valueType`. `null` only with `valueType` (no value yet).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "anyStatValue".
 */
export type AnyStatValue1 = StatValue | StatText | Date1 | Instant1 | Badge | StatLink | null;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref14 = string;
/**
 * D119: the rows of a list widget in display order, at most 50. `[]` shows the empty state (`ui.dashboard.list_empty`).
 *
 * @maxItems 50
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "listItems".
 */
export type ListItems = ListItem[];
/**
 * D119: one bar from 0 to `max`. Embedded (`value` and `max`) or lazy (`url`, answer `#/$defs/progressWidgetResponse`), live with `refreshMs` like a lazy stat (D110). The renderer exposes it as `role="progressbar"` with `aria-valuemin=0`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` (the shown reading), and never by color alone.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "progress".
 */
export type ProgressWidget = {} & {
  [k: string]: unknown | undefined;
} & {
  type: "progress";
  id: Identifier;
  icon?: Icon;
  span?: GridSize5;
  url?: WidgetUrl3;
  /**
   * Live update as D110 for lazy stats: only with `url`, 15000 to 3600000.
   */
  refreshMs?: number;
  /**
   * Server-localized label, the bar's accessible name.
   */
  label: PlainText;
  href?: LocalHref;
  /**
   * Non-negative: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "progressNumber".
   */
  value?: SafeInteger | Decimal;
  /**
   * Non-negative: a safe integer or a canonical decimal string (D68).
   */
  max?: SafeInteger | Decimal;
  /**
   * Server-localized reading such as `3 of 5 steps`; without it the renderer shows the whole percentage `floor(100 × value / max)` in the display locale.
   */
  valueText?: PlainText;
  tone?: Tone;
};
/**
 * Width on a 12-column grid.
 */
export type GridSize5 = number;
/**
 * Same-origin absolute path under `/_xk/` for a lazily loaded widget (or a detail activity page, D99), without query or fragment. Segment-wise (`common.schema.json#/$defs/endpoint`): no `.` or `..` segment, no empty segment (`//`), no `%` at all (so no `%2e`, `%2f` or `%5c`), no `\`, no whitespace or control characters; the first segment is exactly `_xk` and the next one starts with `a-z` or `0-9`. A URL parser therefore cannot resolve it outside `/_xk/`. Transport: docs/dashboard.md, lazy widget transport. `GET` answers 200 with `#/$defs/tableWidgetResponse` (table widget), `#/$defs/statWidgetResponse` (lazy stat, D56), `#/$defs/chartWidgetResponse` (lazy chart, D78), `#/$defs/listWidgetResponse` or `#/$defs/progressWidgetResponse` (D119), or 403/404 with an empty body or `common.schema.json#/$defs/errorBody`.
 */
export type WidgetUrl3 = Endpoint;
/**
 * A zero magnitude in any allowed encoding: `0` or a money amount such as `"0"` or `"0.00"`.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "zeroMagnitude".
 */
export type ZeroMagnitude = 0 | string;
/**
 * Body of `GET {url}` for a lazy stat (D56): exactly the value part of the stat, `{valueType?, value, delta?}`, under the same rules as an embedded stat (`#/$defs/statValueRules`). `valueType` is the widget's own `valueType`, present exactly when the widget has one; a client that receives another `valueType` (or none when the widget has one) shows the widget's error state. The structure (`id`, `label`, `icon`, `href`, `span`) stays in the page payload.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statWidgetResponse".
 */
export type StatWidgetResponse = StatValueRules & {
  valueType?: StatValueType;
  value: AnyStatValue1;
  delta?: StatDelta;
};
/**
 * D78: the data of a chart, embedded as the widget's `data` or answered by `GET {url}`: values only, no markup, no formatting code. Either the series group (`series`, at most 20, and `labels`, at most 1000 unique plain-text labels, or ascending dates or instants per `xType`; `labels` required once a series has `values`) or the gauge group (`value`, `min`, `max`), never both. `series: []` (or no plotted value) means no data. Per-kind rules (which group, equal lengths, signs, one series for part-of-whole charts, radar at least 3 labels, scatter points only, gauge `min` <= `value` <= `max` with `min` < `max`), unique series keys and labels, and date and instant labels are checked by `check:schema` (`chartProblems`).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chartWidgetResponse".
 */
export type ChartData1 = {
  [k: string]: unknown | undefined;
} & {
  /**
   * @maxItems 1000
   */
  labels?: PlainText[];
  /**
   * @maxItems 20
   */
  series?:
    | []
    | [ChartSeries]
    | [ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries, ChartSeries]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ]
    | [
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
        ChartSeries,
      ];
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  value?: SafeInteger | Decimal;
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  min?: SafeInteger | Decimal;
  /**
   * A figure: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "chartNumber".
   */
  max?: SafeInteger | Decimal;
  /**
   * D228: on a `waterfall` only, the indexes of the labels that show the running total instead of a change: ascending, unique, below the number of labels; the value at each equals the sum of the non-total values before it, compared exactly (`check:schema`).
   *
   * @maxItems 100
   */
  totals?: number[];
};
/**
 * Stable id of a table, form, menu entry or command, e.g. `admin.items.edit-form`.
 */
export type Identifier3 = string;
/**
 * Same-origin, app-relative endpoint path for protocol calls (submit, load, resolve, validate, generate, options, upload, selection, actions, reveal, reorder), e.g. `/_xk/table/admin.items`. One or more `/`-separated segments of unreserved characters (`A-Z a-z 0-9 . _ ~ -`); a segment is never empty (`//`), `.` or `..`. Schemes, absolute and protocol-relative URLs, percent-escapes, `\`, whitespace, control characters, query and fragment are rejected, so no encoding or URL-parser normalization can move the path elsewhere. An endpoint never ends with `/` and is never `/`. Computed targets (D25): `{endpoint}/{suffix}` is exactly `endpoint + "/" + suffix`. A fixed suffix (`resolve`, `validate`, `selection`, `reveal`, `reorder`) is appended as is; a path parameter (`{key}`, `{runId}`, `{name}`) is one segment `encodeURIComponent(String(param))` after its fixed prefix (`buttons/`, `actions/`, `actions/runs/`, `options/`, `upload/`, `generate/`). The client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`.
 */
export type Endpoint7 = string;
/**
 * One cell. `v` is the raw value (scalar, money, phone, or null), already masked when the column is masked. `text` is server-formatted display text; `formatted` is the server display string for client formats (always present for money). A masked cell (`masked: true`) is `{v: mask}` plus at most `class`, `color` and `icon`; every key that could carry or rebuild the raw value (`formatted`, `text`, `href`, `tooltip`, `popover`, `copy`, `filter`, `highlight`, `items`, `media`, `props`, `id`, ...) is rejected (§6a.3).
 */
export type Cell1 = {
  v?:
    | ((string | boolean | null) | SafeInteger)
    | Money1
    | Phone1
    | ((string | boolean) | SafeInteger)[];
  text?: PlainText;
  format?: TextFormat;
  formatted?: PlainText;
  /**
   * `v` is a mask string; the raw value is not in the payload.
   */
  masked?: boolean;
  id?: Key1;
  /**
   * D90: on a `relation` cell (and its `items[].href`) a link only when it is a `localHref`, otherwise plain text; on a single relation, the related record's page; on a `count` or many relation, the related table page filtered by this record (`?filter[<name>]=<key>`), sent only when that page declares the filter, the key is a valid value of it and the actor may open the page, whether or not related rows exist.
   */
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
   * Quick filter applied from this cell (D90): `filter[name]=value` on the same table, shown only when the column has a `quick_filter` decoration naming `name` and the table declares that filter for the actor.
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
 * D77: one block, discriminated by `type`. `fields`, `media`, `activity`, `component`, `flow` (D228) and `changes` (D249) are detail blocks; `stat`, `table` and `chart` (D78) are the dashboard widgets unchanged (D14, D17, D55, D56, D72, D78). Any other `type` is invalid.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "block".
 */
export type DetailBlock =
  | DetailFieldsBlock
  | StatWidget
  | TableWidget
  | DashboardChart
  | DetailMediaBlock
  | DetailActivityBlock
  | DetailComponentBlock
  | DetailFlowBlock
  | DetailChangesBlock;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref15 = string;
/**
 * Same-origin absolute path under `/_xk/` for a lazily loaded widget (or a detail activity page, D99), without query or fragment. Segment-wise (`common.schema.json#/$defs/endpoint`): no `.` or `..` segment, no empty segment (`//`), no `%` at all (so no `%2e`, `%2f` or `%5c`), no `\`, no whitespace or control characters; the first segment is exactly `_xk` and the next one starts with `a-z` or `0-9`. A URL parser therefore cannot resolve it outside `/_xk/`. Transport: docs/dashboard.md, lazy widget transport. `GET` answers 200 with `#/$defs/tableWidgetResponse` (table widget), `#/$defs/statWidgetResponse` (lazy stat, D56), `#/$defs/chartWidgetResponse` (lazy chart, D78), `#/$defs/listWidgetResponse` or `#/$defs/progressWidgetResponse` (D119), or 403/404 with an empty body or `common.schema.json#/$defs/errorBody`.
 */
export type WidgetUrl4 = Endpoint;
/**
 * D249 item 10: the fields one change-log entry changed, for the actor (fields the actor may not see are absent, masked ones carry no value). `created` items have no `old`, `deleted` items no `new`. Items follow the field declaration order; names are unique within the block (`check:schema`). Send it only to renderers pinned on 1.9.0 or later.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "changesBlock".
 */
export type DetailChangesBlock = {
  type: "changes";
  id: Identifier;
  /**
   * Server-localized block title, not empty; without it the block has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  event: "created" | "updated" | "deleted";
  /**
   * @maxItems 200
   */
  items: DetailChangesItem[];
};
/**
 * The Markdown asked for, or, when it is longer than 200000 code points, its outline: each section's index, heading and depth, to read one at a time.
 *
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "readDocResult".
 */
export type DevReadDocResult = {
  [k: string]: unknown | undefined;
} & {
  page: string;
  title: string;
  markdown?: string;
  /**
   * @maxItems 5000
   */
  outline?: {
    section: number;
    heading: string;
    depth: number;
  }[];
};
/**
 * `shared.xk.layout` (§8.5). `kind` picks the page chrome: `app` (signed-in shell with sidebar and topbar), `guest` (public pages that are not auth pages) and `auth` (sign-in, registration, password reset, email verification and two-factor pages: a centered card without app navigation). `auth` allows only `brand`, `showLocaleSwitcher` and `showThemeToggle`; `topbar`, `showNotifications` and `collapsibleSidebar` are invalid with it. A form with an `auth.*` preset is always rendered with `kind: "auth"`: the server must send it for those pages, overriding any global layout (docs/decisions.md, D18); without `shared.xk.layout` the client falls back to `auth` for them, and renders every other page in `guest`, never inferring `app` from `user` (D65). A server SHOULD send `layout` on every page. Page-level chrome (breadcrumbs, back) is `$defs/page`. Named slot zones: `brand`, `sidebar`, `headerLeft`, `topbar`, `breadcrumbs`, `actions`, `footer`.
 */
export type Layout = {
  [k: string]: unknown | undefined;
} & {
  kind: "app" | "guest" | "auth";
  showLocaleSwitcher?: boolean;
  showNotifications?: boolean;
  showThemeToggle?: boolean;
  collapsibleSidebar?: boolean;
  brand?: LayoutBrand;
  topbar?: TopbarItem[];
};
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref16 = string;
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "slot".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "slot".
 */
export type LayoutSlot =
  "brand" | "sidebar" | "headerLeft" | "topbar" | "breadcrumbs" | "actions" | "footer";
export type MenuEntry = MenuItem | MenuGroup | MenuDivider;
export type MenuItem = {
  [k: string]: unknown | undefined;
} & {
  type: "item";
  id: Identifier;
  title: PlainText;
  icon?: Icon;
  href: Href1;
  external?: boolean;
  method?: "get" | "post";
  target?: ("_self" | "_blank") | null;
  badge?: Badge;
  active?: boolean;
  children?: MenuEntry[];
};
/**
 * Server-resolved link. Only app-relative paths, query or fragment references, http(s), mailto: and tel: are allowed; script-capable schemes and protocol-relative `//host` (or `/\host`) are rejected. Control characters (C0, DEL, C1) and whitespace (including NBSP, U+2028 and U+FEFF) are rejected anywhere in the string: URL parsers strip tab and newline, so `/\t/host` would otherwise resolve to `//host`. Spaces in a path or query are sent percent-encoded (`%20`).
 */
export type Href1 = string;
/**
 * `shared.xk.menu` (§8.4): the menu tree after the server ran canSee, canSeeWhen and badge callbacks. An entry the actor may not see is absent.
 */
export type Menu = MenuEntry[];
/**
 * Primary key of a row or model as the server exposes it. A string key is never `.` or `..` and never contains `/` or `\`: the client appends keys to endpoints as one percent-encoded path segment and puts them into row links and page URLs, `encodeURIComponent` leaves dot segments unchanged, and `localHref` rejects the `%2F` and `%5C` a slash or backslash would become. Path-like identifiers (file paths, nested slugs) need another key. The update target of a model form is exactly `endpoint + "/" + encodeURIComponent(String(key))` (D25): `endpoint` never ends with `/` and is never `/`, the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `#/$defs/localHref`. An integer key is a JSON number within the IEEE 754 safe range, |n| <= 2^53-1 (`#/$defs/safeInteger`, D57): a larger number reaches a JavaScript client as a different id, so `PUT {endpoint}/{key}` could target another record. An id that can exceed 2^53-1 is sent as a string key of its decimal digits (`"9007199254740993"`), never as a number. A client sends a key back with the JSON type it received.
 */
export type Key2 = SafeInteger | string;
/**
 * Inertia page object of every xitekit page (docs/decisions.md, D16): the generic envelope (`envelope.schema.json`) with `component: "Xitekit"` for every kind (form, table, dashboard, detail; auth and profile pages are forms with a `preset`). The page payload is always the prop `schema`; `xk` carries the shared props (`shared-props.schema.json`), `errors` the Inertia error bag, and a table page its first page of rows in `data`. Other props are not part of a xitekit page. A partial reload (`only: ["data"]`) answers the same envelope with `props` reduced to `errors` and, when asked for, `data` (`errors` required since D68) (`$defs/partialProps`). Lazy widget loads and modal form loads are plain JSON requests, never this envelope. HTTP error pages are the second component, `XitekitError`, with `$defs/errorPage` (D127).
 */
export type XitekitPage = InertiaPageEnvelope & {
  component: "Xitekit";
  props: XitekitPageProps | XitekitPartialProps;
  url: LocalHref17;
};
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "props".
 */
export type XitekitPageProps = {
  [k: string]: unknown | undefined;
} & {
  schema: XitekitPagePayload;
  data?: TableData2;
  xk: SharedProps;
  errors?: XitekitPageErrors;
};
/**
 * The page payload, discriminated by `kind`. An unknown kind is invalid.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "payload".
 */
export type XitekitPagePayload = Form | Table | Dashboard | Detail;
/**
 * D86: entries of the user dropdown above sign-out; only with a signed-in `user` on `app` layout pages.
 *
 * @maxItems 20
 */
export type UserMenu =
  | []
  | [UserMenuItem | MenuDivider]
  | [UserMenuItem | MenuDivider, UserMenuItem | MenuDivider]
  | [UserMenuItem | MenuDivider, UserMenuItem | MenuDivider, UserMenuItem | MenuDivider]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ]
  | [
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
      UserMenuItem | MenuDivider,
    ];
/**
 * `shared.xk.layout` (§8.5). `kind` picks the page chrome: `app` (signed-in shell with sidebar and topbar), `guest` (public pages that are not auth pages) and `auth` (sign-in, registration, password reset, email verification and two-factor pages: a centered card without app navigation). `auth` allows only `brand`, `showLocaleSwitcher` and `showThemeToggle`; `topbar`, `showNotifications` and `collapsibleSidebar` are invalid with it. A form with an `auth.*` preset is always rendered with `kind: "auth"`: the server must send it for those pages, overriding any global layout (docs/decisions.md, D18); without `shared.xk.layout` the client falls back to `auth` for them, and renders every other page in `guest`, never inferring `app` from `user` (D65). A server SHOULD send `layout` on every page. Page-level chrome (breadcrumbs, back) is `$defs/page`. Named slot zones: `brand`, `sidebar`, `headerLeft`, `topbar`, `breadcrumbs`, `actions`, `footer`.
 */
export type Layout1 = {
  [k: string]: unknown | undefined;
} & {
  kind: "app" | "guest" | "auth";
  showLocaleSwitcher?: boolean;
  showNotifications?: boolean;
  showThemeToggle?: boolean;
  collapsibleSidebar?: boolean;
  brand?: LayoutBrand;
  topbar?: TopbarItem[];
};
/**
 * Opaque continuation token of one palette module (D79). The server re-runs the scoped query for every page; the cursor never widens the scope.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteCursor".
 */
export type PaletteCursor = string;
/**
 * Same-origin navigation target of an action: a redirect after a save, an auth step or a row command, a command `href`, a client action `url`, a row link, the Inertia page `url`. An app-relative path that starts with a single `/`, then an optional query and fragment; never a scheme (`https:`, `javascript:`, `data:`, `mailto:`), an absolute or protocol-relative URL (`//host`, `/\host`, `\\host`), a backslash, whitespace or a control character anywhere. Path segments are `pchar` (RFC 3986) and are never empty, `.` or `..`; a percent-escape in the path may not encode `.`, `/` or `\` (`%2e`, `%2f`, `%5c`), so neither a single percent-decoding nor URL-parser normalization can leave the app (a doubly encoded `%252f` stays valid; consumers decode once). Since D68 also breadcrumbs, back links, the layout brand `href`, stat card `href` and menu items without `external: true`. Display links that show data (cells, media, avatars, the brand logo, external menu items) keep `#/$defs/href`; protocol calls use `#/$defs/endpoint`.
 */
export type LocalHref17 = string;
/**
 * D127 (XIT-266): props of an HTTP error page, the Inertia component `XitekitError` (not `Xitekit`; see `#/$defs/errorPage`). `status` is the HTTP status of the answer (400 to 599). `message` is server-localized plain text for the visitor; on a `5xx` it is a generic text, never exception, query or trace text; `419` means the session or CSRF token expired (the renderer hands it to the app's session-expiry handling). `retryAfter` (whole seconds, 1 to 86400) only on `429` and `503`, present whenever the answer carries `Retry-After` (an HTTP-date converted to seconds, rounded up, at least 1, as D26). `reference` is an opaque support id the visitor can quote (a request or incident id), never exception or trace text. `xk` carries the shared props when the middleware shares them; `errors` is the Inertia error bag the adapter adds.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "errorProps".
 */
export type XitekitErrorProps = {
  status: number;
  message: PlainText;
  retryAfter?: number;
  reference?: string;
  xk?: SharedProps;
  errors?: XitekitPageErrors;
};
/**
 * D127: the Inertia page object of an HTTP error page: component `XitekitError` with `#/$defs/errorProps`. Plain-JSON calls under `/_xk/` keep the `errorBody` answers (D24, D26); this page is only for Inertia visits and full page loads.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "errorPage".
 */
export type XitekitErrorPage = InertiaPageEnvelope & {
  component: "XitekitError";
  props: XitekitErrorProps;
  url: LocalHref;
};
/**
 * Opaque handle of a temporary upload (D69): a handle as in D66 item 1 (at least 128 bits from a CSPRNG, or a reference with a MAC of at least 128 bits under a server-only key covering its bindings), bound to the actor and login session, the form id and the field name (D66 item 2 terms), single-use and short-lived. The client sends it back unchanged in the field value only and never parses it, puts it in a URL, persists it beyond the Inertia page object, or logs it.
 *
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "token".
 */
export type UploadToken = string;
/**
 * File name as the server keeps it, for display: a base name (no `/`, `\\`, control character or leading dot), never trusted from the client's part and never a storage path.
 */
export type UploadFileName = string;
/**
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "item".
 */
export type FileValueItem = KeptMedia | NewUpload;
/**
 * Value of a `file` or `media_gallery` field (D69). A `file` without `multiple` is `null` or one item; a `file` with `multiple: true` and a `media_gallery` are a list of items (`[]` when empty; `null` is refused), in the user's order. Items are unique by the key the server resolves; at most `maxFiles` when the field has it, and never more than 1000.
 *
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "value".
 */
export type FileValue = null | FileValueItem | FileValueItem[];
/**
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "fileName".
 */
export type UploadFileName1 = string;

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
  "change-log"?: ChangeLogEntry;
  column?: Column;
  command?: Command;
  common?: Common;
  dashboard?: Dashboard;
  detail?: Detail;
  "dev-mcp"?: DevMcpServer;
  diff?: Diff;
  envelope?: InertiaPageEnvelope;
  field?: Field;
  filter?: Filter;
  form?: Form;
  i18n?: I18NDictionary;
  layout?: Layout;
  menu?: Menu;
  money?: Money1;
  notifications?: NotificationsPage;
  options?: OptionsResponse;
  page?: XitekitPage;
  phone?: Phone1;
  reveal?: RevealResponse;
  search?: SearchSpec;
  selection?: Selection;
  "shared-props"?: SharedProps;
  "table-data"?: TableData1;
  table?: Table;
  upload?: UploadResponse;
  "validation-error"?: ValidationError;
}
/**
 * Keys shared by every form, with or without a preset.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "body".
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
   * Initial values keyed by field name. Masked fields carry the mask string. Complex types are structured JSON (money, phone, translatable). A password input (`type: "text"`, `inputType: "password"`, and the `<name>_confirmation` input of a field with `confirmation: true`) is never pre-filled: its value is absent, `""` or null, also when the form is shown again after a failed submit (docs/decisions.md, D20; `check:schema`). Other values may carry the submitted input there; there is no separate old-input bag.
   */
  values: {};
  /**
   * Input names MUST be unique within a form: no two fields share a `name`, and a `text` field with `confirmation: true` also owns `<name>_confirmation`, which no other field may use (docs/decisions.md, D28). Values, errors and re-sent input are keyed by name. JSON Schema cannot express this across items; it is a backend and renderer requirement. A renderer that receives a form whose input names repeat renders no input and nothing that can submit (fail closed, D51).
   */
  fields: Field[];
  /**
   * D84: UX hints per field; the server is the source of truth. Vocabulary (also for a field's own `rules`): `required`, `min:<n>`, `max:<n>`, `between:<n>,<m>` (`n`, `m` safe integers or canonical decimals, `n <= m`; a length in code points for a text input, the value for a number input, the item count for a list value), `email`, `url`, `integer`, `numeric`, with the grammar and the meaning of an empty value in D84. Only `required` may block a submit; other rules only show messages. A renderer ignores an unknown rule, a rule with a malformed parameter and a name that is no visible input of the form (rules of a field hidden by `displayIf` or `visible: false` never apply). A server sends only rules its own validation enforces for that input (never stricter), and never a rule that reveals data (no `in:`, `regex:`, `unique`, `exists`).
   */
  rulesClient?: {
    [k: string]: string[] | undefined;
  };
  submit?: FormSubmit;
  can?: Can;
  locked?: LockedState;
  i18n?: string;
  /**
   * D123: wizard steps, in order. Each step lists top-level field names; together they name every top-level field exactly once. The renderer keeps all values in memory (no server state), checks a step before moving on (client rules, D84, and the live `validate` call of D70 per field when it uses live validation) and saves all values with one submit; after a 422 it opens the first step with an error. Not on `auth.*` and `profile.*` presets.
   *
   * @minItems 2
   * @maxItems 10
   */
  steps?:
    | [FormStep, FormStep]
    | [FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep]
    | [FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep, FormStep]
    | [
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
        FormStep,
      ];
}
/**
 * The model being edited. The update target is exactly `endpoint + "/" + encodeURIComponent(String(model.key))` (D25): `endpoint` never ends with `/` and is never `/`, the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref` (`check:schema` checks it).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "model".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "model".
 */
export interface FormModel {
  key: Key;
  label?: PlainText;
  updatedAt?: Instant;
  version?: LockVersion;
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
  /**
   * Ask before closing the form while it is dirty (D73: values differ from the loaded ones, or an upload of D69 is pending or unsaved). Applies to every form of a modal stack, children included.
   */
  confirmDirtyClose?: boolean;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "page".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "page".
 */
export interface FormPage {
  redirectAfterSave?: LocalHref;
  breadcrumbs?: Breadcrumb[];
  /**
   * Explicit back link of the page: a same-origin `localHref` (D68; was a display link, D46). `null` hides it.
   */
  back?: {
    href: LocalHref;
  } | null;
  /**
   * D73: ask before leaving the page while the form (or a modal stacked on it) is dirty: an in-app visit with `ui.state.unsaved_changes`, an unload with the browser's own prompt. Default `true` for a page form (`profile.*` presets included); ignored on an `auth.*` preset, which is never guarded. `false` turns the guard off.
   */
  confirmDirtyLeave?: boolean;
}
/**
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "breadcrumb".
 */
export interface Breadcrumb {
  title: PlainText;
  href?: LocalHref1;
}
/**
 * Extra input attributes. Event-handler names (`on*`) and `style` are rejected.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "attrs".
 */
export interface Attrs {
  [k: string]: string | boolean | SafeInteger | undefined;
}
/**
 * UI hints computed by server policies. Only booleans; the server re-checks every call (§6a.7). `can.<commandKey>: false` hides the table command with that key; `can` never shows a command the server did not send (D43). Keys follow the command `key` pattern (a `-` is allowed after the first character, e.g. `mark-paid`), so every command key can be named.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "can".
 */
export interface Can {
  [k: string]: boolean | undefined;
}
/**
 * Choice for select, checkbox, radio and async options.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "option".
 */
export interface Option {
  /**
   * A string, a boolean or a safe integer (D68).
   */
  value: (string | boolean) | SafeInteger;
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
 * Where async options come from: `GET {endpoint}/options/{options}` (exactly `endpoint + "/options/" + encodeURIComponent(String(options))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "source".
 */
export interface OptionsSource {
  options: Name;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "relation".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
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
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "state".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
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
 * Reference to a form opened by a `modal` command (D59), with an optional presentation override. The client loads the form with a plain JSON `GET` of its endpoint: `endpoint` when present, otherwise `/_xk/form/` + `encodeURIComponent(form)` (D25, the path of every fixture). The query carries `key` (the row key of a row command, `model.key` of a detail page; none for a global command, which creates; none either for a detail-page command whose ref has `keyless`, D95) and `fill[<name>]` for each entry of `fill` (`form.schema.json#/$defs/loadRequest`). The answer is a bare form (`form.schema.json`), never an Inertia page. On the `create` and `edit` refs of a form field it may also carry `fillFrom` and the `parent` handle of a child form (D73).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "formRef".
 */
export interface FormRef {
  form: Identifier;
  endpoint?: Endpoint1;
  /**
   * Presentation override of the loaded form: `modal` (dialog) or `slideover` (drawer). `page` is not loaded as a modal: a renderer shows it as `modal`; a command that opens a form page is a `link` (D59).
   */
  mode?: "modal" | "slideover" | "page";
  /**
   * Prefill map, sent as `fill[<name>]=<v>` on the load request with the encoding of D58 (booleans `1`/`0`, `null` empty). `$q` is replaced by the current search text. The server still applies its fill allowlist (§6a.6): names the form does not have, read-only, hidden and masked fields are ignored.
   */
  fill?: {
    [k: string]: string | boolean | null | SafeInteger | undefined;
  };
  /**
   * D73: prefill from the opening form's current values: child field name → field name of the opening form. The client sends each as `fill[<child name>]` with the D58 encoding of the parent field's current value (an object is not sent); on the same child name `fillFrom` wins over `fill`. Only on the `create` and `edit` refs of an `async_select` field (`check:schema`). The fill goes into the load query, so a source is key-like: `select`, `async_select`, `radio`, `checkbox`, `boolean`, `datetime`, `time` or a number `text`, never masked, `sensitive` or `visible: false` (`check:schema`). The values are untrusted fill: the server applies its fill allowlist (§6a.6).
   */
  fillFrom?: {
    [k: string]: Name | undefined;
  };
  parent?: ParentHandle;
  /**
   * D95: load the form with no `key` (the form creates). Only on the `modal` ref of a `scope: "global"` command; it matters on a detail page's `buttons`, whose commands otherwise send the page's `model.key`. The owner of an owner-scoped create form travels in `endpoint`, preferably a create-only form endpoint, that the server re-authorizes on every call. `false` is the default. `true` is invalid on row and bulk commands, column refs and form field refs (`check:schema`). Send it only to renderers pinned on 0.6.0-alpha.17 or later.
   */
  keyless?: boolean;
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
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "submit".
 */
export interface FormSubmit {
  label?: PlainText;
  icon?: Icon;
  method?: "post" | "put";
}
/**
 * Opaque handle for state the client must not change (§8.3.1): table state (the selection and the run on it) or locked form values. The server reads that state from its own storage, never from the request body or the Referer. Issued only by the backend that owns the table or form, as at least 128 CSPRNG bits or a server-MACed reference with nothing readable in clear, bound to actor, login session, target, use and (for a form) record; the client returns the latest one unchanged and never persists it outside the Inertia page object. `expiresAt` is a hint; the server is authoritative. Without a token the server uses its stored state; a token it cannot resolve is refused (a run: 422 under the command key; a form: a failed save, never a 409), never answered by trusting the body (D66).
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "lockedState".
 */
export interface LockedState {
  token: string;
  expiresAt?: Instant1;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "step".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "step".
 */
export interface FormStep {
  id: Identifier;
  title: PlainText;
  description?: PlainText;
  /**
   * @minItems 1
   */
  fields: [Name, ...Name[]];
}
/**
 * Secondary links of an `auth.*` preset page: `forgot` ("Forgot password?", label `auth.login.forgot_link`) and `register` ("Create an account", label `auth.login.register_link`). A link that is absent MUST NOT be rendered: that is how a backend switches off registration or password reset. The client never builds these URLs itself. Each is a `navHref` (D21): a same-origin `localHref` or an absolute `https://` URL (an external identity provider); navigation only, never a submit target. Only on `auth.*` presets.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authLinks".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authLinks".
 */
export interface AuthLinks {
  forgot?: NavHref;
  register?: NavHref;
}
/**
 * D76: the actor's two-factor state on a `profile.twofactor` form, and the actions the server offers now (absent, not hidden: an action the policy forbids, such as `disable` for an actor who must use two-factor, is not listed). `disabled` offers only `enable`; `enabled` offers `disable` and `regenerate`, either or both or neither. Each action is a plain-JSON `POST {endpoint}/enable|disable|recovery-codes` with the form's `{values}` (re-authentication); `enable` is followed by `POST {endpoint}/confirm` with `{values: {code}}`. Answers: `auth.schema.json#/$defs/twoFactorResponse`, always `Cache-Control: no-store`. The TOTP secret, a pending setup and recovery codes are never part of this state.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "twoFactorState".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "twoFactorState".
 */
export interface TwoFactorState {
  status: "disabled" | "enabled";
  /**
   * @maxItems 2
   */
  actions:
    | []
    | ["enable" | "disable" | "regenerate"]
    | ["enable" | "disable" | "regenerate", "enable" | "disable" | "regenerate"];
  /**
   * Unused recovery codes, only when `enabled`. A renderer MAY warn when it is low (`auth.profile.twofactor.recovery_low` at 3 or fewer).
   */
  recoveryCodesLeft?: number;
}
/**
 * D215: one external identity provider of an `auth.login` page.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authProvider".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authProvider".
 */
export interface AuthProvider {
  /**
   * The provider id: `google` and `telegram` have a built-in brand mark; `github`, `microsoft` and `apple` are reserved for later marks.
   */
  id: string;
  /**
   * The button text and accessible name, plain text (default wording `auth.login.provider`, "Continue with {provider}").
   */
  label: string;
  href: LocalHref2;
  icon?: Icon1;
}
/**
 * D215: the actor's sign-in providers on a `profile.social` form, and the action the server offers now for each (absent, not hidden: an action the policy forbids, such as `unlink` of the last way to sign in or `link` of Telegram without two-factor, is not listed). Each action is a plain-JSON `POST {endpoint}/link|unlink` with `{values, provider}` (the form's re-authentication and the provider id). Answers: `auth.schema.json#/$defs/socialResponse`, always `Cache-Control: no-store`. The identity's subject at the provider, its tokens and its raw claims are never part of this state (closed objects).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "socialState".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "socialState".
 */
export interface SocialState {
  /**
   * @minItems 1
   * @maxItems 8
   */
  providers:
    | [SocialProvider]
    | [SocialProvider, SocialProvider]
    | [SocialProvider, SocialProvider, SocialProvider]
    | [SocialProvider, SocialProvider, SocialProvider, SocialProvider]
    | [SocialProvider, SocialProvider, SocialProvider, SocialProvider, SocialProvider]
    | [
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
      ]
    | [
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
      ]
    | [
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
        SocialProvider,
      ];
}
/**
 * D215: one provider on a `profile.social` form. `linked` offers at most `unlink` and may show `account` and `linkedAt`; `unlinked` offers at most `link` and shows neither.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "socialProvider".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "socialProvider".
 */
export interface SocialProvider {
  /**
   * The provider id, as in `authProvider.id`.
   */
  id: string;
  /**
   * The provider's name, plain text.
   */
  label: string;
  status: "linked" | "unlinked";
  /**
   * Display text of the linked identity only, as the server chose it (a masked email, a name or `@username`): never the subject id at the provider, a URL or a token (`check:schema` refuses digits only, `://` and a dotted token).
   */
  account?: string;
  linkedAt?: Instant2;
  /**
   * @maxItems 1
   */
  actions: [] | ["link" | "unlink"];
}
/**
 * D241: the authorization request an `auth.consent` page asks the actor to approve. Closed: the OAuth query itself (`state`, `code_challenge`, the full redirect URI, `scope`, `resource`) never travels in props; the server stored it under `request` when it validated it. The actor approves or denies with a plain-JSON `POST {endpoint}` of `{values, request, decision, level}` answered by `auth.schema.json#/$defs/consentResponse`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "consentState".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "consentState".
 */
export interface ConsentState {
  /**
   * The opaque id of the stored authorization request (at least 128 bits from a CSPRNG, base64url), bound to the actor and the login session, single use, at most 10 minutes.
   */
  request: string;
  client: McpClient;
  redirectHost: McpHost1;
  /**
   * Every redirect URI of the client is a loopback address: the renderer warns that the agent runs on this computer.
   */
  loopbackOnly: boolean;
  /**
   * Display text naming the signed-in actor, as the user menu shows it.
   */
  account: string;
  /**
   * The three levels in order; `allowed: false` for a level above the actor's cap.
   *
   * @minItems 3
   * @maxItems 3
   */
  levels: never[];
  requested: McpLevel;
  /**
   * The levels whose approval needs the form's re-authentication field (D243 item 6).
   */
  reauth: ("write" | "full")[];
  /**
   * How many days a connection at each level lasts at most before the actor approves it again.
   */
  grantDays: {
    read: number;
    write: number;
    full: number;
  };
}
/**
 * D241: an AI agent (an OAuth client) as the actor sees it. `name` is display text the server sanitised (no control or bidirectional characters, at most 100 characters), self-asserted by the agent; `clientHost` is the host of the client metadata document URL, or for a registered client the host of its redirect URI (never a self-asserted `client_uri`), in A-labels; `verified` only as D243 item 4 allows, recomputed on every load.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpClient".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpClient".
 */
export interface McpClient {
  name: string;
  clientHost: McpHost;
  verified: boolean;
}
/**
 * D242: the actor's MCP access on a `profile.mcp` form: personal tokens and connected agents, and what the server offers now (absent, not hidden). Every action is a plain-JSON `POST` with `X-Xitekit: 1` and CSRF: `{endpoint}/tokens` with `{values, name, level, days}`, `{endpoint}/tokens/{id}/level` and `{endpoint}/connections/{id}/level` with `{values, level}`, `{endpoint}/tokens/{id}/revoke` and `{endpoint}/connections/{id}/revoke` with `{}`. Answers: `auth.schema.json#/$defs/mcpResponse`, always `Cache-Control: no-store`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpState".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpState".
 */
export interface McpState {
  /**
   * The MCP endpoint an agent connects to, absolute https without a query or fragment (the one absolute URL this state carries).
   */
  mcpUrl: string;
  /**
   * The highest level the actor may hold now; `none` while the actor may hold no MCP access (the page then offers only `revoke`).
   */
  maxLevel: "none" | "read" | "write" | "full";
  /**
   * @maxItems 100
   */
  tokens: McpToken[];
  /**
   * @maxItems 100
   */
  connections: McpConnection[];
  limits: {
    /**
     * How many personal tokens the actor may hold.
     */
    tokens: number;
    /**
     * The longest lifetime a new token may have, by level.
     */
    maxDays: {
      read: number;
      write: number;
      full: number;
    };
  };
  /**
   * `create` while the actor may create a token now.
   */
  actions: "create"[];
  /**
   * How create and a raise re-authenticate: `code` (the form carries a `code` field), `password` (a current-password input) or `signin` (a primary sign-in within the last 5 minutes; no field).
   */
  reauth: "code" | "password" | "signin";
}
/**
 * D242: a personal MCP token of the actor. The secret is never part of it: only `prefix`, at most its first 14 characters.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpToken".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpToken".
 */
export interface McpToken {
  id: Key;
  name: string;
  level: McpLevel1;
  /**
   * The fixed prefix and at most the first 4 characters of the secret.
   */
  prefix: string;
  createdAt: Instant1;
  lastUsedAt?: Instant1;
  expiresAt: Instant1;
  /**
   * What the server offers now: `level` changes the level (to any level up to `maxLevel`), `revoke` ends it.
   */
  actions: ("level" | "revoke")[];
}
/**
 * D242: an AI agent the actor connected through OAuth (one grant). No token, code or redirect URI is part of it.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpConnection".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "mcpConnection".
 */
export interface McpConnection {
  id: Key;
  client: McpClient;
  level: McpLevel1;
  createdAt: Instant1;
  lastUsedAt?: Instant1;
  expiresAt: Instant1;
  /**
   * What the server offers now: `level` changes the level (to any level up to `maxLevel`), `revoke` ends it.
   */
  actions: ("level" | "revoke")[];
}
/**
 * D254: where the actor is signed in now, on a `profile.sessions` form. Every action is a plain-JSON `POST` with `X-Xitekit: 1` and CSRF and the re-authentication field in `values`: `{endpoint}/{id}/end` ends one sign-in and `{endpoint}/end-others` every one but this. Answers: `auth.schema.json#/$defs/sessionsResponse`, always `Cache-Control: no-store`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "sessionsState".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "sessionsState".
 */
export interface SessionsState {
  /**
   * How both actions re-authenticate: `code` (the form carries a `code` field), `password` (a current-password input) or `signin` (the actor proved who they are in this very sign-in within the last 5 minutes, never by a remember-me cookie; no field).
   */
  reauth: "code" | "password" | "signin";
  /**
   * The current one first, then by last activity, the newest first.
   *
   * @minItems 1
   * @maxItems 50
   */
  items: [SignIn, ...SignIn[]];
  /**
   * How many sign-ins the 50 items leave out; absent when none.
   */
  more?: number;
  accessHref?: LocalHref3;
  /**
   * Always `end_others`: a sign-in may be alive and in no list yet.
   *
   * @minItems 1
   */
  actions: ["end_others", ..."end_others"[]];
}
/**
 * D254: one place where the actor is signed in now. `id` names it in this list only: it is random, is neither the session id nor a part or hash of one, and lets nobody in.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "signIn".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "signIn".
 */
export interface SignIn {
  /**
   * A random name of at least 128 bits. At most 36 characters, so a 40-character session id does not fit.
   */
  id: string;
  /**
   * True on the sign-in this page was loaded with; exactly one item, the first.
   */
  current: boolean;
  client: SignInClient;
  /**
   * The last IP address as the server sees the client, in text form. Absent where the server knows only its proxy's.
   */
  address?: string;
  /**
   * Where the address is, as the application words it, such as `Kyiv, Ukraine`.
   */
  place?: string;
  signedInAt?: Instant3;
  rememberedUntil?: Instant4;
  lastActiveAt: Instant5;
  /**
   * `end` on every item but the current one, which offers nothing: signing out here is the menu's sign-out.
   */
  actions: "end"[];
}
/**
 * D254: the browser of a sign-in, reduced by the server to names it knows. Never the user agent string, a version or a model; an unknown browser or system is absent. A hint, never used for a decision.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "signInClient".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "signInClient".
 */
export interface SignInClient {
  /**
   * Product name, such as `Chrome` or `Samsung Internet`. Not translated.
   */
  browser?: string;
  /**
   * Product name, such as `Windows` or `iOS`. Not translated.
   */
  system?: string;
  device: "desktop" | "phone" | "tablet" | "unknown";
}
/**
 * Rules for a form with a `preset`: a page without a model, posting to `/_xk/auth/*` or `/_xk/profile/*`. A failed submit by an Inertia visit answers 303 See Other back to the form page, and the next visit carries the errors in `props.errors` (D20); a JSON client gets 422 (`validation-error.schema.json`). Success is a redirect (`auth.schema.json#/$defs/response`), except on `profile.twofactor`, whose actions are plain-JSON calls answered by `auth.schema.json#/$defs/twoFactorResponse` (D76), on `profile.social`, answered by `auth.schema.json#/$defs/socialResponse` (D215), on `auth.consent`, answered by `auth.schema.json#/$defs/consentResponse` (D241), on `profile.mcp`, answered by `auth.schema.json#/$defs/mcpResponse` (D242), and on `profile.sessions`, answered by `auth.schema.json#/$defs/sessionsResponse` (D254); `auth.confirm` answers a JSON client `204` (D253). Every `password` or `email` text input declares `autocomplete`. No field is required by any preset except the re-authentication field of `profile.twofactor` (D76), `profile.social` (D215) an `auth.consent` that re-authenticates (D241) the password of `auth.confirm` (D253) and the `code` of `auth.browser` (D256): an `auth.login` without the `remember` checkbox conforms (D31). A rate-limited submit answers like a failed one: 303 with the message under `email` on `auth.*` presets (`phone` on a phone form, `code` on a code page, D109, and on `auth.browser`, D256; `password` on `auth.confirm`, D253) for an Inertia visit, 429 with `Retry-After` and `{message}` for a JSON client (D26, D27). An `auth.*` form identifies the account by `email` or by `phone` (a `type: "phone"` field, D109), never both on `auth.login`, `auth.forgot` or a phone sign-up (an email sign-up may carry a contact phone); a phone sign-up has no password input and a number form no `one-time-code` input; a code page (`auth.otp`, or an `auth.reset` with a `one-time-code` input) carries neither identifier and has a `code` text input with `autocomplete: "one-time-code"`; one-time codes (every `one-time-code` input on `auth.*` and `profile.*` forms, and `code` on `auth.otp` and `auth.browser`) are never echoed. A field the server adds that no dictionary row labels (docs/dashboard.md, "Field labels") MUST carry `label` (D29).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "presetRules".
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
 * `POST {endpoint}` (create) or `PUT {endpoint}/{key}` (update). The update target is exactly `endpoint + "/" + encodeURIComponent(String(model.key))` (D25): the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`. Unknown, hidden (`visible: false`), readonly and masked values are ignored by the server. A modal or drawer form, and any JSON client, gets 422 with `validation-error.schema.json` on a failed save; a page-mode form submitted by an Inertia visit gets 303 back to its page and the errors in the next visit (D20). `locked`, when the form carried it, is returned unchanged; a token the server cannot resolve fails the save like a failed save (422, or the 303 of D20), never a 409 (D66).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "saveRequest".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "saveRequest".
 */
export interface FormSaveRequest {
  values: {};
  updatedAt?: Instant1;
  locked?: LockedState;
  version?: LockVersion;
}
/**
 * JSON answer of a successful save: always with `status` (`created` or `updated`, as the route declares), also for a page form without a preset submitted by a JSON client whose handler only redirects; a bare `{redirect}` is only the answer of the `auth.*` and `profile.*` presets (`auth.schema.json#/$defs/response`, D22, D46). An Inertia visit gets a 303 instead (D20).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "saveResponse".
 *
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
    version?: LockVersion;
  };
  redirect?: LocalHref;
  secret?: CreatedSecret;
}
/**
 * D74: a secret created by this save and shown once (an API key, a signing secret). Only in the JSON answer of a modal, drawer or other plain-JSON save, with `Cache-Control: no-store`; never in Inertia props, `xk.notify`, a flash, a redirect, a toast or a log, and never sent again. The renderer shows it once in a dialog with a copy control and `ui.secret.notice`, keeps it only in memory and drops it when the dialog closes (docs/security.md §5).
 */
export interface CreatedSecret {
  label: PlainText;
  value: string;
}
/**
 * 409: the lock did not match the stored model. `version`, when the model has one, else `updatedAt`, is the current lock token (D67). The response never carries the current values: they would have to pass the same visibility and masking as the form (§6a.6), or a 409 would bypass them. A client reloads the form instead of retrying with this lock.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "conflictResponse".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "conflictResponse".
 */
export interface FormConflictResponse {
  conflict: true;
  message?: PlainText;
  updatedAt?: Instant1;
  version?: LockVersion;
}
/**
 * `POST {endpoint}/resolve` (exactly `endpoint + "/resolve"`, D25) after a field with dependents changed. `key` (D94): the form's `model.key` when the form edits a stored record, absent otherwise; the server loads the record through the actor's scope and resolves with the load's field rules (order, refusals and the rules without `key` in D70 and D94). Send it only to peers on 0.6.0-alpha.16 or later.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveRequest".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveRequest".
 */
export interface FormResolveRequest {
  values: {};
  changed: Name;
  key?: Key;
}
/**
 * Only fields that changed, as full field specs, and value patches (dependent fields cleared).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveResponse".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resolveResponse".
 */
export interface FormResolveResponse {
  fields: Field[];
  values: {};
}
/**
 * `POST {endpoint}/validate` (exactly `endpoint + "/validate"`, D25) for live validation of one field. `key` (D70): the form's `model.key` when the form edits a stored record, absent otherwise; the server loads the record through the actor's scope and validates only what that record's save would write (order, refusals and the rules without `key` in D70). Send it only to peers on 0.6.0-alpha.2 or later.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "validateRequest".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "validateRequest".
 */
export interface FormValidateRequest {
  values: {};
  field: Name;
  key?: Key;
}
/**
 * Live validation result; an empty object means the field is valid.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "validateResponse".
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
 * D81: `POST {endpoint}/generate/{name}` (exactly `endpoint + "/generate/" + encodeURIComponent(name)`, D25) for a field with `generator`. `values`: the current form values without password inputs and their `_confirmation` twins, masked values, `sensitive` fields, hidden inputs and values held by a D66 `locked` state. `key` (D70): the form's `model.key` when it edits a stored record; without it the server generates as for a new record. Plain JSON with `X-Xitekit: 1` (D24) and CSRF, plus `X-Xitekit-Parent` in a child form (D73); never an Inertia visit.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "generateRequest".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "generateRequest".
 */
export interface FormGenerateRequest {
  values: {};
  key?: Key;
}
/**
 * D81: answer of `POST {endpoint}/generate/{name}`: `200` with `Cache-Control: no-store` and the generated `value` (plain text, at most the field's `maxLength`; a renderer drops a longer one). Failures: 400 without `X-Xitekit`, 404 when the field or its generator is unknown to this actor and form or the save would not write the field (D70 item 3) or a child-form handle is unresolvable (D73), 403 without the form's save ability, 422 `validation-error` when the generator needs an input it cannot get (keyed by that input, as a save would key it), 429 with `Retry-After` and `errorBody`, 401/419 session.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "generateResponse".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "generateResponse".
 */
export interface FormGenerateResponse {
  value: string;
}
/**
 * Query parameters of the modal load `GET {endpoint}?key=&fill[...]` (D59), as the server decodes them. `key`: the record to edit (a row key, a detail page's `model.key`); absent for a form that creates (a global command, or a `keyless` ref, D95). `fill`: prefill values from `formRef.fill` (D58 encoding), filtered by the server's fill allowlist (§6a.6) and never written to masked or read-only fields. The server loads the record through the actor's scope (404 outside it, 403 without the form's ability) and answers 200 with a bare `form.schema.json` (with `model` when `key` was given), 403/404 with an empty body or `errorBody`, 429 with `Retry-After`. An unknown `key` is 404; an unknown fill name is ignored.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "loadRequest".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "loadRequest".
 */
export interface FormLoadRequest {
  key?: Key;
  fill?: {
    [k: string]: string | string[] | undefined;
  };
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
  /**
   * Synthetic password of a sign-in case (`subject: "auth"`), provisioned by the runner through the backend's test adapter; never a real one.
   */
  password?: string;
  /**
   * A valid, unused password-reset token the runner provisions for this actor (D76 item 2, no bypass through a reset).
   */
  resetToken?: string;
  /**
   * The application's policy requires two-factor for this actor (D76 item 7): without a confirmed `twoFactor` the signed-in session is confined to the settings, and `disable` is never offered.
   */
  twoFactorRequired?: boolean;
  twoFactor?: CaseTwoFactor;
  phone?: Phone;
}
/**
 * Confirmed TOTP two-factor of the actor (D76), provisioned by the runner: the secret (RFC 4648 base32, at least 160 bits), the recovery codes in clear (the backend stores hashes) and the last accepted time step, if any. Synthetic values only; `check:cases` computes the codes a case submits from them.
 */
export interface CaseTwoFactor {
  secret: string;
  /**
   * @minItems 8
   * @maxItems 16
   */
  recoveryCodes:
    | [string, string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string, string, string, string]
    | [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ]
    | [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ]
    | [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ]
    | [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ]
    | [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ];
  /**
   * Last accepted TOTP time step (`floor(unix seconds / 30)`).
   */
  lastStep?: number;
}
export interface GeographicPhone {
  number: E164;
  country: CountryCode;
}
export interface NonGeographicPhone {
  /**
   * D114: E.164 with a non-geographic calling code and a national number of 7 to 12 digits (10 to 15 digits in total).
   */
  number: string;
  /**
   * D114: a non-geographic number has no region.
   */
  country: null;
}
/**
 * The `auth.login` page and its endpoint. A successful login answers the redirect to `challenge.url` while the actor has two-factor (D76 item 2).
 */
export interface CaseAuthPage {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * D236: the `profile.password` page and its endpoint. A password change is an actor change (docs/security.md §1): an Inertia submit of exactly `current_password`, `password` and `password_confirmation` by a signed-in actor; with the current password and a new one confirmed it answers `303` to `url`, keeps the actor signed in, and the first page visit after it pins `bodyValues {"/clearHistory": true, "/encryptHistory": true}`; any other submit answers `303` to `url` and changes nothing. Later logins check the new password. Modelled in email cases without `rememberDevice` and recorded mail.
 */
export interface CaseAuthPage1 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * The `auth.twofactor` page and its endpoint.
 */
export interface CaseAuthPage2 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * D106: the `auth.forgot` page and its endpoint. Every accepted request, for a known or an unknown email, answers the same: `200` `auth.schema.json#/$defs/response` `{redirect: forgot.url, message: auth.forgot.sent}` to a JSON client; `303` to `forgot.url` to an Inertia visit, whose next visit carries the message as one `success` toast in `xk.notify`.
 */
export interface CaseAuthPage3 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * D107: the `auth.register` page and its endpoint. A sign-up never signs in, and an email that already has an account answers exactly like a new one: `200` `auth.schema.json#/$defs/response` `{redirect: done, message: auth.register.sent}` to a JSON client; `303` to `done` to an Inertia visit, whose next visit carries the message as one `success` toast in `xk.notify`. A refused sign-up answers the same errors for both and never says the email is taken. `done` is a guest page (default `login.url`), never `home`.
 */
export interface CaseAuthRegister {
  url: LocalHref;
  endpoint: Endpoint;
  done?: LocalHref5;
  /**
   * D158: the lifetime in minutes of the sign-up link the adapter configures, 1 to 10080 (the largest step `at` gap is 7 days). A case that declares it (the required case `access/sign-up-link`) records mail (`effects.mail`): each accepted sign-up of a new email sends one link that opens the `auth.reset` page, whose submit finishes the sign-up with the password entered there.
   */
  linkMinutes?: number;
}
/**
 * The `auth.reset` page and its endpoint; the actor's `resetToken` is valid there once. `endsAt` is where a successful reset of an actor with two-factor sends the actor: `login` (default) or a fresh `challenge` (D76 item 2 allows both); never signed in.
 */
export interface CaseAuthReset {
  url: LocalHref;
  endpoint: Endpoint;
  endsAt?: "login" | "challenge";
}
/**
 * The `profile.twofactor` page and its form endpoint; its actions are `{endpoint}/enable`, `/confirm`, `/recovery-codes` and `/disable`.
 */
export interface CaseAuthPage4 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * Per-actor throttle of failed second-factor codes (at most 10 per 15 minutes): the challenge, `confirm` and code re-authentication share it.
 */
export interface CaseTwoFactorThrottle {
  maxFailures: number;
  windowSeconds: number;
}
/**
 * D111: the sign-in-by-code number form (D109 item 2) and its own endpoint. Every accepted submit answers `200` `auth.schema.json#/$defs/response` `{redirect: code.url, message: auth.otp.sent}` to a JSON client, or `303` to `code.url` with one `success` toast.
 */
export interface CaseAuthPage5 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * D111: the `auth.otp` code page and its endpoint (D109).
 */
export interface CaseAuthPage6 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * D111: the backend's per-number sending limits (D109 item 4) and failure budget (item 3), so `check:cases` can predict which codes the sender fake records (`effects.sms`). The case keeps every number under `failureBudget` failed code submits over the whole case (stricter than any window the backend uses) and sends at most one wrong code per pending request.
 */
export interface CaseAuthCodes {
  /**
   * At most one code per number in this many seconds, across purposes.
   */
  resendSeconds: number;
  /**
   * At most this many codes per number in 24 hours, across purposes.
   */
  dailyCap: number;
  /**
   * Failed code submits per number before its codes are locked (D109 item 3).
   */
  failureBudget: number;
}
/**
 * Dashboard page (docs/dashboard.md) as a backend would declare it. `url` is the page URL; a runner compares the page payload (`props.schema` of the Xitekit page, D16) with `expected.<actor>.schema.json`. Widgets keep their order; a widget whose `see` ability the actor lacks is absent from the payload.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "dashboard".
 */
export interface CaseDashboard {
  id: Identifier;
  title?: string;
  url: Endpoint3;
  grid?: DashboardGrid;
  widgets: CaseDashboardWidget[];
  /**
   * D100 page commands as the backend declares them, in order: each `button` is sent exactly as written to actors who have `see` (to every actor when `see` is absent), and is absent otherwise. A `modal` button carries `form`, the create form its endpoint (`modal.endpoint`, default `/_xk/form/{form}`) serves: a keyless `GET` of that endpoint answers exactly `form` to those actors, `403` to the others, `400` without `X-Xitekit`; any other form id under `/_xk/form/` answers `404` (XIT-251). With `owner` (D95) the endpoint is `/_xk/form/{form}/{owner}`: a load naming an owner outside the actor's scope or not in `owner.ids` answers `404` before the `403`, and an in-scope load answers the form with the loaded endpoint.
   */
  buttons?: {
    see?: string;
    button: Command & {
      scope?: "global";
      kind?: "link" | "modal";
    };
    form?: Form1;
    /**
     * D95 owner-scoped create form: the last path segment of the endpoint is the owner's id. The owner is in scope for an actor holding the case `scope.bypass`, or whose `attributes[actor]` equals it; `ids` lists every existing owner.
     */
    owner?: {
      actor: Name;
      /**
       * @minItems 1
       * @maxItems 20
       */
      ids:
        | [number]
        | [number, number]
        | [number, number, number]
        | [number, number, number, number]
        | [number, number, number, number, number]
        | [number, number, number, number, number, number]
        | [number, number, number, number, number, number, number]
        | [number, number, number, number, number, number, number, number]
        | [number, number, number, number, number, number, number, number, number]
        | [number, number, number, number, number, number, number, number, number, number]
        | [number, number, number, number, number, number, number, number, number, number, number]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]
        | [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ];
      /**
       * D147: the save of the owner-scoped form inserts one row into `table` with the owner id from the path in `column` and every non-file form field in the column of the same name (absent values `null`), and answers exactly `{status: "created"}`; `effects.db.<table>` lists exactly those rows. Values and query parameters never choose the owner.
       */
      store?: {
        table: Name;
        column: Name;
      };
    };
  }[];
}
/**
 * Widget grid on wide screens. `cols` is the number of columns every widget `span` is measured in; without `grid` it is 12. The client may reflow to fewer columns on narrow screens, keeping the proportions.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "grid".
 */
export interface DashboardGrid {
  /**
   * Number of columns of the widget grid, 1–12. Every `span` on the page counts in these columns and must be <= `cols` (checked by `check:schema`; JSON Schema cannot compare the two).
   */
  cols: number;
}
/**
 * Stat computed by the server from `value` over the resource rows inside the actor scope. With `url` it is lazy (D56): the page sends no value and a JSON `GET {url}` answers `{value}`, `403` without `see`, `400` without `X-Xitekit`, re-checked on every request including refreshes (`refreshMs`, D110).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "statWidget".
 */
export interface CaseStatWidget {
  type: "stat";
  id: Identifier;
  label: string;
  see?: Ability1;
  span?: GridSize;
  value: CaseAggregate;
  url?: WidgetUrl;
  refreshMs?: number;
}
/**
 * Row condition: column equals one of the values.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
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
 * Lazy table widget serving the case `table`, under its own `tableId` and `endpoint`: a widget table never reuses the id of a full-page table (D17), so selection state is never shared. `GET {url}` answers 200 with `dashboard.schema.json#/$defs/tableWidgetResponse`, 403 for an actor without `see`, 404 for an unknown widget, 400 without the `X-Xitekit: 1` header.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "tableWidget".
 */
export interface CaseTableWidget {
  type: "table";
  id: Identifier;
  title?: string;
  see?: Ability;
  span?: GridSize;
  url: WidgetUrl;
  tableId: Identifier;
  endpoint: Endpoint;
  features?: TableWidgetFeatures;
}
/**
 * Opt-in interactive controls of a table widget; every flag defaults to `false`, and an absent `features` means all off. With a flag off the client MUST NOT render that control and the server MUST NOT require it: it serves the first page with the table's default sort, no filters and no search, and ignores the matching query parameters on the lazy `url` (`page` and `perPage`; `sort`; `filter[...]`; `search`, `search[...]` and `strict`), listing each in `meta.ignored` with reason `disabled`. With a flag on, the client sends that state as query parameters on the lazy `url` under the table URL contract (§8.1) and replaces the widget's page with the answer. Row links, row commands and reveal work regardless of the flags; row reordering needs `reorder: true` (D92). Bulk commands, the row checkboxes and `meta.selection` are used only with `selection: true`; selection state stays keyed by `table.id` plus actor (Q17). With `history: true` (D72, lazy widgets only) that state is also kept in the page URL under the namespace `{id}[`, so it survives a reload and back/forward; without it the state lives only in the renderer.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "tableFeatures".
 */
export interface TableWidgetFeatures {
  pagination?: boolean;
  sort?: boolean;
  filters?: boolean;
  search?: boolean;
  selection?: boolean;
  /**
   * D72: keep the widget's state (page, perPage, sort, filters, search, strict of the enabled features) in the page URL under the namespace `{id}[` (the widget id), so a reload, back/forward or a shared link restores it. The renderer replaces the current history entry and the Inertia page `url` without a request to the page URL, and reads the namespaced keys back on load to send them on the lazy `url` as bare parameters. Off by default. Lazy widgets only.
   */
  history?: boolean;
  /**
   * D92: row reordering in a lazy widget whose table has `sortableRows`: the drag handle and move up/down, each sent as `POST {table.endpoint}/reorder` with `{op: "order", keys}` naming only rows on screen, as a plain JSON call (D34, D52). Active only while the rows are in the default order (`meta.sort` equals `sort.default`, `meta.filters` and `meta.search.fields` are `{}`, `meta.search.term` is empty, and `sort.default` is not descending); otherwise disabled with `ui.table.reorder_default_order`. After every answer except 401/419 the widget re-requests its `url` (not before `Retry-After`). A server sends it only when the default order is the order column. Off by default. Lazy widgets only.
   */
  reorder?: boolean;
}
/**
 * D78 lazy chart (XIT-251 b): one series counting the scoped resource rows per value of `groupBy.column`, labels in `groupBy.values` order. The page sends the widget without data; a JSON `GET {url}` answers `{labels, series: [{key, label, values}]}` inside the actor scope, `403` without `see`, `400` without `X-Xitekit`, on every request including refreshes (`refreshMs`).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "chartWidget".
 */
export interface CaseChartWidget {
  type: "chart";
  id: Identifier;
  title: string;
  chart: "bar" | "line";
  see?: Ability;
  span?: GridSize;
  url: WidgetUrl;
  refreshMs?: number;
  groupBy: {
    column: Name;
    /**
     * @minItems 1
     * @maxItems 20
     */
    values:
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string, string]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ]
      | [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ];
  };
  series: {
    key: Identifier;
    label: string;
  };
}
/**
 * `POST {endpoint}/buttons/{key}` (exactly `endpoint + "/buttons/" + encodeURIComponent(String(key))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25) for a row or global `action` command (D39). A body with `rowKey` runs the row command of that key if the table has one; otherwise it ignores `rowKey` and runs the global command if the table has one; otherwise 404. A body without `rowKey` runs the global command if the table has one; otherwise, if the table has a row command of that key, 422 with the key `rowKey`; otherwise 404. An optional `return` is the table page URL the 303 lands on (D40). When the request runs a row command, the row is re-loaded through scope and the policy is checked for it. The answers are D40's (`#/$defs/buttonResponse`).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "buttonRequest".
 */
export interface RowCommandRequest {
  rowKey: Key;
  return?: LocalHref8;
}
/**
 * `POST {endpoint}/buttons/{key}` (the target rule of `#/$defs/buttonRequest`, D25) with no `rowKey`, for the case that resolves to a `scope: "global"`, `kind: "action"` command (D39). An optional `return` is the table page URL the 303 lands on (D40). A server MUST ignore any key in the body other than `return`. How a body with `rowKey` is routed is defined on `#/$defs/buttonRequest` and in D39. A key that resolves to no command is 404. Answers: D40 (`#/$defs/buttonResponse` for a JSON client).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "globalButtonRequest".
 */
export interface GlobalCommandRequest {
  return?: LocalHref9;
}
/**
 * Answer to a JSON client (`X-Xitekit: 1`, D24) of a row or global `action` command, including every row or global action of a dashboard widget table: `200` with `{redirect?, notify?}`, or `204` without a body, which a renderer reads as `{}` (D40). Bulk `actions/{key}` calls answer `runStarted` instead. The renderer applies `notify`, follows `redirect` when present, and otherwise reloads the table's rows (an embedded widget table by a full Inertia visit of the dashboard page). An Inertia visit gets `303 See Other` instead, with the toasts flashed into `xk.notify` of the next visit. Failures: 422 `validation-error.schema.json` (key `rowKey` or the command key), 403/404/409 `common.schema.json#/$defs/errorBody`, 429 with `Retry-After` and `errorBody` (D26).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "buttonResponse".
 */
export interface RowCommandResponse {
  redirect?: LocalHref;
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
 * `POST {endpoint}/actions/{key}` (exactly `endpoint + "/actions/" + encodeURIComponent(String(key))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25). There is no key list: the server runs on its stored selection for this table and actor (§8.3.1). Any extra key in the body is ignored. The server MUST refuse the run (422 under the command key) when it cannot resolve a `state` that was sent (D66).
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
 * `GET {endpoint}/actions/runs/{runId}` (exactly `endpoint + "/actions/runs/" + encodeURIComponent(String(runId))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25). `failed` counts rows refused by the per-row policy or failing in the handler. D82: the same object is the payload of event `xk.run.progress` on `private-xk.run.{runId}`.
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
 * D77, D99 detail page of `resource` with an activity block (XIT-251 a), table widgets (D144), other blocks (D165), or several of them. The page `url` and `endpoint` hold `{key}`. Activity entries come from `activity.table` (columns `id`, `<foreignKey>`, `at`, `text`, `field`), newest first (`at`, then `id`, descending); an entry whose `field` names a `table` column the actor does not get or gets masked is absent (D77 item 6). The page answers the newest `pageSize` visible entries, with `url` and `cursor` only when older ones exist; a JSON `GET {activity.url}?cursor=` with the page's cursor answers the next `pageSize`; a cursor from another record or not issued answers `{items: [], cursor: null}`; a record outside the scope `404`; `400` without `X-Xitekit` first (D99); then a bare `403` to an actor without the page `ability`, before the record, and a bare `404` for a block the actor may not `see` or an unknown block, after the record check (D157).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "detail".
 */
export interface CaseDetail {
  id: Identifier;
  title: Name1;
  url: string;
  endpoint: string;
  ability?: Ability2;
  activity?: DetailActivity;
  /**
   * D157: further activity blocks of the page (only with `activity`), each with its own `id`, `url` and entries table. A cursor issued by one block and sent to another answers `{items: [], cursor: null}`.
   *
   * @minItems 1
   * @maxItems 3
   */
  activities?:
    | [DetailActivity]
    | [DetailActivity, DetailActivity]
    | [DetailActivity, DetailActivity, DetailActivity];
  /**
   * D92, D144: lazy table widgets of the page that list rows of `resource` whose `foreignKey` column holds the page's record key, ordered by `table.reorder.column` (the rows of `table`, inside the actor's scope). `POST {endpoint}/reorder` with the record key in place of `{key}` is checked like a dashboard widget's (D136): `400` without `X-Xitekit` first, then `400` for a malformed body; a bare `404` when the record is outside the actor's scope or unknown, or when a named row belongs to another record, is outside the scope or unknown; a bare `403` without `see` or the reorder ability; else `204`, `up` and `down` moving among the record's rows inside the scope.
   *
   * @minItems 1
   * @maxItems 4
   */
  widgets?:
    | [
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
      ]
    | [
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
      ]
    | [
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
      ]
    | [
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
        {
          id: Identifier;
          title: string;
          see?: Ability4;
          /**
           * Widget table endpoint with `{key}` for the page's record.
           */
          endpoint: string;
          foreignKey: Name2;
          features: {
            reorder: true;
          };
        },
      ];
  /**
   * D161: the lifetime of activity cursors in minutes, as the test adapter configures it on the server. A cursor answers its next page only before `cursorMinutes` have passed since the answer that issued it (step times, `clock` plus `at`); at or after that it is expired and answers `{items: [], cursor: null}`, like a forged one. `check:cases` refuses a step within 60 seconds of an expiry (the server's clock reading is not pinned that closely). Only with `activity`. Required in `access/detail-activity`, which presents a cursor right after issue, again at least half its lifetime after issue (both still answer, so a single-use cursor cannot pass) and then after its expiry, and does so with a cursor issued after a lifetime has passed since the sign-in (the age runs from the issue, not the sign-in).
   */
  cursorMinutes?: number;
  /**
   * D212: the sections layout (D54) instead of `blocks`, never with it: titled groups in page order, each listing `table` columns like a `fields` block (the same columns and item shapes, D165, D181, D182, D198, D206); the page carries `sections` with an item per column the actor may see, masked ones masked, a section absent when no item is left, and no `blocks`. `status` and `meta` read as in the blocks layout.
   *
   * @minItems 1
   * @maxItems 6
   */
  sections?:
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ]
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ]
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ]
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ]
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ]
    | [
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
        {
          id: Identifier;
          title?: string;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
        },
      ];
  /**
   * D183: the header `status` badge (D77 item 4), read from a `table` column (`column`, a text column without `format` or `source`, its values at most 32 characters; D185: it may be `sensitive`): `{text: raw, color: colors[raw]}` (`color` left out when `colors` has no entry for the value). Absent (the key left out) when the actor lacks `see` or the column's `see`, when the actor sees the column masked (D185), and when the value is empty. Only with `blocks` or `sections` (D212); such a case without `status` requires the page without one.
   */
  status?: {
    column: Name;
    see?: Ability;
    /**
     * Color token per raw value.
     */
    colors?: {
      [k: string]: Color | undefined;
    };
  };
  /**
   * D183: the header `meta` items (D77 item 4): `table` columns listed as in a `fields` block (D165, D181, D182: the same columns, an item per column the actor may see, masked ones masked); `meta` is absent when no item is left. Its names differ from every `fields` block's and section's (item names are unique across the page). Only with `blocks` or `sections` (D212); such a case without `meta` requires the page without one.
   *
   * @minItems 1
   * @maxItems 6
   */
  meta?:
    | [Name]
    | [Name, Name]
    | [Name, Name, Name]
    | [Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name];
  /**
   * D165: further blocks of the page, in page order among themselves (activity blocks and widgets aside). `fields` lists `table` columns (`fields`, text columns without `format`; D181: or with `format` `money` or `phone`; D182: or `date`, `datetime` or `number`; D198: or `percent`, `time`, `boolean`, `email`, `uuid` or `id`): an item `{name, label: title, value}` per column the actor may see, `value` `{v: raw}` (a money column `{format: "money", formatted, v: {amount, currency}}`, a phone column `{format: "phone", formatted, v: {country, number}}`; a date, datetime or number column `{format, v}` with the stored `YYYY-MM-DD`, UTC instant, safe integer or decimal string, and an optional `formatted`; D198: a percent in percent units like a number, a time `HH:MM` or `HH:MM:SS`, a boolean `true` or `false` (stored 1 or 0), an email as stored, a lowercase UUID, an id as a safe integer) or, for a column masked for the actor, `{masked: true, v: <mask>}` (D113); the block is absent when no item is left. `media` lists the record's rows of `input.media` as `{id, mime, name, url}` (`url` the endpoint with the id) in id order, only to an actor holding `see` and `media.see`, and is absent when the record has none. `component` carries `{component, props}`, `props` mapping each prop to the raw value of its `table` column, a prop absent when the actor may not see the column or gets it masked. A block whose `see` the actor lacks is absent, and the page holds no block the case does not declare.
   *
   * @minItems 1
   * @maxItems 8
   */
  blocks?:
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ]
    | [
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
        {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        } & {
          id: Identifier;
          type: "fields" | "media" | "component";
          title?: string;
          see?: Ability;
          /**
           * @minItems 1
           * @maxItems 8
           */
          fields?:
            | [Name]
            | [Name, Name]
            | [Name, Name, Name]
            | [Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name]
            | [Name, Name, Name, Name, Name, Name, Name, Name];
          component?: string;
          props?: {
            [k: string]: Name | undefined;
          };
        },
      ];
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "detailActivity".
 */
export interface DetailActivity {
  id: Identifier;
  title: string;
  table: Name;
  foreignKey: Name;
  pageSize: number;
  url: string;
  see?: Ability3;
}
/**
 * D140: the search engine index of a table whose `search.driver` is `engine` (D124). The test adapter builds the index from `seed.sql` through the backend's own indexer, then writes for each `stale` row the document that indexer would produce for it, without touching the database, replacing the document with the same key or adding one. A stale row models an index that has not caught up: a key missing from the seed is a deleted row, other values a row that has changed since (other scope values: a row that moved between scopes). The backend must answer from SQL after a scoped engine query (D124 items 2 and 3).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "engine".
 */
export interface CaseEngineIndex {
  /**
   * Rows as the index last saw them: exactly the columns of the resource table, by name, with a key of the seed's key type.
   *
   * @minItems 1
   * @maxItems 20
   */
  stale:
    | [
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ]
    | [
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
        {
          [k: string]: string | number | null | undefined;
        },
      ];
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "formField".
 */
export interface CaseFormField {
  name: Name;
  type: string;
  label?: string;
  inputType?: string;
  /**
   * A password field with a `<name>_confirmation` twin, as on the wire (`field.schema.json` text `confirmation`). Both inputs count as password inputs for the echo check (D20).
   */
  confirmation?: boolean;
  required?: boolean;
  options?: Option[];
  see?: Ability6;
  update?: Ability7;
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
  /**
   * D131: the `create` child form of an `async_select` field (D73). The parent form's load sends `create {form, mode, parent}` on this field exactly to actors who may write the field (`update`) and hold `ability`, with a fresh `parent` handle. The child form `form` lives at `endpoint`; its save creates a row in `table` with the `label` column from the sent value and answers `{model: {key, label}, status: "created"}`. Calls that carry `X-Xitekit-Parent` answer `400` without `X-Xitekit`, `403` without `ability`, then `404` (load) for every handle that cannot be resolved for that call, and `no-store` on every answer. D166: the child's options, resolve, validate, generate and upload calls carry the handle too: with a live handle they answer the child form's own answers (`no-store`; D204: pinned whole for a child without parent scoping), with a refused one the bare `404` with `no-store`.
   */
  child?: {
    form: string;
    endpoint: Endpoint;
    ability: string;
    table: Name;
    label: Name;
    options?: Name3;
    generate?: Name4;
    upload?: Name5;
    /**
     * D166: the field also has an `edit` ref to the same child form. A keyed parent load sends `edit {form, mode, parent}` beside `create` to the same actors who also hold `editAbility` (D202), with its own handle; that handle loads the child with `key` (`200`), and is refused (the `404` of item 7, the `422` on a save) on a load without `key` and on the create save.
     */
    edit?: true;
    editAbility?: Ability8;
    scope?: CaseScope;
    sibling?: Endpoint4;
    /**
     * D166: the child form is the parent form itself (`form` and `endpoint` equal the parent's): a child load with a live handle of depth 1 or 2 carries the field's `create` ref with a fresh handle one level deeper, and at depth 3 none (D73 item 2).
     */
    nested?: true;
  };
  /**
   * D128: the types a `file` field accepts, as `type/subtype` or `type/*` (the field's `accept`, D69 item 3). The upload oracle detects the type of a synthetic part from its `kind` (`png` image/png, `text` text/plain, `svg-script` image/svg+xml, `html` text/html), never from the declared `mime` or file name.
   *
   * @minItems 1
   */
  accept?: [string, ...string[]];
  /**
   * D101: the options of an `async_select` field are the case resource's own rows inside the actor's scope (`scope`), ordered by `resource.key` ascending, each `{value: <key>, label: <this column>}`; `GET {form.endpoint}/options/{name}` answers them all with `hasMore: false` (a case keeps them at 20 or fewer). Without the field's `see` ability, or for a name that is not such a field, the request answers `404`. D149: an options step may send `search` (D41 cleaning: control characters to spaces, trimmed, cut at 255; a blank term lists everything) matched as an ASCII case-insensitive substring of the label, with case terms chosen so that a word-prefix match gives the same rows, and `key` (D94): the record is loaded through the actor's scope first (a bare `404` for an unknown, out-of-scope, malformed, repeated or bracketed key, before the `403` of an actor without the form's `save` ability), and with `excludeSelf` the record itself is left out of the options. D150: with `filter` the options are only the rows whose column equals the value of each dependency (`values[<field>]=`, D58); an empty or missing value, a value outside a `select` dependency's options, or a dependency the actor may not see (whatever was sent) gives no options; a dependency the actor may see but not write reads the record's stored value when a `key` is sent (D94 item 4); names the field does not depend on are ignored. D152: with `engine` a `search` runs through the case's search engine (D124 item 6): candidates are the engine documents (the seed with `engine.stale` laid over it) whose label has a word starting with the term and whose own scope values fit the actor; only keys whose current row is inside the scope are listed, with the current label, by key. Terms keep more than 2 edits away from every other indexed label word.
   */
  source?: {
    label: Name;
    /**
     * D149: with a `key`, the record itself is not an option (a parent picker; D94 item 4 narrowing by identity). Default `false`.
     */
    excludeSelf?: boolean;
    /**
     * D150: dependency field name → the column of the case resource its value must equal. Names exactly the field's `dependsOn`; each dependency is a `text` or `select` field of the form, stored in the column of its own name.
     */
    filter?: {
      [k: string]: Name | undefined;
    };
    /**
     * D152: the picker's `search` runs through the case's search engine (`engine`), not SQL. Not with `filter` or `excludeSelf`.
     */
    engine?: boolean;
  };
  /**
   * D81 server value generator (XIT-251 g): `POST {form.endpoint}/generate/{field}` with `{values, key}` answers `200 {value}` with `Cache-Control: no-store` = `kind` applied to the value of the `from` field the save would use: the sent value when the actor may write `from`, else the stored one (then `from` must be visible and unmasked for that actor; a hidden or masked `from` is not modelled). `400` without `X-Xitekit`, `404` for a key outside the scope or unknown, `403` without `form.save`, `404` for a field the save would not write (hidden, masked, readonly), unknown or without a generator. A sent `from` that is missing or blank answers `422` with the catalogued required message under `from` (D146). `slug`: lower case, runs of other than `a-z0-9` become `-`, no leading or trailing `-`. Case forms are edit forms: every generate step sends `key`.
   */
  generator?: {
    kind: "slug";
    from: Name;
    /**
     * D146: a uniqueness suffix over the field's column: the slug, else `<slug>-2`, `-3` and so on, skipping values held by rows inside the actor's scope other than the record (never by rows the actor cannot see).
     */
    unique?: boolean;
  };
  /**
   * D121, D122, D142: the children of a `group` or `repeater` field (case-input form fields, with their own `see` and `update`). The test adapter stores a group child in the resource column `<group>_<child>` and a repeater's rows as JSON text in the column named like the repeater; `effects.db` compares a repeater column as a JSON value.
   *
   * @minItems 1
   * @maxItems 50
   */
  fields?: [CaseFormField, ...CaseFormField[]];
  /**
   * D122: a repeater's row limit (default 100).
   */
  max?: number;
  /**
   * D154: the `file` field's `maxSize` in bytes (D69 item 3). The upload oracle refuses a synthetic part of an accepted type larger than it with a `422` under the field, whatever its `mime` or file name, and accepts one of exactly `maxSize` bytes; a refused upload has one cause.
   */
  maxSize?: number;
  /**
   * D154: a `file` field with `multiple: true` (D69 item 6): its value is a list of `{id}` and `{token}` items, refused per item under `<name>.<index>` and per list under `<name>`.
   */
  multiple?: boolean;
  /**
   * D154: with `multiple`, the most items of a value, kept and new together (D69 item 6).
   */
  maxFiles?: number;
  /**
   * D154: the cap on uploads not yet attached by a save, per actor, login session, form and field (D69 item 3). The test adapter configures it; beyond it an upload is refused with `429` or a `422` under the field, and a save that attaches tokens frees their places.
   */
  maxPending?: number;
  /**
   * D154: where the field's stored media live in the seed: rows of `table` with an `id`, the owning record key in `foreignKey` and a `field` column naming the field. A kept `{id}` item is valid only for such a row of the saved record and field; the adapter seeds the rows as media records without file bytes.
   */
  stored?: {
    table: string;
    foreignKey: string;
  };
}
/**
 * Sensitive value: masked with `mask` unless the actor holds `unmask`; `reveal` allows `POST reveal` for masked actors.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "sensitive".
 */
export interface CaseSensitive {
  mask: Mask;
  unmask?: Ability;
  reveal?: Ability;
}
/**
 * D205: the child resource's own row scope over `table` (key column `id`). An `edit` handle loads (`GET {endpoint}?key=`) and saves (`PUT {endpoint}/{key}`) only a row inside the actor's child scope: a key outside it answers the bare `404` with `no-store`, like a key of no row (D73 item 5), and nothing is written. The handle never binds the key (D73), so this scope is the only check on it.
 */
export interface CaseScope {
  bypass?: Ability;
  /**
   * @minItems 1
   */
  where: [
    {
      column: Name;
      actor: Name6;
    },
    ...{
      column: Name;
      actor: Name6;
    }[],
  ];
}
/**
 * Rate limit of a form submit or a command call, so a runner can reach it against the frozen `clock` (D26, D47). The endpoint accepts at most `maxAttempts` calls per actor within `decaySeconds`; every call counts, whatever its answer, and Inertia and JSON calls share the count. The next call is refused: an Inertia visit with 303 (no `Retry-After`) and the message in `props.errors` of the next visit under `key`, a JSON client with 429, `Retry-After` and `{message}`. With the clock frozen, `Retry-After` is exactly `decaySeconds`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "throttle".
 */
export interface CaseThrottle {
  maxAttempts: number;
  decaySeconds: number;
  /**
   * Error key of the message on the Inertia path (D27). On a form: default `email`, the key of the `auth.*` presets; a form without a preset names the key its backend chooses. On a command the key is always the command key (D40): `key` defaults to it, and `check:cases` rejects any other value.
   */
  key?: string;
}
/**
 * D130 (`subject: "media"`): stored files of the case resource, served by `GET <url>` with `{id}` the media id, outside `/_xk/` (an `<img>` or a download link cannot send `X-Xitekit`). The seed `table` has the columns `id`, `<foreignKey>` (the record key), `name` (an ASCII file name without `"` or `\`), `mime` and `kind` (the synthetic file the test adapter stores, D126). A media is served only when its record is inside the actor's scope and the actor holds `see`; every other id, unknown ones included, is the same bare `404`. D134: with `signed` the case is a form case (`subject: "form"`): the form load lists the record's media in the `existing` of `field` (a `file` or `media_gallery` field) as `{id, name, mime, url}` in id order, with no value for that field (D69 item 7) and `Cache-Control: no-store`, and `url` is a signed URL of at most `ttlMinutes` minutes, bound to the media and the login session, that serves the file like the endpoint above plus `Referrer-Policy: no-referrer`; the test adapter issues it with the server's own signer as a local path outside `/_xk/` whose path names the media and whose query carries the grant. D165: without `signed`, a `subject: "table"` case with a `media` column and a `subject: "detail"` case with a `media` block read the same rows: each media cell and block item is `{id, mime, name, url}` with `url` the endpoint above, only for actors holding `see` and the column's or block's own `see`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "media".
 */
export interface CaseMedia {
  table: Name;
  foreignKey: Name;
  url: string;
  see?: string;
  field?: Name7;
  signed?: {
    /**
     * The signer's configured lifetime in minutes. D171: a server serves a URL for at most 15 minutes whatever is configured, so above 15 the case expects the URL to end at 15.
     */
    ttlMinutes: number;
    /**
     * D143: redirect mode. A live signed URL (D134) answers `302` to a temporary URL of the file storage (the media library's temporary URL) instead of streaming the file. The test adapter backs the media table with a fake storage on `origin` whose temporary URL for a media row is `<origin>/<media table>/<id>/<name>` with the expiry as Unix seconds in the query parameter `expiresParam` and the content-disposition override in `dispositionParam`, issued through the same code path as production; `maxSeconds` is the longest lifetime the server gives them (at most 60).
     */
    redirect?: {
      /**
       * D143: the fake storage origin, `https://` with a host and no path.
       */
      origin: string;
      expiresParam: Name8;
      /**
       * D143: the query parameter of a temporary URL that carries the signed content-disposition override (for example `response-content-disposition`).
       */
      dispositionParam: string;
      /**
       * D143: the lifetime of a temporary URL, at most 60 seconds.
       */
      maxSeconds: number;
    };
  };
}
/**
 * D104: the notifications inbox of `GET /_xk/notifications` (§8.9) as a backend would declare it. Rows of `table` whose `owner` column equals the actor's `id` are the actor's notifications, newest first (`createdAt` descending, then `key` descending), all on page 1 (a case keeps 20 or fewer per actor). Each item is `{id: String(key), title, message (omitted when NULL), url, read: readAt IS NOT NULL, createdAt}`; `unreadCount` counts the actor's unread rows; `hasMore` is `false`. `POST /_xk/notifications/{id}/read` marks the actor's own row read (`204`) and answers `404` for any other id; `POST /_xk/notifications/read-all` marks only the actor's own rows (`204`). `badges`, when present, make every answer carry `menuBadges` (D75).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "notifications".
 */
export interface CaseNotifications {
  table: Name;
  key: Name;
  owner: Name9;
  title: Name;
  message?: Name;
  url: Name;
  readAt: Name;
  createdAt: Name;
  /**
   * D104: live menu badges (D75). For each entry whose `see` ability the actor holds, the badge text is the number of rows of the case resource inside the actor's scope (`scope`) matching every `where` condition; `0` is `null` (no badge). An entry without `see` for the actor is never named.
   *
   * @minItems 1
   * @maxItems 20
   */
  badges?:
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ]
    | [
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
        {
          id: Identifier;
          see: Ability;
          where?: {
            column: Name;
            /**
             * @minItems 1
             */
            in: [string | number, ...(string | number)[]];
          }[];
        },
      ];
  /**
   * D170: a signed-in app page of the actor, a same-origin path without query. An Inertia visit of it answers `200` with `props.xk.notifications.channel` equal to the actor's name from `realtime.notifications`, so the renderer subscribes to exactly the channel the server authorizes.
   */
  page?: string;
  /**
   * D156: the page size of `GET /_xk/notifications` the test adapter configures. Page `N` (`?page=N`, a decimal from 1 without leading zeros) holds the actor's rows `(N-1)*perPage` to `N*perPage - 1` newest first, `hasMore` tells whether more follow, and a page past the end is empty; `unreadCount` and `menuBadges` are the same on every page, and any other `page` is a bare `400`. Without it page 1 holds every row (20 or fewer per actor).
   */
  perPage?: number;
}
/**
 * D105: the server search of the command palette (`GET /_xk/palette`, D79) as a backend would declare it, over the case resource. An actor without `ability` gets `403`. A term is `q` trimmed of Unicode White_Space first (the N3 and D37 set, not U+FEFF; D41 order); a missing `q`, or a trimmed term shorter than `minLength` code points (default 2), longer than 200 or with a control character, answers `{modules: []}`. Each module the actor holds `see` for lists the rows of the case resource inside the actor's scope where any `search` column the actor may match contains the term anywhere (case-insensitive for ASCII letters; `%` and `_` are plain characters, never wildcards), ordered by key ascending, each `{id: String(key), title: <title column>, subtitle: <subtitle column, omitted when NULL>, action: {url: <url with {key} replaced by the URL-encoded key>}}`; a module without results is omitted. A `search` column with `unmask` is matched only for actors holding that ability (a masked value is never an oracle). D148: a module page holds the first `pageSize` results (default 50, the most D79 allows); a module with more carries an opaque `cursor` (ignored, and captured for a later step). `module=<id>&cursor={{name}}` with a cursor this actor captured, for the same module and the same `q`, answers that module's next page, re-scoped (the scope and masks apply again, so the page is the next slice of the actor's own results) with its own cursor while more remain; any other `module` or `cursor` request (another usable `q`, another or hidden module, a captured cursor with a character appended, a cursor never issued, one half of the pair) answers `{modules: []}`. A `q` differing from the cursor's only in case or white space is not used. A palette case does not `restart`: a cursor is bound to the actor, not the login session.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "palette".
 */
export interface CasePalette {
  ability: Ability;
  minLength?: number;
  /**
   * D148: results per module page the test adapter configures (1 to 50; default 50).
   */
  pageSize?: number;
  /**
   * @minItems 1
   * @maxItems 20
   */
  modules:
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ]
    | [
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
        {
          id: Identifier;
          title: PlainText;
          see: Ability;
          /**
           * @minItems 1
           */
          search: [
            {
              column: Name;
              unmask?: Ability;
            },
            ...{
              column: Name;
              unmask?: Ability;
            }[],
          ];
          titleColumn: Name;
          subtitleColumn?: Name;
          /**
           * Result URL; `{key}` is replaced by the row key.
           */
          url: string;
        },
      ];
  /**
   * D161: the lifetime of palette cursors in minutes, as the test adapter configures it on the server. A cursor answers its next page only before `cursorMinutes` have passed since the answer that issued it (step times, `clock` plus `at`); at or after that it is expired and answers `{modules: []}`, like a forged one. `check:cases` refuses a step within 60 seconds of an expiry (the server's clock reading is not pinned that closely). Required in `access/palette-scope`, which presents a cursor right after issue, again at least half its lifetime after issue (both still answer, so a single-use cursor cannot pass) and then after its expiry, and does so with a cursor issued after a lifetime has passed since the sign-in (the age runs from the issue, not the sign-in).
   */
  cursorMinutes?: number;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "resource".
 */
export interface CaseResource {
  name: Identifier;
  table: Name;
  key: Name;
  label?: Name10;
  updatedAt?: Name11;
  relations?: {
    [k: string]: CaseRelation | undefined;
  };
}
/**
 * `belongs_to`: `<base>.<foreignKey> = <table>.<ownerKey>`. `has_many`: `<table>.<foreignKey> = <base>.<key>`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "relation".
 */
export interface CaseRelation {
  kind: "belongs_to" | "has_many";
  table: Name;
  foreignKey: Name;
  scope?: CaseScope1;
  ownerKey?: Name;
  label?: Name12;
}
/**
 * D90: the related resource's own row scope; counters and links over the relation count only related rows inside it.
 */
export interface CaseScope1 {
  bypass?: Ability;
  /**
   * @minItems 1
   */
  where: [
    {
      column: Name;
      actor: Name6;
    },
    ...{
      column: Name;
      actor: Name6;
    }[],
  ];
}
/**
 * Row scope applied to every read and write. Actors holding `bypass` see every row; everyone else sees rows where each `where` column equals the actor attribute.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "scope".
 */
export interface CaseScope2 {
  bypass?: Ability;
  /**
   * @minItems 1
   */
  where: [
    {
      column: Name;
      actor: Name6;
    },
    ...{
      column: Name;
      actor: Name6;
    }[],
  ];
}
/**
 * D161: the idle lifetime of a login session as the test adapter configures it on the server. A session ends once `minutes` have passed since its last request that extends it: its sign-in (the adapter's at the case `clock`, or a `restart`) and every request but a `GET` of the `url` of a lazy widget declared with `refreshMs` (stat, chart, list or progress; D78, D110, D119), which never extends it; the case pins stats and charts. The server enforces the end itself, not only through the cookie's expiry: the runner keeps and sends the session cookie whatever its `Expires` or `Max-Age` says and ignores a line that clears it. Once ended, a page visit redirects (`302` or `303`) to `login`, and a plain-JSON call under `/_xk/` answers `401` (no body or exactly `{message}`); the session stays ended until a `restart`. `check:cases` refuses a step within 60 seconds of an end. Only in `access/idle-session` (`subject: "dashboard"`), whose steps are page visits of the dashboard and loads of its lazy widgets. In a case without it the adapter keeps every login session alive across the case's gaps.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "idleSession".
 */
export interface CaseIdleSession {
  /**
   * Idle lifetime in minutes.
   */
  minutes: number;
  login: LocalHref11;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "table".
 */
export interface CaseTable {
  id: Identifier;
  title?: string;
  endpoint: Endpoint;
  url?: Endpoint6;
  /**
   * @minItems 1
   */
  columns: [CaseColumn, ...CaseColumn[]];
  filters?: CaseFilter[];
  search?: SearchSpec;
  sort?: TableSort;
  perPage?: number;
  perPageOptions?: PerPageOptions;
  selectable?: boolean;
  /**
   * D245: the table's export (`table.schema.json#/$defs/export`). `ability` is the export ability an actor needs (never implied by `see`) for `export` to be in its table schema and for `GET {endpoint}/export` to serve a file. The file is named `<filename or table id>-<clock date, UTC>.<format>`.
   */
  export?: {
    formats: Formats;
    /**
     * Most rows one export may hold (default 10000). A result with more rows is refused with `422` under `export` (`ui.table.export.too_many`), never cut.
     */
    maxRows?: number;
    /**
     * CSV field separator (default `,`). `;` suits spreadsheets whose locale uses a decimal comma.
     */
    delimiter?: "," | ";";
    /**
     * Base of the file name, without extension or date. The server appends `-YYYY-MM-DD` (UTC) and the extension; without it the base is the table `id`. Plain text, 1 to 80 code points, no control character, none of `/ \\ : * ? " < > |`, not starting with `.`.
     */
    filename?: string;
    ability: Ability;
  };
  /**
   * D246: saved views of the table (`table.schema.json#/$defs/views`): every actor who gets the table keeps up to `max` views (default 20) of its own.
   */
  views?: {
    /**
     * Most views one actor keeps for this table (default 20). Saving one more is a `422` under `name` (`ui.table.views.limit`).
     */
    max?: number;
  };
  commands?: CaseCommand[];
  /**
   * Row reordering (`drag_handle`, moveUp, moveDown): the integer `column` that holds the order and the `ability` checked on every reorder call. Calls are authorized per model and scope (§8.3.2).
   */
  reorder?: {
    column: Name;
    ability: Ability;
  };
  /**
   * D120, D141: the relations a plain-JSON client may ask for with `include=`, in the order the table declares them (at most 10). `name` is a key of `resource.relations` (`has_many`, or `belongs_to` on the related `id` for a to-one include, D194); `see` is the ability an actor needs for the relation to be in its `includes`; `columns` are the related resource's columns, with the same `see` and `sensitive` rules as table columns. Related rows pass the relation's own `scope`.
   *
   * @minItems 1
   * @maxItems 10
   */
  includes?:
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ]
    | [
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
        {
          name: Name;
          see?: Ability;
          /**
           * @minItems 1
           */
          columns: [CaseColumn, ...CaseColumn[]];
        },
      ];
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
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
  /**
   * `stack` (D90): the child columns, each built like a column; their names key the cells, sort, filters and search. A child's `see` gates it alone; the stack's own `see` gates every child (XIT-515).
   *
   * @minItems 1
   */
  columns?: [CaseColumn, ...CaseColumn[]];
  title?: string;
  source?: Path1;
  currency?: Name13;
  format?: TextFormat;
  sortable?: boolean;
  /**
   * D247: where rows whose sort value is NULL go, in both directions (default `last`): `sort=x` and `sort=-x` both list them after every row with a value unless the column declares `first`. A server declaration; never on the wire.
   */
  sortNulls?: "last" | "first";
  filterable?: boolean;
  searchable?: boolean;
  see?: Ability9;
  sensitive?: CaseSensitive;
  /**
   * `badge`: color token per raw value.
   */
  colors?: {
    [k: string]: Color | undefined;
  };
  /**
   * `relation` counter (D90): `cell.v` is the number of related rows inside the relation's scope.
   */
  count?: boolean;
  /**
   * `relation` many relation (D90 item 3, D145): `cell.items` are the first `limit` related rows inside the relation's scope by key (`{id, label}` plus `href` from `item`), `cell.more` counts the rest inside the scope (absent when none), and `cell.href` is the `link` as for a counter.
   */
  many?: boolean;
  /**
   * Items listed by a many relation (default 5).
   */
  limit?: number;
  /**
   * D90 item 3: the related record's page, `href` of a single relation and of many-relation items for actors holding `see`, absent otherwise. A single relation (a `belongs_to` relation, D145) is `{id, v: <label>, href?}` when the related record is inside the actor's scope; when it is outside the scope or there is none the cell is absent.
   */
  item?: {
    page: string;
    see?: Ability;
  };
  relation?: Name14;
  /**
   * D90 item 4 related-table link of a counter or many relation: `cell.href` is `<page>?filter%5B<filter>%5D=<key>` (with `list`, `filter%5B<filter>%5D%5B%5D=<key>`), followed by `&filter%5B<name>%5D=` for every name in `blank` (the target page's filters with a `default`, D36, D37), on every row, zero counts included, for actors holding `see` (the ability that opens the page; every actor when absent), and absent otherwise.
   */
  link?: {
    page: Endpoint;
    filter: Name;
    see?: Ability;
    /**
     * The target filter takes a list (D90 item 4).
     */
    list?: boolean;
    /**
     * Filters of the target page with a `default`, sent blank so the page lists what the cell counted (D90 item 4), in this order.
     *
     * @maxItems 10
     */
    blank?:
      | []
      | [Name]
      | [Name, Name]
      | [Name, Name, Name]
      | [Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name, Name, Name, Name, Name]
      | [Name, Name, Name, Name, Name, Name, Name, Name, Name, Name];
  };
  /**
   * `badge`: display text per raw value. D206: a `text` column with `format: enum` declares the label of every stored value here; a detail `fields` item of it is `{format: "enum", v, text}`, `v` the stored value and `text` its label; in a fields block (D206) or a table case (D207) the labels are distinct, non-empty and other than their values, and a sensitive column has a full mask. D207: a table row cell of it is `{v, text}`, the mask alone when masked.
   */
  labels?: {
    [k: string]: string | undefined;
  };
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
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
  default?: FilterValue;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "range".
 */
export interface FilterRange {
  from?: string | SafeInteger;
  to?: string | SafeInteger;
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
 * This interface was referenced by `undefined`'s JSON-Schema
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
  /**
   * D96 row-specific confirmation (row commands only): each row offering the command carries `confirms[key]` equal to `message` with every `{column}` replaced by that row's cell value. Placeholders name only non-sensitive declared columns (D96 item 4); the server builds the text, the renderer never fills it.
   */
  rowConfirm?: {
    message: string;
  };
  throttle?: CaseThrottle;
}
/**
 * D249: the change log of `subject: "changeLog"`. Entries come from `table`, a table in the `activity_log` layout (`change-log.schema.json`, with `attribute_changes` and `properties` as JSON text). `url` is the list page and its plain-JSON data call; `{url}/{id}` is the entry page. `ability` opens both; `unregistered` shows entries of types the registry does not list, and entries of deleted records without a matching snapshot. `causers` is the user store a causer is shown from. `subjects` is the registry, in order.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "changeLog".
 */
export interface CaseChangeLog {
  /**
   * The list page, a local path without query; the data call is the plain-JSON `GET` of it.
   */
  url: string;
  ability: Ability;
  unregistered?: Ability;
  perPage?: number;
  table: Name;
  /**
   * Users whose `causer_type` is `type`, read from `table` by `id`; shown by `label` to an actor whose `scope` reaches the user, otherwise as someone.
   */
  causers: {
    type: Name;
    table: Name;
    label: Name;
    scope?: CaseScope2;
  };
  /**
   * @minItems 1
   */
  subjects: [
    {
      type: Name15;
      title: string;
      table: Name;
      ability: Ability;
      scope?: CaseScope2;
      /**
       * Scope columns stored in `properties.xitekit.scope` (D249 item 6); each must be a `where` column of `scope`.
       *
       * @minItems 1
       */
      scopeSnapshot?: [Name, ...Name[]];
      /**
       * @minItems 1
       */
      fields: [
        {
          name: Name;
          label: string;
          see?: Ability;
          sensitive?: {
            unmask: Ability;
          };
          /**
           * Declared secret (D249 item 3); a name secret by `changeLogSecret` is secret without it.
           */
          secret?: true;
        },
        ...{
          name: Name;
          label: string;
          see?: Ability;
          sensitive?: {
            unmask: Ability;
          };
          /**
           * Declared secret (D249 item 3); a name secret by `changeLogSecret` is secret without it.
           */
          secret?: true;
        }[],
      ];
    },
    ...{
      type: Name15;
      title: string;
      table: Name;
      ability: Ability;
      scope?: CaseScope2;
      /**
       * Scope columns stored in `properties.xitekit.scope` (D249 item 6); each must be a `where` column of `scope`.
       *
       * @minItems 1
       */
      scopeSnapshot?: [Name, ...Name[]];
      /**
       * @minItems 1
       */
      fields: [
        {
          name: Name;
          label: string;
          see?: Ability;
          sensitive?: {
            unmask: Ability;
          };
          /**
           * Declared secret (D249 item 3); a name secret by `changeLogSecret` is secret without it.
           */
          secret?: true;
        },
        ...{
          name: Name;
          label: string;
          see?: Ability;
          sensitive?: {
            unmask: Ability;
          };
          /**
           * Declared secret (D249 item 3); a name secret by `changeLogSecret` is secret without it.
           */
          secret?: true;
        }[],
      ];
    }[],
  ];
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "authPage".
 */
export interface CaseAuthPage7 {
  url: LocalHref4;
  endpoint: Endpoint2;
}
/**
 * `expected.<actor>.protocol.json`: expected response of every request step for one actor, and the side effects after the last step. Bodies compare as canonical JSON, except values at the `ignore` JSON pointers (server-generated tokens, run ids, and the text of an error `{message}` that a step pins as a shape, D52), which only need to exist. A step without `body` and `bodyFile` expects no body: for 204, 302 and 303 the body is empty; for 400, 403 and 404 the body is empty or exactly `{message}` (common.schema.json#/$defs/errorBody), whose text is not compared; a 429 (a rate-limited plain-JSON call, docs/decisions.md D26, D50) always has that body, so a 429 step without a body expects exactly `{message}`. A 200 step with `schema: "page.schema.json"` and neither `body` nor `bodyFile` checks the body against that schema only, plus the pointers in `has` (a page whose content the backend chooses, such as the pages of a sign-in case). In a `subject: "auth"` case a step whose `schema` is `auth.schema.json#/$defs/response` compares only `/redirect` (the optional `message` is the server's) except on a step of an enumeration pair (a step with `sameAs` and the step it names, D106), or a sign-up or reset-request step of a case with `effects.mail` (D158), which compare the whole body, and a runner accepts 302 or 303 for a `GET` step that expects 302 (D91); a `POST` redirect is always 303. Besides the case `leaks`, a runner of an `auth` case treats the actor's `password`, `resetToken`, TOTP `secret`, `recoveryCodes` and every submitted `code` or `recovery_code` of a `totp` or `recovery` factor as leak values (D91). A step compares the response headers it lists in `headers` (names case-insensitively, values exactly; `null` means the header must be absent) and `Location` through `location`; other headers are not compared (D47). Runners apply the case `leaks` to the actual responses of every step, error bodies included.
 */
export interface CaseProtocol {
  /**
   * The expected answer to every step of `request.json`, one per step, in the same order and with the same ids.
   *
   * @minItems 1
   */
  steps: [CaseProtocolStep, ...CaseProtocolStep[]];
  effects?: CaseEffects;
}
/**
 * State after the last step. `audit`, `sms` and `mail` are compared as complete lists, `db` only on the listed rows and columns; an absent key asserts nothing.
 */
export interface CaseEffects {
  /**
   * Complete list of audit entries written during the case, in order.
   */
  audit?: AuditEntry[];
  /**
   * Row state after the last step, by table. Rows are matched by `id`; only the listed columns are compared. A column that `input.json` declares as a `repeater` (D142) holds JSON text and is compared as parsed JSON.
   */
  db?: {
    [k: string]:
      | {
          [k: string]: string | number | boolean | null | undefined;
        }[]
      | undefined;
  };
  /**
   * D111: complete ordered list of the one-time codes the backend's sender fake recorded during the case (D109 item 5): the E.164 number and the purpose, never the code. `check:cases` predicts it for phone cases from the code requests, the actor's number and `auth.codes`.
   */
  sms?: {
    /**
     * E.164 number the fake SMS sender recorded.
     */
    number: string;
    /**
     * Why the code was sent: `sign-in`, `sign-up` or `reset` (D111).
     */
    purpose: "sign-in" | "sign-up" | "reset";
  }[];
  /**
   * D158: complete ordered list of the mails the backend's mail fake recorded during the case: the step that sent each one, the address, the purpose and the name of its link. After every step the runner compares the mails recorded during it with the entries naming that step, in order, and stores each mail's link under `capture` (made a `localHref`: path and query) for later steps. The runner fails a mail whose link is not on the application's own origin (also under a forged `X-Forwarded-Host`); and, at the end, any answer body or `Location` that carries a captured link, except the answer to the step whose `url` is that link, and any answer that carries a token captured from a link page, except that link page's own answer. `check:cases` predicts the list in cases that declare `auth.register.linkMinutes`.
   */
  mail?: {
    /**
     * Id of the request step during which the mail was recorded.
     */
    step: string;
    /**
     * The address the mail was sent to.
     */
    to: string;
    /**
     * `sign-up`: the link that finishes a sign-up of a new email (D107); `reset`: a password reset link (D106).
     */
    purpose: "sign-up" | "reset";
    /**
     * Name under which the runner stores the mail's link, a `localHref` that a later step uses as its whole `url` (`{{name}}`). Every captured name is declared in `vars`; its fallback is a link never issued.
     */
    capture: string;
  }[];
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
 * This interface was referenced by `CaseProtocol`'s JSON-Schema
 * via the `definition` "effects".
 */
export interface CaseEffects1 {
  /**
   * Complete list of audit entries written during the case, in order.
   */
  audit?: AuditEntry[];
  /**
   * Row state after the last step, by table. Rows are matched by `id`; only the listed columns are compared. A column that `input.json` declares as a `repeater` (D142) holds JSON text and is compared as parsed JSON.
   */
  db?: {
    [k: string]:
      | {
          [k: string]: string | number | boolean | null | undefined;
        }[]
      | undefined;
  };
  /**
   * D111: complete ordered list of the one-time codes the backend's sender fake recorded during the case (D109 item 5): the E.164 number and the purpose, never the code. `check:cases` predicts it for phone cases from the code requests, the actor's number and `auth.codes`.
   */
  sms?: {
    /**
     * E.164 number the fake SMS sender recorded.
     */
    number: string;
    /**
     * Why the code was sent: `sign-in`, `sign-up` or `reset` (D111).
     */
    purpose: "sign-in" | "sign-up" | "reset";
  }[];
  /**
   * D158: complete ordered list of the mails the backend's mail fake recorded during the case: the step that sent each one, the address, the purpose and the name of its link. After every step the runner compares the mails recorded during it with the entries naming that step, in order, and stores each mail's link under `capture` (made a `localHref`: path and query) for later steps. The runner fails a mail whose link is not on the application's own origin (also under a forged `X-Forwarded-Host`); and, at the end, any answer body or `Location` that carries a captured link, except the answer to the step whose `url` is that link, and any answer that carries a token captured from a link page, except that link page's own answer. `check:cases` predicts the list in cases that declare `auth.register.linkMinutes`.
   */
  mail?: {
    /**
     * Id of the request step during which the mail was recorded.
     */
    step: string;
    /**
     * The address the mail was sent to.
     */
    to: string;
    /**
     * `sign-up`: the link that finishes a sign-up of a new email (D107); `reset`: a password reset link (D106).
     */
    purpose: "sign-up" | "reset";
    /**
     * Name under which the runner stores the mail's link, a `localHref` that a later step uses as its whole `url` (`{{name}}`). Every captured name is declared in `vars`; its fallback is a link never issued.
     */
    capture: string;
  }[];
}
/**
 * `request.json` of a scenario case: HTTP steps run in order, in one session, for each actor. Bodies are client input and may be deliberately malformed or forged; they are not validated against the protocol schemas.
 */
export interface CaseRequest {
  /**
   * The steps one actor sends, in order. Each actor of the case runs all of them in its own session (D126).
   *
   * @minItems 1
   */
  steps: [CaseRequestStep, ...CaseRequestStep[]];
  /**
   * D126: fallback values of the placeholders `{{name}}` that steps use. A placeholder takes the value the same actor captured earlier (`case-protocol` step `capture`, including the captures of its `as` steps, D151), else this fallback (never for a name an `as` step captured) (a value that was never issued, so a refused step stays testable). Every placeholder a step uses and every captured name is declared here (`check:cases`). Substitution is one pass: inserted text is not scanned again.
   */
  vars?: {
    [k: string]: string | undefined;
  };
}
/**
 * D126: a `multipart/form-data` body instead of `body`: text `fields` and synthetic file `parts`, in this order. The runner builds each file from `kind` (`docs/fixtures.md`, "Placeholders, multipart and preflight steps") and pads it to `size` bytes when given; the part's declared `mime` and `filename` are sent as written (they may lie, to test content sniffing). A part without `mime` has no part `Content-Type`. Text fields are UTF-8.
 */
export interface CaseMultipart {
  /**
   * Text fields by name, sent first as UTF-8 parts, in key order. Values may hold placeholders.
   */
  fields?: {
    [k: string]: string | undefined;
  };
  /**
   * File parts (1 to 5), sent after the fields in this order, each built from its synthetic `kind`.
   *
   * @minItems 1
   * @maxItems 5
   */
  parts:
    | [
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
      ]
    | [
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
      ]
    | [
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
      ]
    | [
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
      ]
    | [
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
        {
          /**
           * Form field name of the part.
           */
          name: string;
          /**
           * File name sent in the part's `Content-Disposition` as written; it may lie about the content.
           */
          filename: string;
          /**
           * Part `Content-Type` sent as written; it may lie about the content. Without it the part has no `Content-Type`.
           */
          mime?: string;
          /**
           * The synthetic file whose bytes the part carries (`docs/fixtures.md`, "Placeholders, multipart and preflight steps").
           */
          kind: "text" | "png" | "svg-script" | "html";
          /**
           * Byte length: the synthetic file is cut or padded to this size (`text` repeats its line).
           */
          size?: number;
        },
      ];
}
export interface CaseHead {
  $v: SchemaVersion2;
  /**
   * Path of the case directory under `fixtures/`.
   */
  id: string;
  /**
   * Case kind: `scenario` runs requests against a backend; every other kind is a list of vectors for one codec, run by unit tests.
   */
  kind:
    | "scenario"
    | "search"
    | "money"
    | "phone"
    | "widgetQuery"
    | "mask"
    | "documentTitle"
    | "cspStrict"
    | "cookieStrict"
    | "cookieRememberDevice"
    | "cookieTwinNames"
    | "exportCell"
    | "exportFilename"
    | "sort"
    | "devSchema"
    | "devDocsPage"
    | "devDocsSearch"
    | "changeLogSecret";
  /**
   * Short human title of the case.
   */
  title: string;
  /**
   * What the case proves, for readers; not compared.
   */
  description?: string;
  /**
   * Sections of docs/02-schema-contract.md this case pins.
   *
   * @minItems 1
   */
  contract: [string, ...string[]];
  /**
   * D116: the spec minor that first required this case (`1.0.0` for the 1.0 baseline; never a patch, never 0.x). A backend that claims "conforms to 1.N" passes every required case whose `since` is at most 1.N. Required on required access cases from 1.0.0 on (`check:cases`; before 1.0 a missing `since` is a warning and a present one must be `1.0.0`). Other cases may omit it.
   */
  since?: string;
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
 * A query parameter the server dropped instead of failing, in query-string order. `unknown`: not a visible column, filter or search key (a hidden column is reported exactly like a column that does not exist); `masked`: refers to a masked column; `not_allowed`: a visible, unmasked column that is not in `sort.allowed`, the filters or the SearchSpec allowlist (including `filter[k]` where `k` is a sort or filter field of a visible, unmasked column and the table sends no filter `k`, D41; the reasons are tried in this order: `unknown`, `masked`, `not_allowed`), or a value the table does not offer for this parameter (a `perPage` outside `perPageOptions`, D42); `disabled`: a feature switched off (e.g. `strict` without `strictToggle`, any `perPage`, the table's own size included, on a table without `perPageOptions` (a renderer SHOULD NOT send one there), or a control a dashboard table widget does not enable in `features`). An invalid filter value is never listed here: it is a 422 for a plain-JSON client and an error in `props.errors` for an Inertia visit (D41, D48); a blank one is no value and not listed either (D37). An `include` name (D120) is `unknown` when it is not in the actor's `includes`, and `not_allowed` past the tenth distinct name. A renderer SHOULD show these in a small dismissible notice that is not `role="alert"`: one line per entry (`param`, or `param=value` when echoed), at most 20, each cut at 120 characters, with the texts `ui.table.ignored.*` (D44). `param` and `value` are client input from the address: a renderer MUST render them as escaped plain text, never as HTML or through an HTML-interpolating i18n call (D44, D27).
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "ignored".
 *
 * This interface was referenced by `TableData1`'s JSON-Schema
 * via the `definition` "ignored".
 *
 * This interface was referenced by `TableData2`'s JSON-Schema
 * via the `definition` "ignored".
 */
export interface IgnoredParam {
  /**
   * Query key as sent: `filter[status]`, `search[sku]`, `strict`, or `sort`; `perPage` (reason `not_allowed` for a size the table does not offer, `disabled` without `perPageOptions`, D42); on a lazy dashboard table widget also `page` and `perPage` (reason `disabled` when the widget has pagination off). `include` for a refused relation name (D120).
   */
  param: string;
  /**
   * Echoed only for unbracketed parameters (`sort`, `strict`, `search`, `page`, `perPage`, the legacy `filter` string, and one name per entry of `include`, trimmed of Unicode White_Space (N3, D192), D120, whose names that are no `common#/$defs/name` are listed without `value`). For `sort`: the dropped sort key, e.g. `-phone`.
   */
  value?: string;
  reason: "unknown" | "masked" | "not_allowed" | "disabled";
}
/**
 * The exact result of the operation.
 */
export interface Money {
  amount: DecimalAmount;
  currency: CurrencyCode;
}
/**
 * Money wire value (§8.13). `amount` is a decimal string in major units; `currency` is ISO 4217. Canonical scale equals the currency exponent (`12.50` UAH, `1200` JPY); a larger scale is allowed only when the column or field declares `precision`. Storage (decimal, minor units) is a package detail. Display text travels separately as `formatted`.
 */
export interface Money1 {
  amount: DecimalAmount;
  currency: CurrencyCode;
}
/**
 * `apply`: the value an unmasked actor would receive (for `phone`, the E.164 string or a phone value `{number, country}`, read by its number) and the mask → the masked string on the wire, or null for a null value.
 */
export interface MaskVector {
  op: "apply";
  note?: string;
  input: {
    mask: Mask;
    /**
     * A cell's `v` or a form's `values[name]`.
     */
    value: string | number | boolean | unknown[] | {} | null;
  };
  expected: string | null;
}
/**
 * `title`: a page's `shared.xk.head` (present) and the fallbacks → the document title. Placeholders are replaced in one pass; substituted text is never rescanned.
 */
export interface DocumentTitleVector {
  op: "title";
  note?: string;
  input: {
    head: HeadSettings;
    breadcrumb?: string;
    payloadTitle?: string;
    dictionaryTitle?: string;
    brandTitle?: string;
    defaultTitle?: string;
  };
  expected: string;
}
/**
 * D125: the document head. Absent: the renderer manages no tag and no title on that page (and on a full visit to it removes the tags it manages and restores the default title). The server renders the same title and tags, marked `data-xk-head`, into the initial HTML document; the renderer keeps them in step after every full visit (partial reloads and plain-JSON loads change nothing) and owns only the tags it marks. Texts are plain text without control, line-separator or bidi-override characters: set as `document.title` or an attribute value, never parsed as HTML.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "head".
 */
export interface HeadSettings {
  /**
   * The page's own title, without the application name (`Price requests`, `Sign in`). Whitespace-only counts as absent. Absent: the last breadcrumb title, the payload's title, then the dictionary title (D125 item 2). Never a masked, sensitive or reveal-only value, and on `auth` pages never the account name or identifier.
   */
  title?: string;
  /**
   * The application name as the actor's locale shows it (`Acme`). Whitespace-only counts as absent. Absent: `layout.brand.title`, if any.
   */
  appName?: string;
  /**
   * How the page title and the application name combine into the document title: `{title}` exactly once, `{app}` at most once, no other braces. Default `{title} · {app}`. Placeholders are replaced in one pass; substituted text is never rescanned. Without a page title the document title is the application name; without an application name it is the page title (D125 item 2).
   */
  titleTemplate?: string;
  /**
   * `<meta name="description">` and, where Open Graph tags are emitted, `og:description`. Absent: the renderer removes the tag.
   */
  description?: string;
  /**
   * `<meta name="theme-color">`: one colour, or one per colour scheme (`media="(prefers-color-scheme: …)"`).
   */
  themeColor?:
    | string
    | {
        light: string;
        dark: string;
      };
  /**
   * `noindex` emits `<meta name="robots" content="noindex, nofollow">`; `index` emits none and turns on Open Graph (`<meta property="og:title|og:site_name|og:description|og:type">`). On `app` and `auth` pages (the effective layout kind, D18, D65) the renderer always emits `noindex, nofollow` and no Open Graph, whatever this says or when it is absent. On `guest` pages an absent `robots` leaves robots unmanaged. `index` is valid only with `layout.kind: "guest"` (`check:schema`), and servers send it only on pages that are public without a session and whose URL carries no token; a renderer treats `index` on any other page as `noindex`.
   */
  robots?: "noindex" | "index";
}
export interface Items {
  page: string;
  title: string;
  /**
   * @minItems 1
   */
  sections: [
    {
      heading: string;
      depth: number;
      text: string;
    },
    ...{
      heading: string;
      depth: number;
      text: string;
    }[],
  ];
}
/**
 * D248 item 3: the docs a server searches, built from the Markdown of the installed versions when the package is built.
 *
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "docsIndex".
 */
export interface DevDocsIndex {
  source: "spec" | "backend" | "renderer";
  version: string;
  pages: Items[];
}
/**
 * D249 item 2: `attributes` (after) and `old` (before), by attribute name; only the attributes that changed, never a secret one.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "attributeChanges".
 */
export interface ChangeLogAttributeChanges {
  attributes?: {
    /**
     * A JSON scalar as the model serializes the attribute, or `null`.
     */
    [k: string]: string | number | boolean | null | undefined;
  };
  old?: {
    /**
     * A JSON scalar as the model serializes the attribute, or `null`.
     */
    [k: string]: string | number | boolean | null | undefined;
  };
}
/**
 * D249 item 2: xitekit's member of `properties`. `v` is `1`; `secretChanged` lists, unique and sorted, the secret attributes whose value changed (their values are nowhere); `scope` is the registry's scope snapshot (item 6), attribute name to value.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "xitekit".
 */
export interface ChangeLogProperties {
  v: 1;
  origin: ChangeLogOrigin;
  /**
   * @minItems 1
   */
  secretChanged?: [Name, ...Name[]];
  scope?: {
    [k: string]: SafeInteger | string | undefined;
  };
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
 * Body of a 400, 401 (D161), 403, 404 or 409 response when the server sends one (a 400 for a reorder body that is not a reorder request, D52; a 409 of an action call to a plain-JSON client, D40), and of every 429 (any rate-limited plain-JSON call under `/_xk/`, submits included, with `Retry-After` in whole seconds, at least 1; docs/decisions.md D26, D50): a single human-readable `message` and nothing else. The message text is not part of the contract (conformance steps do not compare it), but it must never carry data the actor may not see.
 *
 * This interface was referenced by `Common`'s JSON-Schema
 * via the `definition` "errorBody".
 */
export interface ErrorBody {
  message: PlainText;
}
/**
 * Dashboard page (`kind: "dashboard"`, docs/dashboard.md): a page payload like `table` and `form`, holding an ordered list of widgets. A widget the actor may not see is absent, never flagged; an empty `widgets` list is valid. There is no access key on the wire. Page commands (`buttons`, D100) are global `link` or `modal` commands with unique keys. Widget ids are unique within the page, and so are the `table.id` values of embedded tables; every `span` is <= `grid.cols` (12 without `grid`). `check:schema` checks these rules, which JSON Schema cannot express.
 */
export interface Dashboard {
  $v: SchemaVersion;
  kind: "dashboard";
  id: Identifier1;
  /**
   * Server-localized title, not empty. Without it the client shows `ui.dashboard.title`.
   */
  title?: PlainText;
  description?: PlainText;
  grid?: DashboardGrid;
  /**
   * D100: page commands of the dashboard in display order, already filtered for the actor, shown in the page header. Every command has `scope: "global"`; `kind` is `link` or `modal` (no `action`: a dashboard has no endpoint to post to). A `modal` loads its form as D59 says (no `key`; D95 `keyless` allowed), after a save follows the answer's `redirect`, otherwise reloads the dashboard (D59 item 6). Keys are unique in this list (`check:schema`). Send it only to renderers pinned on 0.6.0-alpha.21 or later.
   *
   * @maxItems 50
   */
  buttons?: (Command & {
    scope?: "global";
    kind?: "link" | "modal";
  })[];
  /**
   * Widgets in display order, already filtered for the actor. May be empty.
   */
  widgets: DashboardWidget[];
}
/**
 * Value of a `link` stat: a label and a same-origin target (`localHref`, as notification links, D21).
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "statLink".
 */
export interface StatLink {
  label: PlainText;
  href: LocalHref;
}
/**
 * Table widget with the table schema and its first page inline.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "embeddedTable".
 */
export interface EmbeddedTableWidget {
  type: "table";
  id: Identifier;
  /**
   * Server-localized widget title, not empty.
   */
  title?: PlainText;
  span?: GridSize2;
  /**
   * Embedded widgets have no URL to re-query, so only `selection` may be switched on; `pagination`, `sort`, `filters`, `search`, `history` (D72) and `reorder` (D92, whose re-request needs the lazy `url`) need a lazy widget.
   */
  features?: TableWidgetFeatures & {
    pagination?: false;
    sort?: false;
    filters?: false;
    search?: false;
    history?: false;
    reorder?: false;
  };
  table: Table;
  data: TableData;
}
/**
 * Table schema (§2). Cached by the client; data comes separately (table-data.schema.json). Row scoping never appears here (§6a.1). Hidden columns are absent from `columns`, `includes`, `sort.allowed`, `filters` and `search`; masked columns are not in `sort.allowed`, `filters` or `search`.
 */
export interface Table {
  $v: SchemaVersion;
  kind: "table";
  id: Identifier2;
  title?: PlainText;
  endpoint: Endpoint;
  can?: Can;
  /**
   * @minItems 1
   */
  columns: [Column, ...Column[]];
  /**
   * Filter `name`s MUST be unique within the table: the query (`filter[name]`) and `meta.filters` are keyed by name (D41; `check:schema` checks it, D68).
   */
  filters?: Filter[];
  search?: SearchSpec;
  sort?: TableSort;
  pagination?: TablePagination;
  /**
   * Single commands: `global` (toolbar) and `row`. Command `key`s MUST be unique within each of `buttons.global`, `buttons.row` and `actions` separately (D39; `check:schema` checks it, D68). The same `key` MAY appear in more than one of those lists. `POST {endpoint}/buttons/{key}` is disambiguated by the body and the commands the table has (D39): with `rowKey`, a row `action` if one exists, otherwise the global `action` with `rowKey` ignored; without `rowKey`, the global `action` if one exists, otherwise 422 `rowKey` if a row `action` exists, otherwise 404; bulk commands keep `POST {endpoint}/actions/{key}`. `can.<key>` (D43) hides every command of that key, in every scope it appears in; the error key of D40, `rows[].links[key]` and a command `throttle` key follow the command that ran or that owns the link.
   */
  buttons?: {
    global?: (Command & {
      scope?: "global";
    })[];
    row?: (Command & {
      scope?: "row";
    })[];
  };
  /**
   * Bulk commands. Their `key`s MUST be unique within `actions` (D39). The same `key` MAY also appear on a row or global command; `POST {endpoint}/actions/{key}` always runs the bulk command.
   */
  actions?: (Command & {
    scope?: "bulk";
  })[];
  selectable?: boolean;
  /**
   * The table accepts `POST {endpoint}/reorder` (`#/$defs/reorderRequest`). A declared property of the table, never derived from the actor's reorder ability: a reorder call to a table without it is 404, an actor without the ability gets 403 (D34, D52). A server sets it only when the table's default order (no `sort` parameter) is the order column ascending, then key, with distinct values; renderers enable reordering only in that default order (no filters, no search) and send every move as `{op: "order", keys}` naming only rows on screen (D92, D93).
   */
  sortableRows?: boolean;
  /**
   * D120: relations a plain-JSON client MAY ask for with `include=a,b` on the table's data call (bare `include` also on a lazy widget `url`; never namespaced, D72), at most 10 names. Per actor: only relations the actor may see; absent when none remain. Optional extra for API clients; renderers do not send it, and the server loads what the declared columns need on its own (D120 item 1). Without `includes` the server does not read `include` at all.
   *
   * @minItems 1
   * @maxItems 10
   */
  includes?:
    | [Name]
    | [Name, Name]
    | [Name, Name, Name]
    | [Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name, Name, Name, Name]
    | [Name, Name, Name, Name, Name, Name, Name, Name, Name, Name];
  export?: TableExport;
  views?: TableViews;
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
   * Page sizes a client may request with `perPage`. Any other size (except `perPage`) falls back to `perPage` and is reported in `meta.ignored` as `not_allowed`; without `perPageOptions` any `perPage` parameter, the table's own size included, is ignored as `disabled`, so a renderer SHOULD NOT send one (D42).
   *
   * @minItems 1
   */
  perPageOptions?: [number, ...number[]];
  mode?: "numbered" | "simple";
}
/**
 * D245: the table offers `GET {endpoint}/export?format=…` with the table's own query (`filter[...]`, `search`, `search[...]`, `strict`, `sort`; `page` and `perPage` are ignored) and an optional `selection=1`. Sent only to an actor who holds the table's export ability, which is not `see` and is off by default; without `export` there is no export control and the endpoint answers `404`. The file holds exactly the rows, columns and masks the actor's table would show, never a hidden or `sensitive` value in clear, never more than `maxRows` rows (a larger result is a `422` under `export` before any byte of the file), with formula injection neutralised (CSV: a `'` before a text cell that starts with `=`, `+`, `-`, `@`, U+0009 or U+000D after optional spaces; XLSX: text only as string cells, never formulas).
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "export".
 */
export interface TableExport {
  formats: Formats;
  /**
   * Most rows one export may hold (default 10000). A result with more rows is refused with `422` under `export` (`ui.table.export.too_many`), never cut.
   */
  maxRows?: number;
  /**
   * CSV field separator (default `,`). `;` suits spreadsheets whose locale uses a decimal comma.
   */
  delimiter?: "," | ";";
  /**
   * Base of the file name, without extension or date. The server appends `-YYYY-MM-DD` (UTC) and the extension; without it the base is the table `id`. Plain text, 1 to 80 code points, no control character, none of `/ \\ : * ? " < > |`, not starting with `.`.
   */
  filename?: string;
}
/**
 * D246: the actor may save the table's state as named personal views (`GET`, `POST {endpoint}/views`, `GET`, `PUT`, `DELETE {endpoint}/views/{id}`); without `views` the endpoints answer `404`. A page table, or a lazy dashboard table widget with `features.history` (D72); never an embedded widget.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "views".
 */
export interface TableViews {
  /**
   * Most views one actor keeps for this table (default 20). Saving one more is a `422` under `name` (`ui.table.views.limit`).
   */
  max?: number;
  defaultState?: TableViewState;
}
/**
 * D246: one saved view as the server answers it. `state` is reduced to the pairs the actor may use now (pairs that became invalid stay out of every answer).
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "view".
 */
export interface TableView {
  id: TableViewId;
  name: TableViewName;
  default: boolean;
  state: TableViewState1;
}
/**
 * D246: `GET {endpoint}/views` answers the actor's own views of this table, oldest first, with `Cache-Control: no-store`.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewList".
 */
export interface TableViewList {
  /**
   * @maxItems 50
   */
  items: TableView[];
}
/**
 * D246: body of `POST {endpoint}/views`. `default: true` makes it the actor's default view and clears the mark on the previous one.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewSaveRequest".
 */
export interface TableViewSaveRequest {
  name: string;
  state: TableViewStateInput;
  default?: boolean;
}
/**
 * D246: body of `PUT {endpoint}/views/{id}`; a key left out keeps its value. `default: false` clears the mark.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewUpdateRequest".
 */
export interface TableViewUpdateRequest {
  name?: string;
  state?: TableViewStateInput;
  default?: boolean;
}
/**
 * D246: answer of a successful `POST` (`201`) or `PUT` (`200`) of a view, with `Cache-Control: no-store`. The server stores only the pairs valid for the actor now; `meta.ignored` lists the ones it dropped, with the reasons of a table query (`table-data.schema.json#/$defs/ignored`; `page` is `not_allowed`, any other key a view never keeps `unknown`), in the order sent. Absent when none was dropped.
 *
 * This interface was referenced by `Table`'s JSON-Schema
 * via the `definition` "viewSaveResponse".
 */
export interface TableViewSaveResponse {
  view: TableView;
  meta?: {
    /**
     * @minItems 1
     */
    ignored: [IgnoredParam, ...IgnoredParam[]];
  };
}
/**
 * Rows and meta of the embedded table, as for a table page.
 */
export interface TableData {
  rows: Row[];
  meta: TableMeta;
  /**
   * D120: related records asked for with `include=` on a plain-JSON call, by relation name, then by row key (`String(key)`). A to-one relation is a `relatedRow` or `null`; a to-many relation is a list of the first 100 related records inside the actor's scope, ordered by key (integers numerically before strings, strings by UTF-16 code units), without a total. Related records pass the related resource's own scope, visibility and masks for the actor: a to-one record outside the scope is `null` exactly as when there is none, a to-many one is left out, a hidden column is absent, a masked cell is masked. Present only when at least one requested name was applied; every row of `rows` has an entry under each applied name, and each name is either to-one or to-many in every entry.
   */
  included?: {
    [k: string]:
      | {
          [k: string]: RelatedRow | null | RelatedRow[] | undefined;
        }
      | undefined;
  };
}
/**
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "row".
 *
 * This interface was referenced by `TableData1`'s JSON-Schema
 * via the `definition` "row".
 *
 * This interface was referenced by `TableData2`'s JSON-Schema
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
   * Per-row same-origin href (`localHref`) of `link` commands, by command key. A row link wins over the command `href`; one that is not a `localHref` drops the command for that row, with no fallback; a key without a command is ignored (D43).
   */
  links?: {
    [k: string]: LocalHref | undefined;
  };
  /**
   * D96: per-row wording of row commands' confirmations, by command key (`common.schema.json#/$defs/rowConfirm`). For this row it replaces the text of a confirmation the command already shows (its own `confirm` or the D87 default); `danger` and labels the entry leaves out come from the command's `confirm`. Ignored for a command that shows no confirmation (`confirm: false`, an unconfirmed `link` or `modal`) and for a key that names no row command of this row. Server-built plain text naming the row only with this row's key and values sent unmasked in this row's cells; no placeholders. A malformed entry drops that command for this row; a `confirms` that is not a valid object drops every confirmed row command of this row (D43). Send it only to renderers pinned on 0.6.0-alpha.18 or later.
   */
  confirms?: {
    [k: string]: RowConfirm | undefined;
  };
  selectable?: boolean;
}
/**
 * Effective state after the server applied and cleaned the query. `total` is counted inside the actor scope.
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "meta".
 *
 * This interface was referenced by `TableData1`'s JSON-Schema
 * via the `definition` "meta".
 *
 * This interface was referenced by `TableData2`'s JSON-Schema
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
  /**
   * Applied filters by name, in their typed state (D38), the shape of a filter `default`: `true`/`false` for a `boolean` filter without `options`; the declared option `value` with its type for a filter with `options`; safe integers, or decimal strings for fractional values, for `number` and `number_range` (D68 (1)); strings for `date`, `date_range` and `text` (trimmed); strings exactly as sent for `async_select` (`filter[owner]=12` is `"12"`), a list for `multiple`. A default the server applied is reported (D36); a blank filter is absent (D37).
   */
  filters: {
    [k: string]: FilterValue2 | undefined;
  };
  selection?: Selection;
  ignored: IgnoredParam[];
}
/**
 * Server-side selection state (§3, §8.3.1), scoped by table id and actor, never by Referer. Response of `POST {endpoint}/selection` (exactly `endpoint + "/selection"`, D25) and `meta.selection`. Keys outside the actor scope are dropped; `all` selects within the scope and the current filters. `state` is the table-state token of D66, also sent with the run.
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
 * D120: one related record: its key and the cells of the related resource's columns the actor may see (cell rules as `#/$defs/cell`).
 *
 * This interface was referenced by `TableData`'s JSON-Schema
 * via the `definition` "relatedRow".
 *
 * This interface was referenced by `TableData1`'s JSON-Schema
 * via the `definition` "relatedRow".
 *
 * This interface was referenced by `TableData2`'s JSON-Schema
 * via the `definition` "relatedRow".
 */
export interface RelatedRow {
  key: Key;
  cells: {
    [k: string]: Cell | undefined;
  };
}
/**
 * Table widget loaded by the client with `GET {url}` after the page renders.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "lazyTable".
 */
export interface LazyTableWidget {
  type: "table";
  id: Identifier;
  /**
   * Server-localized widget title, not empty.
   */
  title?: PlainText;
  span?: GridSize3;
  features?: TableWidgetFeatures;
  url: WidgetUrl;
}
/**
 * D78: how the renderer formats values on axes, tooltips and the table view with the locale's `Intl.NumberFormat`: `number` (the default, also for `{}`), `percent` (the value is already a percentage, `12.5` shows as 12.5 %), or `money` with an ISO 4217 `currency` (values are amounts in currency units as canonical chart figures, `"1250.5"`, not money amounts at the currency scale; the renderer shows the currency's own fraction digits and ignores `decimals`). `decimals` fixes the fraction digits for `number` and `percent` (0 to 6); without it, tooltips and the table view use the renderer's default. Axis ticks (D108) never repeat a label: with `decimals` (or the currency's digits for `money`) the tick step is a multiple of that precision; without it, ticks show the fewest fraction digits (at most 6) that keep adjacent labels distinct, so 41.5, 42, 42.5 are not all shown as 42; when that is not enough, the renderer draws fewer ticks, but always at least two distinct labels, adding fraction digits on the axis only when `decimals` cannot give two. Axes MAY use compact notation while every formatted tick stays distinct; tooltips and the table view never do. On `scatter` the format applies to `y`; `x` is a plain number.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chartFormat".
 */
export interface ChartValueFormat {
  style?: "number" | "percent" | "money";
  currency?: CurrencyCode;
  decimals?: number;
}
/**
 * D78: one series. `values` for category and part-of-whole charts (one entry per label, `null` for a gap), `points` for `scatter`; never both. `key` is unique in the chart; `label` is server-localized plain text shown in the legend and tooltip.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "chartSeries".
 */
export interface ChartSeries {
  key: Identifier;
  label: PlainText;
  color?: Color;
  /**
   * @maxItems 1000
   */
  values?: ((SafeInteger | Decimal) | null)[];
  /**
   * @maxItems 1000
   */
  points?: {
    /**
     * A figure: a safe integer or a canonical decimal string (D68).
     *
     * This interface was referenced by `Dashboard`'s JSON-Schema
     * via the `definition` "chartNumber".
     */
    x: SafeInteger | Decimal;
    /**
     * A figure: a safe integer or a canonical decimal string (D68).
     *
     * This interface was referenced by `Dashboard`'s JSON-Schema
     * via the `definition` "chartNumber".
     */
    y: SafeInteger | Decimal;
  }[];
}
/**
 * Body of `GET {url}` for a lazy table widget: the table schema and its first page, the same pair an embedded widget carries.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "tableWidgetResponse".
 */
export interface TableWidgetResponse {
  table: Table;
  data: TableData1;
}
/**
 * Table data props `table.rows` and `table.meta` (§2.1), reloaded with Inertia partial reloads. Cells are structured JSON; there is no raw HTML anywhere (§8.2).
 */
export interface TableData1 {
  rows: Row[];
  meta: TableMeta;
  /**
   * D120: related records asked for with `include=` on a plain-JSON call, by relation name, then by row key (`String(key)`). A to-one relation is a `relatedRow` or `null`; a to-many relation is a list of the first 100 related records inside the actor's scope, ordered by key (integers numerically before strings, strings by UTF-16 code units), without a total. Related records pass the related resource's own scope, visibility and masks for the actor: a to-one record outside the scope is `null` exactly as when there is none, a to-many one is left out, a hidden column is absent, a masked cell is masked. Present only when at least one requested name was applied; every row of `rows` has an entry under each applied name, and each name is either to-one or to-many in every entry.
   */
  included?: {
    [k: string]:
      | {
          [k: string]: RelatedRow | null | RelatedRow[] | undefined;
        }
      | undefined;
  };
}
/**
 * Body of `GET {url}` for a lazy list (D119): exactly `{items}`.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "listWidgetResponse".
 */
export interface ListWidgetResponse {
  items: ListItems;
}
/**
 * Body of `GET {url}` for a lazy progress widget (D119): `{value, max, valueText?, tone?}` under the widget's rules.
 *
 * This interface was referenced by `Dashboard`'s JSON-Schema
 * via the `definition` "progressWidgetResponse".
 */
export interface ProgressWidgetResponse {
  /**
   * Non-negative: a safe integer or a canonical decimal string (D68).
   *
   * This interface was referenced by `Dashboard`'s JSON-Schema
   * via the `definition` "progressNumber".
   */
  value: SafeInteger | Decimal;
  /**
   * Non-negative: a safe integer or a canonical decimal string (D68).
   */
  max: SafeInteger | Decimal;
  /**
   * Server-localized reading such as `3 of 5 steps`; without it the renderer shows the whole percentage `floor(100 × value / max)` in the display locale.
   */
  valueText?: PlainText;
  tone?: Tone;
}
/**
 * Detail page (`kind: "detail"`, docs/detail.md, D54): one record, read-only. Labelled values in sections (each value in the cell shape of `table-data.schema.json`), the record's commands, and optional dashboard widgets for related lists and figures. Carried by the `Xitekit` Inertia page like every other kind (D16), with no `data` prop. Editing is a form (a `link` or `modal` command), never inline. A value the actor may not see is absent; a masked value is a masked cell (B1, Q3) and is revealed through `POST {endpoint}/reveal` with `{key: model.key, column: item name}`. A page is laid out either with `sections` (and optional `widgets`) or, since D77, with `blocks`: typed, reusable blocks in display order on the grid; never both. An optional header `status` badge and `meta` items show under the title in both layouts. Section and block ids are unique, item names are unique across the page, and widget ids, embedded table ids and spans follow the dashboard rules; `check:schema` checks these rules, which JSON Schema cannot express.
 */
export interface Detail {
  $v: SchemaVersion;
  kind: "detail";
  id: Identifier3;
  /**
   * Server-localized title of the record (usually its label), not empty.
   */
  title: PlainText;
  description?: PlainText;
  endpoint: Endpoint7;
  model: DetailModel;
  /**
   * Back link of the page, a same-origin `localHref` (D68), as on a form page.
   */
  back?: {
    href: LocalHref;
  };
  breadcrumbs?: Breadcrumb[];
  /**
   * Sections in display order, already filtered for the actor. A section of which the actor may see no value is absent. May be empty.
   */
  sections?: DetailSection[];
  /**
   * Commands of the record in display order, already filtered for the actor. Every command has `scope: "global"`; `kind` is `link`, `modal` or `action` (D54). Keys are unique in this list (D39; `check:schema` checks it, D68).
   */
  buttons?: (Command & {
    scope?: "global";
    kind?: "link" | "modal" | "action";
  })[];
  grid?: DashboardGrid;
  /**
   * Related lists and figures below the sections, as dashboard widgets (D14, D17, D55, D56): table widgets for relations, stats, charts, lists and progress bars (D119). Same rules as on a dashboard: ids unique, each widget table with an id of its own, `span` within `grid.cols` (the D62 default without it), a widget the actor may not see absent.
   */
  widgets?: DashboardWidget[];
  status?: Badge1;
  /**
   * D77: up to 6 key facts under the title, as detail items (label and a value in the cell shape). Item names are unique across the page, meta included, so a masked meta value is revealed like any item. A meta item has no `span`. When the actor may see none, `meta` is left out (it is never empty).
   *
   * @minItems 1
   * @maxItems 6
   */
  meta?:
    | [
        DetailItem & {
          span?: never;
        },
      ]
    | [
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
      ]
    | [
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
      ]
    | [
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
      ]
    | [
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
      ]
    | [
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
        DetailItem & {
          span?: never;
        },
      ];
  /**
   * D77: the page body as typed blocks in display order, already filtered for the actor: a block the actor may not see is absent, and a block with nothing to show is left out. Blocks flow on the grid (`grid.cols`, 12 without it) by `span`; on phones one block per row. Without `span` a `stat` block covers `ceil(cols / 4)` columns (D62) and every other block the full row. Block ids are unique across the page, table ids are unique, every `span` is at most `grid.cols` (`check:schema`). May be empty.
   *
   * @maxItems 100
   */
  blocks?: DetailBlock[];
}
/**
 * The record shown. `key` is the record key used for reveal (`{key, column}`) and by any form opened from the page. `updatedAt` is the record's version when the page was built (`common.schema.json#/$defs/instant`); a form opened from the page carries its own `model.updatedAt` (or `model.version`, D67) as the lock token (Q22); the detail `model` has no `version`.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "model".
 */
export interface DetailModel {
  key: Key;
  updatedAt?: Instant1;
}
/**
 * A titled group of values. Sections do not nest.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "section".
 */
export interface DetailSection {
  id: Identifier;
  /**
   * Server-localized section title, not empty. Without it the section has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Number of label/value columns on wide screens, 1–4; the renderer picks without it.
   */
  columns?: number;
  /**
   * @minItems 1
   */
  items: [DetailItem, ...DetailItem[]];
}
/**
 * One labelled value. `name` is unique across the page and is the `column` of a reveal request for a masked value.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "item".
 */
export interface DetailItem {
  name: Name;
  /**
   * Server-localized label, not empty.
   */
  label: PlainText;
  value: Cell1;
  /**
   * How many of the section's or `fields` block's `columns` the item covers; at most `columns` (`check:schema`). Not on `meta` items.
   */
  span?: number;
}
/**
 * D77: the record's status as a badge under the title (`common.schema.json#/$defs/badge`: short text and a color token).
 */
export interface Badge1 {
  text: string;
  color?: Color;
}
/**
 * Labelled values, as a section (D54): items in the cell shape, masked values revealed with `{key: model.key, column: item name}`; item names unique across the page; an item `span` at most `columns`.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "fieldsBlock".
 */
export interface DetailFieldsBlock {
  type: "fields";
  id: Identifier;
  /**
   * Server-localized block title, not empty; without it the block has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  /**
   * Number of label/value columns inside the block on wide screens, 1–4; the renderer picks without it.
   */
  columns?: number;
  /**
   * @minItems 1
   */
  items: [DetailItem, ...DetailItem[]];
}
/**
 * Files and images of the record (`common.schema.json#/$defs/media`, as a media cell and D69). Only raster images are shown inline; every other file is a download link with its name and size. URLs come from the server, served by a session-checked endpoint or signed (`docs/security.md` §4 and §6), from the app's origin or a media host listed in the CSP; the renderer never builds one. Item `id`s are unique within the block (`check:schema`).
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "mediaBlock".
 */
export interface DetailMediaBlock {
  type: "media";
  id: Identifier;
  /**
   * Server-localized block title, not empty; without it the block has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  /**
   * @minItems 1
   * @maxItems 100
   */
  items: [Media, ...Media[]];
}
/**
 * A timeline of the record (changes, comments, events), newest first as the server orders it, at most 100 entries embedded. Entries are filtered for the actor like every value: an entry about something the actor may not see is absent. D99: with `url` and `cursor` the renderer loads older entries on demand ("load more", `ui.detail.activity_more`); `href` leads to a full page.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "activityBlock".
 */
export interface DetailActivityBlock {
  type: "activity";
  id: Identifier;
  /**
   * Server-localized block title, not empty; without it the block has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  /**
   * @minItems 1
   * @maxItems 100
   */
  items: [DetailActivityEntry, ...DetailActivityEntry[]];
  href?: LocalHref15;
  url?: WidgetUrl4;
  /**
   * D99: opaque position after the last embedded entry, bound by the server to the actor, the login session, the record and this block; present only when older entries exist; together with `url`.
   */
  cursor?: string;
}
/**
 * One timeline entry: when (`at`, UTC), what (`text`), optionally who (`actor`, display text only, never an id or email the actor may not see), an icon and a color token. All plain text. An entry's `text` and `actor` never contain a value hidden from or masked for the actor (old or new): such an entry is absent or names the field only.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "activityEntry".
 */
export interface DetailActivityEntry {
  at: Instant1;
  text: PlainText;
  actor?: PlainText;
  icon?: Icon;
  color?: Color;
}
/**
 * An application block: a component registered in the renderer (`registerBlock`) with JSON props. A renderer that has no component of that name leaves the whole block out (heading and grid cell included) and MAY warn in development.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "componentBlock".
 */
export interface DetailComponentBlock {
  type: "component";
  id: Identifier;
  /**
   * Server-localized block title, not empty; without it the block has no heading.
   */
  title?: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  component: ComponentName;
  /**
   * JSON props for the component; never markup, never rendered as HTML. Filtered for the actor like every value: nothing hidden from or masked for the actor, no secret, handle or token (`docs/security.md` §4), every number a safe integer and fractions as decimal strings (D68).
   */
  props?: {};
}
/**
 * D228: a graph of steps (a decision path, a pipeline, a workflow): nodes in optional lanes, joined by directed edges, laid out by the renderer. Text only: titles, labels and values are server-formatted plain text rendered escaped, never markup, code or CSS; colors are tokens. Filtered for the actor like every value: no node, value, drawer row or edge about something hidden from or masked for the actor, no secret, handle or token (`docs/security.md` §4). Node ids and lane ids unique in the block, `lane` names a lane (every node has one once `lanes` is sent), edges join two different nodes of the block, at most one edge per ordered pair, at most 1000 drawer rows in the block (`check:schema`).
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowBlock".
 */
export interface DetailFlowBlock {
  type: "flow";
  id: Identifier;
  /**
   * Server-localized title, required: it is the graph's accessible name.
   */
  title: PlainText;
  description?: PlainText;
  /**
   * Columns of the grid the block covers, at most `grid.cols` (`check:schema`).
   */
  span?: number;
  /**
   * Main direction of the layout: `right` (default, lanes as rows) or `down` (lanes as columns).
   */
  direction?: "right" | "down";
  /**
   * Plot height: `sm`, `md` (default) or `lg`; the renderer maps them to its sizes.
   */
  height?: "sm" | "md" | "lg";
  /**
   * Swimlanes in display order.
   *
   * @minItems 1
   * @maxItems 20
   */
  lanes?:
    | [DetailFlowLane]
    | [DetailFlowLane, DetailFlowLane]
    | [DetailFlowLane, DetailFlowLane, DetailFlowLane]
    | [DetailFlowLane, DetailFlowLane, DetailFlowLane, DetailFlowLane]
    | [DetailFlowLane, DetailFlowLane, DetailFlowLane, DetailFlowLane, DetailFlowLane]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ]
    | [
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
        DetailFlowLane,
      ];
  /**
   * @minItems 1
   * @maxItems 200
   */
  nodes: [DetailFlowNode, ...DetailFlowNode[]];
  /**
   * @maxItems 400
   */
  edges?: DetailFlowEdge[];
}
/**
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowLane".
 */
export interface DetailFlowLane {
  id: Identifier;
  title: PlainText;
}
/**
 * D228: one step. At most one of `href` (a same-origin page link) and `drawer` (rows shown in a side panel on activation).
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowNode".
 */
export interface DetailFlowNode {
  id: Identifier;
  lane?: Identifier;
  title: PlainText;
  icon?: Icon;
  /**
   * @maxItems 4
   */
  badges?: [] | [Badge] | [Badge, Badge] | [Badge, Badge, Badge] | [Badge, Badge, Badge, Badge];
  /**
   * @maxItems 8
   */
  values?:
    | []
    | [DetailFlowValue]
    | [DetailFlowValue, DetailFlowValue]
    | [DetailFlowValue, DetailFlowValue, DetailFlowValue]
    | [DetailFlowValue, DetailFlowValue, DetailFlowValue, DetailFlowValue]
    | [DetailFlowValue, DetailFlowValue, DetailFlowValue, DetailFlowValue, DetailFlowValue]
    | [
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
      ]
    | [
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
      ]
    | [
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
        DetailFlowValue,
      ];
  /**
   * D228: the diff state against a compared graph: `normal` (default), `changed`, `added` or `removed`; shown by more than color (`ui.flow.state.*`).
   */
  state?: "normal" | "changed" | "added" | "removed";
  href?: LocalHref;
  drawer?: DetailFlowDrawer;
}
/**
 * D228: one labelled value, server-formatted text.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowValue".
 */
export interface DetailFlowValue {
  label: PlainText;
  text: PlainText;
}
/**
 * D228: the details of a node, text only.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowDrawer".
 */
export interface DetailFlowDrawer {
  title?: PlainText;
  /**
   * @minItems 1
   * @maxItems 50
   */
  rows: [DetailFlowValue, ...DetailFlowValue[]];
}
/**
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "flowEdge".
 */
export interface DetailFlowEdge {
  from: Identifier;
  to: Identifier;
  label?: PlainText;
  /**
   * D228: the diff state against a compared graph: `normal` (default), `changed`, `added` or `removed`; shown by more than color (`ui.flow.state.*`).
   */
  state?: "normal" | "changed" | "added" | "removed";
}
/**
 * D249 item 10: one changed field, by its name and label. A shown value is `old` (before) and `new` (after); a masked item (a `sensitive` field without the unmask ability, or a secret) carries `masked: true` and neither value.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "changesItem".
 */
export interface DetailChangesItem {
  name: Name;
  label: PlainText;
  /**
   * Display text of the value (D249 item 10), or `null` for an empty value, shown as `ui.changes.empty`.
   */
  old?: PlainText | null;
  /**
   * Display text of the value (D249 item 10), or `null` for an empty value, shown as `ui.changes.empty`.
   */
  new?: PlainText | null;
  masked?: true;
}
/**
 * D99: answer of `GET {url}?cursor=` of an activity block: the next older entries (0 to 100, same rules as the block's `items`) and the cursor after them, `null` when there are no more.
 *
 * This interface was referenced by `Detail`'s JSON-Schema
 * via the `definition` "activityPage".
 */
export interface DetailActivityPage {
  /**
   * @maxItems 100
   */
  items: DetailActivityEntry[];
  cursor: string | null;
}
/**
 * D248: the development MCP server for coding agents. The root is the server's tool list (`fixtures/dev-mcp/valid/xitekit.json`): its `instructions`, the `closed` text it answers outside `local` and `testing`, and each tool with its input schema and the `$defs` entry its structured output follows. The server is never part of a production surface: stdio only, off unless the application turns it on, read-only, and it never answers with a record value, a secret or a token (`#/$defs/redaction`).
 */
export interface DevMcpServer {
  /**
   * The MCP `instructions` the server sends at initialize, word for word.
   */
  instructions: string;
  /**
   * The text of the error every call answers, and of the server's instructions, when the application's environment is neither `local` nor `testing` or the server is not turned on. `tools/list` is then empty.
   */
  closed: string;
  /**
   * @minItems 1
   */
  tools: [DevMcpTool, ...DevMcpTool[]];
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "tool".
 */
export interface DevMcpTool {
  name: string;
  title: string;
  description: string;
  /**
   * The MCP `inputSchema`, sent as written: a closed JSON Schema 2020-12 object.
   */
  inputSchema: {
    type: "object";
    additionalProperties: false;
  };
  /**
   * The `$defs` entry of this schema that the tool's `structuredContent` follows; a server sends that definition, with its references resolved, as the tool's `outputSchema`.
   */
  output:
    | "searchDocsResult"
    | "readDocResult"
    | "pageList"
    | "pageDescription"
    | "pageSchemaResult"
    | "doctorReport";
  annotations: {
    readOnlyHint: true;
    destructiveHint: false;
    idempotentHint: true;
    openWorldHint: false;
  };
}
/**
 * D248 item 5: what `page-schema` keeps of a payload. An object member whose name is in `keep` is walked; any other member (a name in `data`, or a name no schema declares) is replaced with `"[redacted:<type>]"` (`string`, `number`, `boolean`, `array`, `object`; `null` stays `null`). A member named in `flags` keeps only a boolean; any other value there is replaced. A string under a name in `hrefs` keeps the path of a local href, and its query or fragment becomes `?[redacted]` or `#[redacted]`; a string there that is not a local path is replaced whole. On every form and detail page the root members named in `recordRoot` are replaced, except `title` on a form without a `model`. `keep` and `data` together are every property name the wire schemas of this version declare (every schema but `case*` and `dev-mcp`), and they share none (`check:vectors`).
 *
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "redaction".
 */
export interface DevSchemaRedaction {
  keep: string[];
  data: string[];
  hrefs: string[];
  flags: string[];
  recordRoot: string[];
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "searchDocsResult".
 */
export interface DevSearchDocsResult {
  matches: Matches;
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "pageList".
 */
export interface DevPageList {
  /**
   * @maxItems 2000
   */
  pages: {
    /**
     * The route template, its parameters in braces: `/items/{item}`.
     */
    route: string;
    kind: "table" | "form" | "detail" | "dashboard" | "auth" | "custom";
    /**
     * The route's name, or its path when it has none.
     */
    name: string;
    /**
     * The menu entry that opens the page, if any: its title and the titles of its groups, outermost first.
     *
     * @maxItems 10
     */
    menu?:
      | []
      | [string]
      | [string, string]
      | [string, string, string]
      | [string, string, string, string]
      | [string, string, string, string, string]
      | [string, string, string, string, string, string]
      | [string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string]
      | [string, string, string, string, string, string, string, string, string, string];
    /**
     * The ability the page declares for opening it, if it declares one.
     */
    ability?: string | null;
  }[];
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "pageDescription".
 */
export interface DevPageDescription {
  route: LocalHref;
  /**
   * The `as` user key the call named, echoed back.
   */
  actor: string | SafeInteger;
  /**
   * The HTTP status the actor's request answered. Only a `200` lists elements.
   */
  status: number;
  kind?: "table" | "form" | "detail" | "dashboard" | "auth" | "custom";
  /**
   * @maxItems 5000
   */
  elements: {
    kind:
      | "field"
      | "column"
      | "filter"
      | "command"
      | "widget"
      | "section"
      | "block"
      | "tab"
      | "export"
      | "views";
    /**
     * Where the element is declared, as a dotted path of ids and names: `columns.price`, `buttons.row.publish`, `sections.costs.items.cost`.
     */
    path: string;
    name: string;
    /**
     * The ability the element's declaration checks, or `null` when it checks none.
     */
    ability: string | null;
    /**
     * Whether the actor receives the element. A declaration the actor does not receive is listed by path, name and ability only.
     */
    seen: boolean;
    flags?: (
      "secret" | "masked" | "sensitive" | "revealable" | "readonly" | "hidden" | "required"
    )[];
  }[];
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "pageSchemaResult".
 */
export interface DevPageSchemaResult {
  route: LocalHref;
  /**
   * The `as` user key the call named, echoed back.
   */
  actor: string | SafeInteger;
  status: number;
  /**
   * The Inertia component of a page answer.
   */
  component?: string;
  /**
   * The Xitekit payload (an Inertia page's `props.schema`, or a JSON payload of kind `table`, `form`, `dashboard` or `detail`) after `#/$defs/redaction`, sent only when the answer validated against its wire schema.
   */
  schema?: {};
  /**
   * An Inertia page's `props.xk` after `#/$defs/redaction`.
   */
  shared?: {};
}
/**
 * This interface was referenced by `DevMcpServer`'s JSON-Schema
 * via the `definition` "doctorReport".
 */
export interface DevDoctorReport {
  /**
   * @maxItems 1000
   */
  findings: {
    /**
     * D248 item 7: a stable code.
     */
    code:
      | "spec.version-mismatch"
      | "renderer.missing"
      | "page.invalid"
      | "page.rule"
      | "page.failed"
      | "command.no-ability"
      | "export.open-to-viewers"
      | "config.session-cookie"
      | "config.csp"
      | "config.trusted-proxies";
    severity: "error" | "warning";
    route?: string | null;
    element?: string | null;
    /**
     * The backend's fixed text for the code, with only the route, the element and setting names put in: never an exception message, SQL, a stack trace or a value.
     */
    message: string;
    fix: string;
    /**
     * The `as` user key the call named, echoed back.
     */
    actor?: string | SafeInteger;
  }[];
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
    | string
    | boolean
    | null
    | SafeInteger
    | Money1
    | Phone1
    | ((string | boolean) | SafeInteger)[]
    | undefined;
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
   * Page props. Their shape is defined by the page, not by this envelope; xitekit pages use `page.schema.json` (component `Xitekit`, D16).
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
 * `shared.xk.i18n` and the shared dictionaries in `i18n/<locale>.json` (§8.10). Flat dotted keys in the `ui`, `table`, `form` and `auth` namespaces. Placeholders are `{name}`; every locale must use the same keys and placeholders as `i18n/en.json`.
 */
export interface I18NDictionary {
  [k: string]: string | undefined;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "brand".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "brand".
 */
export interface LayoutBrand {
  title: PlainText;
  logo?: Href;
  href?: LocalHref16;
  /**
   * D89: the application's version (`0.2.0`, `2026.12.1`, `0.2.0+81a1f5a`), plain text shown small and muted next to the brand in the `app` layout. Servers send it only on `app` pages to a signed-in actor (never in `guest` or `auth` layouts, where it would help fingerprint the deployment); a renderer ignores it elsewhere.
   */
  version?: string;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "topbarItem".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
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
 * Per-page breadcrumbs, an explicit back link (`null` means none; there is no automatic back) and optional sibling-page `tabs` (D85).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "page".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "page".
 */
export interface PageChrome {
  breadcrumbs: Breadcrumb[];
  /**
   * Explicit back link of the page: a same-origin `localHref` (D68; was a display link, D46). `null` hides it.
   */
  back: {
    href: LocalHref;
  } | null;
  /**
   * D85: sibling pages shown as a tab bar under the page title (Profile / Password / Two-factor). Each tab is its own page with its own URL; a tab is an Inertia visit of `href`, never a client-side panel. 2 to 12 tabs, ids unique, at most one `active` (`check:schema`, `chromeProblems`). A tab the actor may not open is absent.
   *
   * @minItems 2
   * @maxItems 12
   */
  tabs?:
    | [PageTab, PageTab]
    | [PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab]
    | [PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab, PageTab]
    | [
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
      ]
    | [
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
        PageTab,
      ];
}
/**
 * D85: one tab of `page.tabs`. `href` is a same-origin `localHref`; `active: true` marks the current page (without it the renderer marks the tab whose `href` path equals the current URL path). `badge` counts come from the actor's scope.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "pageTab".
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "pageTab".
 */
export interface PageTab {
  id: Identifier;
  title: PlainText;
  href: LocalHref;
  icon?: Icon;
  badge?: Badge;
  active?: boolean;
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
 * `GET /_xk/notifications?page=` (§8.9): `page` a decimal from 1 without leading zeros, each page of the server's size newest first with `hasMore`, a page past the end empty, any other `page` a bare `400` (D156). `POST /_xk/notifications/{id}/read` and `POST /_xk/notifications/read-all` answer 204. Updates arrive by polling every `pollMs`, or by refetching page 1 when event `xk.notifications.changed` arrives on `settings.channel` (D82). The answer MAY carry `menuBadges` (D75), live badge counts for the menu.
 */
export interface NotificationsPage {
  items: Notification[];
  unreadCount: number;
  hasMore?: boolean;
  /**
   * D75: live menu badges, carried by the notifications poll (no timer of its own). Keys are `id`s of `item` and `group` entries of the actor's current `xk.menu` at any depth (not dividers, not topbar entries); a value is the new badge (any short text, e.g. `12`, `99+`, `new`), or `null` to remove it; an absent id keeps the badge the page was built with. The renderer applies it to every entry with that id in the menu it shows until the next page visit brings a fresh `xk.menu`, ignores ids it does not have, and discards an answer whose request started before the last full visit or an actor change. Counts come only from the actor's scope; the server never names an entry the actor's menu lacks.
   */
  menuBadges?: {
    [k: string]: Badge | null | undefined;
  };
}
/**
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "notification".
 */
export interface Notification {
  id: string;
  title: PlainText;
  message?: PlainText;
  /**
   * Where the notification leads when clicked: same-origin (`localHref`, D21), or null for none.
   */
  url?: LocalHref | null;
  read: boolean;
  createdAt: Instant1;
}
/**
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "settings".
 */
export interface NotificationSettings {
  pollMs?: number;
  /**
   * D82: private channel of this actor's notifications (Pusher protocol: Reverb, Soketi, Pusher). Never an encrypted channel (`private-encrypted-`) and never in the `private-xk.run.` namespace of run channels (D132; open question 33, resolved 0.8.0-alpha.0). Its only event is `xk.notifications.changed` with payload `changedEvent` (`{}`); the renderer then refetches page 1. Authorized only for this actor and login session.
   */
  channel?: string;
}
/**
 * D82: payload of event `xk.notifications.changed` on `settings.channel`: always `{}`. It carries no notification, count or badge; the renderer refetches page 1 of `GET /_xk/notifications`, whose answer is scoped like every poll.
 *
 * This interface was referenced by `NotificationsPage`'s JSON-Schema
 * via the `definition` "changedEvent".
 */
export type NotificationsChangedEvent = Record<string, never>;
/**
 * Response of `GET {endpoint}/options/{name}` (exactly `endpoint + "/options/" + encodeURIComponent(String(name))`; the client inserts exactly one `/` and never strips, adds or normalizes slashes, and the computed URL MUST match `common.schema.json#/$defs/localHref`; D25) for async filters and fields. Items are already scoped and authorized for the actor.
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
 * Query parameters of the options endpoint (§8.14): `GET {endpoint}/options/{name}?search=&limit=&cursor=`. `search` runs the field's SearchSpec, `limit` caps the page, `cursor` is the opaque value from the previous response. The §3/§5 spelling `q=` and `page=` is not part of the contract. The server is lenient and bounded and never answers 422 for these parameters (D42): a `limit` that is not an integer or is below 1 is 20, and one above 100 is 100; a `cursor` longer than 512 characters, malformed or containing a control character is the first page; `search` has each control character replaced with a space, is trimmed and is cut at 255 characters (D41).
 *
 * This interface was referenced by `OptionsResponse`'s JSON-Schema
 * via the `definition` "request".
 */
export interface OptionsRequest {
  search?: string;
  limit?: number;
  cursor?: string;
  /**
   * Values of the fields the requesting `async_select` field names in `dependsOn`, as the server decodes them from the query string (D58): `values[<name>]=<v>` for a single value, `values[<name>][]=<v>` once per item for a list, a boolean as `1` or `0` (D32), a safe integer in decimal, `null`, an absent value and an empty list as `values[<name>]=` (empty). Object values (money, phone, translatable, ranges) are not sent. The client sends every `dependsOn` name and no other; the server ignores names the field does not depend on, treats a missing name as empty, validates and scopes each value as it would the field's value, and answers an invalid or out-of-scope dependency value with an empty `items` list, never 422.
   */
  values?: {};
  key?: Key2;
}
/**
 * Table data props `table.rows` and `table.meta` (§2.1), reloaded with Inertia partial reloads. Cells are structured JSON; there is no raw HTML anywhere (§8.2).
 */
export interface TableData2 {
  rows: Row[];
  meta: TableMeta;
  /**
   * D120: related records asked for with `include=` on a plain-JSON call, by relation name, then by row key (`String(key)`). A to-one relation is a `relatedRow` or `null`; a to-many relation is a list of the first 100 related records inside the actor's scope, ordered by key (integers numerically before strings, strings by UTF-16 code units), without a total. Related records pass the related resource's own scope, visibility and masks for the actor: a to-one record outside the scope is `null` exactly as when there is none, a to-many one is left out, a hidden column is absent, a masked cell is masked. Present only when at least one requested name was applied; every row of `rows` has an entry under each applied name, and each name is either to-one or to-many in every entry.
   */
  included?: {
    [k: string]:
      | {
          [k: string]: RelatedRow | null | RelatedRow[] | undefined;
        }
      | undefined;
  };
}
/**
 * `props.xk` shared on every Inertia page (§6, §8.4-8.11). Everything here is already filtered for the current actor.
 */
export interface SharedProps {
  menu?: Menu;
  userMenu?: UserMenu;
  layout?: Layout1;
  page?: PageChrome;
  head?: HeadSettings1;
  notify?: Toast[];
  notifications?: NotificationSettings;
  i18n: I18NDictionary;
  locale: Locale;
  locales?: {
    code: Locale;
    label: PlainText;
  }[];
  user?: SharedUser | null;
  palette?: PaletteSettings;
  datetime?: DatetimeSettings;
  session?: SessionSettings;
  /**
   * D253: sent as `true` on `app` layout pages of a signed-in actor who can confirm the password (`POST /_xk/auth/confirm-password`), never in an impersonated session. When a call the user started answers `423` with `X-Xitekit-Confirm: password`, the renderer asks for the password in its own dialog, confirms it and sends the call again once; a `423` without that header, or any `423` without this key, is an ordinary refusal.
   */
  passwordConfirmation?: true;
}
/**
 * D86: a user dropdown link: an Inertia visit of the same-origin `href`. No external links, no POST (sign-out stays the renderer's own control), no children.
 */
export interface UserMenuItem {
  type: "item";
  id: Identifier;
  title: PlainText;
  icon?: Icon;
  href: LocalHref;
  badge?: Badge;
  active?: boolean;
}
/**
 * D125: the document head. Absent: the renderer manages no tag and no title on that page (and on a full visit to it removes the tags it manages and restores the default title). The server renders the same title and tags, marked `data-xk-head`, into the initial HTML document; the renderer keeps them in step after every full visit (partial reloads and plain-JSON loads change nothing) and owns only the tags it marks. Texts are plain text without control, line-separator or bidi-override characters: set as `document.title` or an attribute value, never parsed as HTML.
 */
export interface HeadSettings1 {
  /**
   * The page's own title, without the application name (`Price requests`, `Sign in`). Whitespace-only counts as absent. Absent: the last breadcrumb title, the payload's title, then the dictionary title (D125 item 2). Never a masked, sensitive or reveal-only value, and on `auth` pages never the account name or identifier.
   */
  title?: string;
  /**
   * The application name as the actor's locale shows it (`Acme`). Whitespace-only counts as absent. Absent: `layout.brand.title`, if any.
   */
  appName?: string;
  /**
   * How the page title and the application name combine into the document title: `{title}` exactly once, `{app}` at most once, no other braces. Default `{title} · {app}`. Placeholders are replaced in one pass; substituted text is never rescanned. Without a page title the document title is the application name; without an application name it is the page title (D125 item 2).
   */
  titleTemplate?: string;
  /**
   * `<meta name="description">` and, where Open Graph tags are emitted, `og:description`. Absent: the renderer removes the tag.
   */
  description?: string;
  /**
   * `<meta name="theme-color">`: one colour, or one per colour scheme (`media="(prefers-color-scheme: …)"`).
   */
  themeColor?:
    | string
    | {
        light: string;
        dark: string;
      };
  /**
   * `noindex` emits `<meta name="robots" content="noindex, nofollow">`; `index` emits none and turns on Open Graph (`<meta property="og:title|og:site_name|og:description|og:type">`). On `app` and `auth` pages (the effective layout kind, D18, D65) the renderer always emits `noindex, nofollow` and no Open Graph, whatever this says or when it is absent. On `guest` pages an absent `robots` leaves robots unmanaged. `index` is valid only with `layout.kind: "guest"` (`check:schema`), and servers send it only on pages that are public without a session and whose URL carries no token; a renderer treats `index` on any other page as `noindex`.
   */
  robots?: "noindex" | "index";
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
 * D79: `xk.palette`, sent on `app` layout pages only. `search: true` turns on the server search `GET /_xk/palette`; without `xk.palette` (or with `search: false`) a renderer never calls it. `minLength` (default 2) is the least number of code points of the trimmed term before the renderer asks.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteSettings".
 */
export interface PaletteSettings {
  search: boolean;
  minLength?: number;
}
/**
 * D88: how dates, times and instants are shown: the app's or the actor's time zone, hour cycle and date style, and (D252) the formatting locale.
 */
export interface DatetimeSettings {
  timeZone?: string;
  hourCycle?: "h23" | "h12";
  dateStyle?: "short" | "medium" | "long" | "numeric";
  locale?: Locale;
}
/**
 * D244: `xk.session`, sent only on `app` layout pages of a signed-in actor whose session the server ends after `idleSeconds` without activity (D161). The renderer warns `warnSeconds` (default 120) before the end and offers to stay signed in through `POST /_xk/session`; without `xk.session` it never warns nor calls the endpoint.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "sessionSettings".
 */
export interface SessionSettings {
  idleSeconds: number;
  warnSeconds?: number;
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
 * One result of the palette search `GET /_xk/palette` (D79), inside a `paletteModule`. `id` is unique within its module. `title` and `subtitle` are plain text built from values the actor sees unmasked; `action.url` is a `localHref` the target page re-authorizes; `action.event` is a named client event the renderer hands to the host (an unhandled event does nothing).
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
 * Query of `GET /_xk/palette?q=&module=&cursor=` (D79), as the server decodes it: each value `encodeURIComponent`-encoded, no other parameter (unknown ones are ignored). `q` is the trimmed term, 1 to 200 code points, never shorter than `xk.palette.minLength`. `module` and `cursor` come together: they ask for the next page of one module, with the `cursor` that module returned for the same `q`. Plain JSON with `X-Xitekit: 1` (D24).
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteRequest".
 */
export interface PaletteRequest {
  q: string;
  module?: Identifier;
  cursor?: PaletteCursor;
}
/**
 * One group of palette results (D79), for example the matching orders. `id` names the module (unique in the answer, the `module` of a next-page request); `title` is its heading. `items` in the server's order, at most 50. `cursor` (absent or `null` on the last page) asks for more.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteModule".
 */
export interface PaletteModule {
  id: Identifier;
  title: PlainText;
  icon?: Icon;
  /**
   * @maxItems 50
   */
  items: PaletteResult[];
  cursor?: PaletteCursor | null;
}
/**
 * Answer of `GET /_xk/palette` (D79): `200` with `Cache-Control: no-store`. Modules in display order, at most 20, ids unique, result ids unique within a module (`check:schema`, `paletteProblems`). A next-page request (`module` + `cursor`) is answered with that one module or with `modules: []`. A blank or too short term, an unknown module and an unusable cursor are `{modules: []}`, never a 4xx. Failures: 400 without `X-Xitekit` (D24), 401/419 session, 403 when the actor may not use the palette, 429 with `Retry-After` and `errorBody` (D26).
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "paletteResponse".
 */
export interface PaletteResponse {
  /**
   * @maxItems 20
   */
  modules:
    | []
    | [PaletteModule]
    | [PaletteModule, PaletteModule]
    | [PaletteModule, PaletteModule, PaletteModule]
    | [PaletteModule, PaletteModule, PaletteModule, PaletteModule]
    | [PaletteModule, PaletteModule, PaletteModule, PaletteModule, PaletteModule]
    | [PaletteModule, PaletteModule, PaletteModule, PaletteModule, PaletteModule, PaletteModule]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ]
    | [
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
        PaletteModule,
      ];
}
/**
 * D88: display settings for dates and times; instants stay UTC on the wire. `timeZone`: an IANA zone (`Europe/Kyiv`, `UTC`) for every instant the renderer shows and for `datetime` inputs (absent: the browser's zone). `hourCycle`: `h23` (24-hour) or `h12` for times formatted without a pattern (absent: the locale's default). `dateStyle`: `short`, `medium` (default), `long` or `numeric` (D252: two-digit day and month, four-digit year, Gregorian, Latin digits, in the formatting locale's order and separators) for dates formatted without a pattern. `locale` (D252): the locale whose conventions format dates and times (order, separators, month names, the default hour cycle); absent: `xk.locale`. A CLDR pattern always wins over `hourCycle` and `dateStyle`. Calendar dates and wall times are never converted. The application stores and validates the choice (app default, per-actor override).
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "datetimeSettings".
 */
export interface DatetimeSettings1 {
  timeZone?: string;
  hourCycle?: "h23" | "h12";
  dateStyle?: "short" | "medium" | "long" | "numeric";
  locale?: Locale;
}
/**
 * D244: the answer of `GET /_xk/session` (never extends the session) and `POST /_xk/session` (keep-alive, extends it): whole seconds until the caller's own session ends if nothing extends it.
 *
 * This interface was referenced by `SharedProps`'s JSON-Schema
 * via the `definition` "sessionStatus".
 */
export interface SessionStatus {
  remaining: number;
}
/**
 * Inertia error bag of the page, `{}` when there are no errors. Always flat: a xitekit page never uses a named error bag, renderers do not send `X-Inertia-Error-Bag`, and a server ignores it and never nests `errors` under a bag name (D51). After a failed submit of a page-mode form the server answers 303 See Other to the form page, and this visit carries the errors (docs/decisions.md, D20); a rate-limited Inertia submit is answered the same way, with the message under one key (`email` on `auth.*` presets; D26, D27). Keys are the dotted paths of `validation-error.schema.json`. After a row or global `action` command refused for a reason the user must read (a 422, 409 or 429), the server answers the Inertia visit 303 to the table page and this visit carries the message under the command `key` (D40); the renderer shows it in the table's error area. An Inertia visit of a table page (full or partial) that carries an invalid filter value is answered 200 with that filter dropped and its message here under the Q7 key (`filter.x`, `filter.x.from`, `filter.x.to`), for this response only (D48). Each value is ONE non-empty message string, the Inertia convention (D23): when a key has several messages, the server joins them with a single space (`" "`) before sending; the client never joins or splits. This differs on purpose from the 422 body (`validation-error.schema.json`), which keeps a list of messages per key. A message never quotes a submitted password, and there is no `old` or `values` prop: re-sent input travels only in the form's `values`, never for password inputs.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "errors".
 */
export interface XitekitPageErrors {
  [k: string]: string | undefined;
}
/**
 * Props of a partial reload (Inertia `only: [...]`, D16): the server sends only the requested props and always `errors` (`{}` when there are none; required since D68), so `schema` and `xk` are absent. A partial response carries `errors` and, when asked for, `data` (a table page re-queried with `only: ["data"]`), nothing else. A full visit is validated against `#/$defs/props`.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "partialProps".
 */
export interface XitekitPartialProps {
  data?: TableData1;
  errors: XitekitPageErrors;
}
/**
 * Reveal v1 (§6a.5, §8.16): `POST {endpoint}/reveal {key, column}` (exactly `endpoint + "/reveal"`, D25) returns the raw value only when the actor holds the reveal right for that column. The row is loaded through the actor scope first (out of scope is 404), then the right is checked (403). Every successful call writes an audit entry (common.schema.json#/$defs/auditEntry). This is the only way a client receives a raw sensitive value.
 */
export interface RevealResponse {
  value: ((string | boolean | null) | SafeInteger) | Money1 | Phone1;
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
 * Answer (201) of `POST {endpoint}/upload/{name}` (exactly `endpoint + "/upload/" + encodeURIComponent(String(name))`, D25) for a `file` or `media_gallery` field (D69). The request is `multipart/form-data` with exactly one part, `file`, holding one file, and carries `X-Xitekit: 1` (D24). The server stores the file as a temporary upload bound to the actor's session, the form and the field, and answers its `token`; a later save turns the tokens it names into stored media. A refused file is a 422 (`validation-error.schema.json`, messages under the field `name`), a throttled call a 429 (D50).
 */
export interface UploadResponse {
  token: UploadToken;
  name?: UploadFileName;
  /**
   * The type the server detected from the content, not the part's `Content-Type`.
   */
  mime?: string;
  /**
   * Bytes.
   */
  size?: number;
}
/**
 * A stored media item that stays attached: the `id` of one of the field's `existing` media.
 *
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "keptMedia".
 */
export interface KeptMedia {
  id: Key;
}
/**
 * A temporary upload to attach on save, by the `token` of its upload answer.
 *
 * This interface was referenced by `UploadResponse`'s JSON-Schema
 * via the `definition` "newUpload".
 */
export interface NewUpload {
  token: UploadToken;
}
/**
 * Body of a 422 response for forms, filters and auth (§5, §8.1): `{message?, errors}`. 422 answers JSON requests: modal and drawer forms, live validation, table filters of a plain-JSON call (an Inertia visit or a document request of a table page gets the page with the errors in `props.errors` instead, D48), and JSON clients of page forms. A page-mode form submitted by an Inertia visit gets 303 See Other back to its page instead, and the same dotted keys arrive in that page's `props.errors` (docs/decisions.md, D20). Keys are dotted paths, never brackets: `name`; `name.uk` for a translatable value; `items.0.name` for a list element (0-based index, then the element key); `filter.status` for a table filter; `filter.createdAt.from` and `filter.createdAt.to` for one bound of a range filter, `filter.createdAt` when the range as a whole is wrong (e.g. `from` after `to`). Each key has at least one message. A key matches no field when no rendered field has that name, its `<name>_confirmation` input or a path below it; a renderer shows such errors in the form-level error alert (D27); there is no reserved form-level key. A refused row or global `action` command reports its message under the command `key` (which may contain `-`, so the first segment of a key may too) or under `rowKey` (D40). A rate-limited submit is not a 422: a JSON client gets 429 with `common.schema.json#/$defs/errorBody`, an Inertia visit the 303 above with the message under one key (D26, D27).
 */
export interface ValidationError {
  message?: PlainText;
  errors: ErrorBag;
}
