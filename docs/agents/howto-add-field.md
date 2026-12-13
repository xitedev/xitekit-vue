# How to add a field type (end to end)

A field type is a contract change: it starts in xitekit-spec, then xitekit-rs builds it, then this repository renders it. Never render a type the pinned spec does not define. A host can always render one of its own through `component` fields and `defineRegistry({ fieldComponents })`.

## 1. Spec (xitekit-spec, its own task and PR)

- `schema/field.schema.json`: the type in the `type` enum and its own branch with `additionalProperties: false` (closed objects: an unknown key is invalid).
- Fixtures: `fixtures/field/valid/<type>*.json` and `fixtures/field/invalid/<type>-*.json` (each rule refused once); value vectors if the value has a format.
- i18n keys in every shipped locale (`i18n/*.json`), `types/` regenerated, `check:gates` for a new checker, a decision in `xitekit-spec/docs/decisions.md`, `CHANGELOG.md`.
- Traps: navigation links are `localHref` (`$defs/localHref`), never `href`; masked values (`$defs/mask`, D113) replace the value; names are unique in a form (D28); secret fields never appear in `dependsOn` (D112).

## 2. Backend (xitekit-rs)

- Core type and builder (`crates/xitekit-core/src/`), serde checked against the schema, golden tests from the spec fixtures, `README` usage. See that repository's `docs/agents/`.

## 3. Renderer (this repository)

1. Repin: `node scripts/check-spec-lock.mjs --write --commit <sha> --from ../xitekit-spec`, then `node scripts/sync-spec.mjs --from ../xitekit-spec`. New types appear in `vendor/xitekit-spec/types/index.d.ts`.
2. Component: `src/form/fields/<Type>Field.vue`. Copy the closest sibling (`TextField.vue` for a scalar, `TagsField.vue` for a list, `MoneyField.vue` for an object). Use the built-in field contract from `src/form/types.ts`: `defineProps<FieldComponentProps<XSpecField>>()` (`field`, `values`, `label`, `errors`, `form`) and `defineEmits<FieldComponentEmits>()`. Read the value as `props.values[props.field.name]` and change it with `emit('update', props.field.name, value)` (also `<name>_confirmation` for confirmation inputs). The component renders its own `src/form/FieldShell.vue` (label, help, errors). The `modelValue` contract belongs only to host `component` fields.
3. Register it in `src/form/fields/builtin.ts` (the registry key is the spec type).
4. Value handling in `src/form/model.ts`: initial value (`initialValues`), what is sent on save (`saveRequest`, `isSubmitted`), `sensitiveNames` if the value is a secret. Masks: `isMasked` in `src/security/masked.ts` (show the mask read-only, send nothing). Dependent-field rules live in `src/form/resolve.ts`.
5. Translatable values (D71): `src/form/fields/TranslatableField.vue` wraps the field per locale when `translatable: true`.
6. Renderer texts: new keys in `src/i18n/renderer.ts` for `en` and `uk`.
7. Tests:
   - a focused test file (`tests/<type>-field.test.ts`, see `tests/money-field.test.ts`): every valid fixture renders, the value round-trips, a masked value shows no raw data;
   - the focused test iterates the vendored fixtures itself (`fixtureDir('field/valid')` and `fixtureDir('field/invalid')` from `tests/helpers/fixtures.ts`); no shared test walks the field directories;
   - run `tests/hostile-fixtures.test.ts` and `tests/form-labels.test.ts` (forms and auth fixtures, by directory);
   - `tests/rtl.test.ts` (logical classes only).
8. Playground: add the field to the all-fields form in `playground/vue-mock/mock-forms.ts` (`/mock/form-all`); run `npm run e2e` (it includes axe).
9. Docs: the field list in `docs/guide/rendering.md`, `CHANGELOG.md`, the `docs/backlog.md` row, a row in `docs/agents/contract-map.md` if a new decision came with it.
10. Checks: `docs/agents/commands.md`; security: `docs/agents/security-checklist.md`.
