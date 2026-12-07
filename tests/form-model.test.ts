import { describe, expect, it } from 'vitest'
import {
  createPageTranslator,
  fieldLabel,
  formTitle,
  initialValues,
  interpretSaveResponse,
  isAuthResponse,
  isPasswordField,
  isSaveResponse,
  isValidationError,
  normalizeErrors,
  saveRequest,
  saveTarget,
  schemaIdentity,
  sensitiveNames,
  submitLabel,
  type Form,
} from '../src/index.ts'
import { dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { inputAutocomplete, isHiddenInput, shownErrorKey, translatableLocales, unshownErrorMessages } from '../src/form/model.ts'
import { canonicalNumberText, numberInputValue } from '../src/number.ts'
import type { Field } from '../src/spec.ts'

const en = createPageTranslator('en')

describe('validation errors', () => {
  it.each(fixtureDir('validation-error/valid'))('normalizes %s to its error bag', (_path, body) => {
    expect(isValidationError(body)).toBe(true)
    expect(normalizeErrors(body)).toEqual((body as { errors: unknown }).errors)
  })

  it('normalizes an Inertia errors bag of strings and drops empty messages', () => {
    expect(normalizeErrors({ email: 'Bad.', 'title.uk': ['A', 'B'], empty: '', none: [] })).toEqual({
      email: ['Bad.'],
      'title.uk': ['A', 'B'],
    })
    expect(normalizeErrors(undefined)).toEqual({})
    expect(normalizeErrors([])).toEqual({})
  })
})

describe('save requests', () => {
  it('posts preset forms to their endpoint with {values} and confirmation values', () => {
    const form = fixture<Form>('auth/valid/profile-password.json')
    expect(saveTarget(form)).toEqual({ method: 'post', url: '/_xk/profile/password' })
    expect(saveRequest(form, { ...initialValues(form), password: 'secret ', extra: 1 })).toEqual({
      values: { current_password: '', password: 'secret ', password_confirmation: '' },
    })
  })

  it('updates model forms with PUT {endpoint}/{key} and updatedAt', () => {
    const form = fixture<Form>('form/valid/with-model.json')
    expect(saveTarget(form)).toEqual({ method: 'put', url: '/_xk/form/admin.items.edit-form/12' })
    const body = saveRequest(form, initialValues(form))
    expect(body.updatedAt).toBe('2026-11-02T08:11:00Z')
    expect(body.values).toEqual(form.values)
  })

  it('echoes model.version unchanged next to updatedAt, and a newer lock over the model (D67)', () => {
    const withVersion = fixture<Form>('form/valid/model-version.json')
    const body = saveRequest(withVersion, initialValues(withVersion))
    expect(body.version).toBe(withVersion.model!.version)
    expect(body.updatedAt).toBe(withVersion.model!.updatedAt)
    const only = fixture<Form>('form/valid/model-version-only.json')
    expect(saveRequest(only, initialValues(only))).toMatchObject({ version: only.model!.version })
    expect(saveRequest(only, initialValues(only))).not.toHaveProperty('updatedAt')
    expect(saveRequest(withVersion, initialValues(withVersion), { updatedAt: '2026-12-05T00:00:00Z', version: 'r44' })).toMatchObject({
      updatedAt: '2026-12-05T00:00:00Z',
      version: 'r44',
    })
    expect(saveRequest(fixture<Form>('form/valid/with-model.json'), {})).not.toHaveProperty('version')
  })

  it('sends a number input as a safe integer or a canonical decimal string, never a float (D68)', () => {
    expect(numberInputValue('')).toBeNull()
    expect(numberInputValue('42')).toBe(42)
    expect(numberInputValue('-0')).toBe(0)
    expect(numberInputValue('007')).toBe(7)
    expect(numberInputValue('3.75')).toBe('3.75')
    expect(numberInputValue('1.50')).toBe('1.5')
    expect(numberInputValue('1.0')).toBe(1)
    expect(numberInputValue('.5')).toBe('0.5')
    expect(numberInputValue('-.5')).toBe('-0.5')
    expect(numberInputValue('-0.0')).toBe(0)
    expect(numberInputValue('00.5')).toBe('0.5')
    expect(numberInputValue('1e5')).toBe(100000)
    expect(numberInputValue('1.5e-3')).toBe('0.0015')
    expect(numberInputValue('9007199254740993')).toBe('9007199254740993')
    expect(numberInputValue('12345678901234567890.123456789')).toBe('12345678901234567890.123456789')
    expect(numberInputValue('abc')).toBe('abc')
    expect(numberInputValue('1e400')).toBe('1e400')
    expect(canonicalNumberText('+2.500')).toBe('2.5')
    expect(canonicalNumberText('.')).toBeUndefined()
  })

  it('leaves out hidden, readonly and masked fields', () => {
    const form: Form = {
      ...fixture<Form>('form/valid/without-model.json'),
      fields: [
        { type: 'text', name: 'a' },
        { type: 'text', name: 'b', visible: false },
        { type: 'text', name: 'c', readonly: true },
        { type: 'text', name: 'd', masked: true },
      ],
    }
    expect(saveRequest(form, { a: 1, b: 2, c: 3, d: 4 }).values).toEqual({ a: 1 })
  })

  it('sends [] for a multiple select without a list value, never null (D45)', () => {
    const form: Form = {
      ...fixture<Form>('form/valid/without-model.json'),
      fields: [
        { type: 'select', name: 'tags', multiple: true, options: [{ value: 'a', label: 'A' }] },
        { type: 'select', name: 'kind', nullable: true, options: [{ value: 'a', label: 'A' }] },
        { type: 'select', name: 'keep', multiple: true, options: [{ value: 'a', label: 'A' }] },
      ],
    } as Form
    expect(saveRequest(form, { tags: null, kind: null, keep: ['zz'] }).values).toEqual({ tags: [], kind: null, keep: ['zz'] })
    expect(saveRequest(form, {}).values).toEqual({ tags: [], keep: [] })
  })

  it('fails closed: never sends a field whose masked is not false or absent', () => {
    const flags = [1, 'true', 'false', 0, null]
    const form = {
      ...fixture<Form>('form/valid/without-model.json'),
      fields: [
        { type: 'text', name: 'a', masked: false },
        ...flags.map((masked, index) => ({ type: 'text', name: `m${index}`, masked })),
      ],
    } as unknown as Form
    const values = Object.fromEntries([['a', 1], ...flags.map((_flag, index) => [`m${index}`, 'raw'])])
    expect(saveRequest(form, values).values).toEqual({ a: 1 })
  })

  it('starts password inputs empty, whatever values the server sent', () => {
    const form: Form = {
      ...fixture<Form>('auth/valid/profile-password.json'),
      values: { current_password: 'server-secret', password: 'server-secret', password_confirmation: 'server-secret' },
    }
    expect(initialValues(form)).toEqual({ current_password: '', password: '', password_confirmation: '' })
    expect((form.values as Record<string, unknown>).password).toBe('server-secret')
  })

  it('adds confirmation values without touching the fixture', () => {
    const form = fixture<Form>('auth/valid/login.json')
    const values = initialValues(form)
    expect(values).toEqual(form.values)
    expect(values).not.toBe(form.values)
  })
})

describe('save responses', () => {
  it('reads 422 validation errors', () => {
    const body = fixture('validation-error/valid/form.json')
    expect(interpretSaveResponse(422, body)).toEqual({
      type: 'invalid',
      errors: (body as { errors: unknown }).errors,
      message: 'The given data was invalid.',
    })
  })

  it('reads the auth redirect response and save responses', () => {
    const login = { preset: 'auth.login' } as const
    expect(interpretSaveResponse(200, fixture('auth/defs/response/valid/redirect.json'), login)).toEqual({
      type: 'redirect',
      href: '/admin',
      message: 'Welcome back.',
    })
    expect(interpretSaveResponse(201, fixture('form/defs/saveResponse/valid/redirect.json'))).toEqual({
      type: 'saved',
      redirect: '/admin/items/13',
      model: { key: 13, label: 'New' },
    })
    expect(interpretSaveResponse(200, fixture('form/defs/saveResponse/valid/updated.json'))).toEqual({
      type: 'saved',
      message: 'Saved.',
      updatedAt: '2026-12-04T12:00:00Z',
      model: { key: 12, label: 'Alpha Widget v2' },
    })
    expect(interpretSaveResponse(204, '')).toEqual({ type: 'saved' })
    expect(interpretSaveResponse(204, undefined)).toEqual({ type: 'saved' })
  })

  it.each(fixtureDir('form/defs/saveResponse/valid'))('accepts the saveResponse fixture %s', (_path, body) => {
    expect(isSaveResponse(body)).toBe(true)
  })

  it.each(fixtureDir('form/defs/saveResponse/invalid'))('rejects the saveResponse fixture %s', (_path, body) => {
    expect(isSaveResponse(body)).toBe(false)
    expect(interpretSaveResponse(200, body)).toEqual({ type: 'failed', status: 200 })
  })

  it('checks the auth response shape', () => {
    expect(isAuthResponse(fixture('auth/defs/response/valid/redirect.json'))).toBe(true)
    expect(isAuthResponse(fixture('auth/defs/response/invalid/missing-redirect.json'))).toBe(false)
    expect(isAuthResponse({ redirect: '/admin', extra: 1 })).toBe(false)
  })

  it.each([
    ['an HTML page', 200, '<html><body>Sign in</body></html>'],
    ['an empty object', 200, {}],
    ['an empty 200', 200, ''],
    ['a 204 with a body', 204, { status: 'updated', extra: true }],
    ['an unknown status', 200, { status: 'ok' }],
    ['an extra property', 201, { status: 'created', id: 13 }],
    ['an extra model property', 200, { status: 'updated', model: { key: 1, label: 'A', name: 'A' } }],
    ['a bad updatedAt', 200, { status: 'updated', model: { key: 1, label: 'A', updatedAt: 'yesterday' } }],
    ['an empty version', 200, { status: 'updated', model: { key: 1, label: 'A', version: '' } }],
    ['a version with a space', 200, { status: 'updated', model: { key: 1, label: 'A', version: 'r 1' } }],
    ['a numeric version', 200, { status: 'updated', model: { key: 1, label: 'A', version: 7 } }],
    ['an auth response on a form without a preset', 200, { redirect: '/admin' }],
    ['a JSON array', 200, [{ status: 'updated' }]],
  ])('treats a 2xx with %s as a failure', (_name, status, body) => {
    expect(interpretSaveResponse(status, body)).toEqual({ type: 'failed', status })
  })

  it('reads the new version of a saveResponse (D67)', () => {
    const answer = fixture<{ model: { key: number; label: string; updatedAt: string; version: string } }>('form/defs/saveResponse/valid/updated-with-version.json')
    expect(interpretSaveResponse(200, answer)).toEqual({
      type: 'saved',
      updatedAt: answer.model.updatedAt,
      version: answer.model.version,
      model: { key: answer.model.key, label: answer.model.label },
    })
    expect(interpretSaveResponse(409, fixture('form/defs/conflictResponse/valid/with-version.json'))).toMatchObject({ type: 'conflict' })
  })

  it('reads conflicts and failures', () => {
    expect(interpretSaveResponse(409, fixture('form/defs/conflictResponse/valid/conflict.json'))).toEqual({
      type: 'conflict',
      message: 'Changed by someone else.',
    })
    expect(interpretSaveResponse(500, { message: 'Boom' })).toEqual({ type: 'failed', status: 500, message: 'Boom' })
    expect(interpretSaveResponse(422, 'nope')).toEqual({ type: 'failed', status: 422 })
  })
})

describe('labels and titles', () => {
  it('derives preset titles and submit labels from the dictionaries', () => {
    const d = dictionary('en')
    expect(formTitle(fixture<Form>('auth/valid/login.json'), en)).toBe('Sign in')
    expect(formTitle(fixture<Form>('auth/valid/twofactor.json'), en)).toBe(d['auth.twofactor.title'])
    expect(submitLabel(fixture<Form>('auth/valid/twofactor.json'), en)).toBe(d['auth.twofactor.submit'])
    expect(submitLabel(fixture<Form>('auth/valid/profile-password.json'), en)).toBe(d['auth.profile.update_password'])
    expect(submitLabel(fixture<Form>('form/valid/create.json'), en)).toBe('Save')
  })

  // D15: preset forms without title or submit.label take them from the dictionaries.
  it.each([
    ['auth/valid/register.json', 'auth.register.title', 'auth.register.submit'],
    ['auth/valid/forgot.json', 'auth.forgot.title', 'auth.forgot.submit'],
    ['auth/valid/reset.json', 'auth.reset.title', 'auth.reset.submit'],
    ['auth/valid/verify.json', 'auth.verify.title', 'auth.verify.submit'],
    ['auth/valid/profile-edit.json', 'auth.profile.title', 'auth.profile.save'],
  ])('labels %s with %s and %s', (path, title, submit) => {
    const d = dictionary('en')
    const form = fixture<Form>(path)
    expect(form.title).toBeUndefined()
    expect(form.submit?.label).toBeUndefined()
    expect(formTitle(form, en)).toBe(d[title])
    expect(submitLabel(form, en)).toBe(d[submit])
  })

  it('labels fields from label, auth.field.*, ui.password.current, or the name', () => {
    const d = dictionary('en')
    const [email, password, remember] = fixture<Form>('auth/valid/login.json').fields
    expect(fieldLabel(email!, en)).toBe(d['auth.field.email'])
    expect(fieldLabel(password!, en)).toBe(d['auth.field.password'])
    expect(fieldLabel(remember!, en)).toBe(d['auth.field.remember'])
    const [current] = fixture<Form>('auth/valid/profile-password.json').fields
    expect(fieldLabel(current!, en)).toBe(d['ui.password.current'])
    // D15: a new-password input without a label is `ui.password.new`.
    const [, next] = fixture<Form>('auth/valid/profile-password.json').fields
    expect(fieldLabel(next!, en)).toBe(d['ui.password.new'])
    // D51: only the password input named `current_password` is `ui.password.current`.
    expect(fieldLabel({ type: 'text', name: 'current_password', inputType: 'password' }, en)).toBe(d['ui.password.current'])
    expect(fieldLabel({ type: 'text', name: 'current_password', currentPassword: true }, en)).toBe(d['ui.password.current'])
    expect(fieldLabel({ type: 'text', name: 'current_password' }, en)).toBe('Current password')
    expect(fieldLabel({ type: 'text', name: 'currentPassword', inputType: 'password', autocomplete: 'current-password' }, en)).toBe('CurrentPassword')
    expect(fieldLabel({ type: 'text', name: 'pw', currentPassword: true }, en)).toBe('Pw')
    // D51: a blank `label` is none.
    expect(fieldLabel({ type: 'text', name: 'email', label: '  ' }, en)).toBe(d['auth.field.email'])
    expect(fieldLabel({ type: 'text', name: 'pin', inputType: 'password', autocomplete: 'current-password' }, en)).toBe('Pin')
    const [code] = fixture<Form>('auth/valid/twofactor.json').fields
    expect(fieldLabel(code!, en)).toBe(d['auth.field.code'])
    expect(fieldLabel({ type: 'text', name: 'first_name' }, en)).toBe('First name')
    expect(fieldLabel({ type: 'text', name: 'x', label: 'Given' }, en)).toBe('Given')
  })

  it('sets autocomplete="current-password" on the current_password input only (D51)', () => {
    expect(inputAutocomplete({ type: 'text', name: 'current_password', inputType: 'password' })).toBe('current-password')
    expect(inputAutocomplete({ type: 'text', name: 'current_password', inputType: 'password', autocomplete: 'off' })).toBe('current-password')
    expect(inputAutocomplete({ type: 'text', name: 'currentPassword', inputType: 'password' })).toBeUndefined()
    expect(inputAutocomplete({ type: 'text', name: 'email', autocomplete: 'username' })).toBe('username')
  })
})

describe('form identity and sensitive values', () => {
  it('lists password values, including confirmation values', () => {
    expect(sensitiveNames(fixture<Form>('auth/valid/profile-password.json'))).toEqual([
      'current_password',
      'password',
      'password_confirmation',
    ])
    expect(sensitiveNames(fixture<Form>('auth/valid/login.json'))).toEqual(['password'])
    expect(sensitiveNames(fixture<Form>('auth/valid/twofactor.json'))).toEqual(['code'])
  })

  it('treats currentPassword: true as a password, with or without inputType', () => {
    const form = currentPasswordForm()
    expect(sensitiveNames(form)).toEqual(['current_password', 'verify_with'])
    expect(isPasswordField(form.fields[0]!)).toBe(true)
    expect(isPasswordField(form.fields[1]!)).toBe(true)
    expect(isPasswordField(form.fields[2]!)).toBe(false)
    expect(isPasswordField({ type: 'text', name: 'x', currentPassword: false })).toBe(false)
    expect(initialValues(form)).toEqual({ current_password: '', verify_with: '', note: 'kept' })
  })

  it('identifies a schema by kind, id and model key', () => {
    const edit = fixture<Form>('form/valid/with-model.json')
    const otherValues: Form = { ...edit, values: {} }
    const otherRecord: Form = { ...edit, model: { ...edit.model!, key: 13 } }
    const otherForm: Form = { ...edit, id: 'admin.items.other-form' }
    expect(schemaIdentity(edit)).toBe(schemaIdentity(otherValues))
    expect(schemaIdentity(edit)).not.toBe(schemaIdentity(otherRecord))
    expect(schemaIdentity(edit)).not.toBe(schemaIdentity(otherForm))
    expect(schemaIdentity(undefined)).toBe('')
  })
})

/** Spec-valid: `currentPassword` without `inputType`, and with another `inputType`. */
function currentPasswordForm(): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'profile.confirm',
    mode: 'page',
    endpoint: '/_xk/form/profile.confirm',
    fields: [
      { type: 'text', name: 'current_password', currentPassword: true },
      { type: 'text', name: 'verify_with', inputType: 'email', currentPassword: true },
      { type: 'text', name: 'note' },
    ],
    values: { current_password: 'server-secret', verify_with: 'server-secret-2', note: 'kept' },
  } as Form
}

describe('error keys a field shows', () => {
  const title = { type: 'text', name: 'title', translatable: ['uk', 'en'] } as Field
  const token = { type: 'text', name: 'token', inputType: 'hidden' } as Field
  const hiddenCurrent = { type: 'text', name: 'pin', inputType: 'hidden', currentPassword: true } as Field
  const password = { type: 'text', name: 'password', inputType: 'password', confirmation: true } as Field

  it('reads translatable locales', () => {
    expect(translatableLocales(title)).toEqual(['uk', 'en'])
    expect(translatableLocales({ type: 'text', name: 'x', translatable: null } as Field)).toEqual([])
    expect(translatableLocales({ type: 'text', name: 'x' } as Field)).toEqual([])
  })

  it('treats a hidden input as rendering nothing, unless it is a password input', () => {
    expect(isHiddenInput(token)).toBe(true)
    expect(isHiddenInput(hiddenCurrent)).toBe(false)
    expect(shownErrorKey(token, 'token', 'builtin')).toBe(false)
    expect(shownErrorKey(hiddenCurrent, 'pin', 'builtin')).toBe(true)
  })

  it.each([
    [password, 'password', 'builtin', true],
    [password, 'password_confirmation', 'builtin', true],
    [password, 'password.0', 'builtin', false],
    [password, 'values.password', 'builtin', false],
    [title, 'title.uk', 'unsupported', true],
    [title, 'title.fr', 'unsupported', false],
    [title, 'title', 'unsupported', true],
    [title, 'title.uk', 'builtin', true],
    [title, 'title.fr', 'builtin', false],
    [title, 'title.uk', 'host', true],
    [token, 'token', 'unsupported', true],
    [token, 'token', 'host', true],
  ] as const)('%#: %j shows %j as %s: %s', (field, key, rendering, shown) => {
    expect(shownErrorKey(field, key, rendering)).toBe(shown)
  })

  it('collects the messages of unshown keys once, in bag order', () => {
    const rendered = [
      { field: token, rendering: 'builtin' as const },
      { field: password, rendering: 'builtin' as const },
    ]
    expect(
      unshownErrorMessages(rendered, {
        password: ['Too short.'],
        token: ['Expired.', 'Malformed.'],
        'values.token': ['Expired.'],
        other: ['Other.'],
      }),
    ).toEqual(['Expired.', 'Malformed.', 'Other.'])
    expect(unshownErrorMessages(rendered, { password: ['Too short.'] })).toEqual([])
  })
})

describe('dependency values (D71)', () => {
  it('reads a translatable object whose every locale is empty as unset', async () => {
    const { isUnset } = await import('../src/form/resolve.ts')
    expect(isUnset({ uk: [], en: '' })).toBe(true)
    expect(isUnset({ uk: null, en: {} })).toBe(true)
    expect(isUnset({ uk: ['a'], en: [] })).toBe(false)
    expect(isUnset({ amount: '1', currency: 'UAH' })).toBe(false)
    expect(isUnset(0)).toBe(false)
  })
})
