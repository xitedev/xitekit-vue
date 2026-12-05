// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, duplicateInputNames, type Form, type SharedProps } from '../src/index.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D28: the input names of a form (every field `name`, plus
// `<name>_confirmation` of a text field with `confirmation: true`) are unique.
// The renderer fails closed on a form that breaks it.

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

function form(fields: unknown[], extra: Record<string, unknown> = {}): Form {
  return { $v: 1, kind: 'form', id: 'account.names', mode: 'page', endpoint: '/_xk/form/account.names', fields, values: {}, ...extra } as Form
}

/** The invalid example of D28 in docs/decisions.md. */
const confirmationCollision = form(
  [
    { type: 'text', name: 'email', inputType: 'email', autocomplete: 'username' },
    { type: 'text', name: 'password', inputType: 'password', autocomplete: 'new-password', confirmation: true },
    { type: 'text', name: 'password_confirmation', inputType: 'password', autocomplete: 'new-password' },
  ],
  { preset: 'auth.register', endpoint: '/_xk/auth/register', id: 'auth.register' },
)

/** `profile.edit` with an application field `email` next to the preset's own (D28). */
const twoEmails = (() => {
  const base = fixture<Form>('auth/valid/profile-edit.json')
  return { ...base, fields: [...base.fields, { type: 'text', name: 'email', label: 'Work email', inputType: 'email', autocomplete: 'email' }] } as Form
})()

function xitekitForms(): [string, Form][] {
  const pages = fixtureDir<{ props: { schema?: { kind: string } } }>('page/valid')
    .filter(([, page]) => page.props.schema?.kind === 'form')
    .map(([path, page]) => [path, page.props.schema as Form] as [string, Form])
  return [...fixtureDir<Form>('auth/valid'), ...fixtureDir<Form>('form/valid'), ...pages]
}

describe('duplicateInputNames (D28)', () => {
  it.each(xitekitForms())('finds none in the valid fixture %s', (_path, schema) => {
    expect(duplicateInputNames(schema)).toEqual([])
  })

  it('finds a field named like the confirmation input of another', () => {
    expect(duplicateInputNames(confirmationCollision)).toEqual(['password_confirmation'])
  })

  it('finds two fields with one name, also when one is not rendered, each name once', () => {
    expect(duplicateInputNames(twoEmails)).toEqual(['email'])
    expect(
      duplicateInputNames(
        form([
          { type: 'text', name: 'code' },
          { type: 'text', name: 'code', visible: false },
          { type: 'text', name: 'code', inputType: 'hidden' },
        ]),
      ),
    ).toEqual(['code'])
  })

  it('counts <name>_confirmation only for a text field with confirmation: true', () => {
    expect(duplicateInputNames(form([
      { type: 'text', name: 'a', confirmation: true },
      { type: 'text', name: 'a_confirmation', confirmation: true },
    ]))).toEqual(['a_confirmation'])
    expect(duplicateInputNames(form([
      { type: 'text', name: 'a', confirmation: false },
      { type: 'text', name: 'a_confirmation' },
    ]))).toEqual([])
    expect(duplicateInputNames(form([
      { type: 'textarea', name: 'a', confirmation: true },
      { type: 'text', name: 'a_confirmation' },
    ]))).toEqual([])
  })
})

describe('a form whose input names collide (D28)', () => {
  function warnings(spy: ReturnType<typeof vi.spyOn>): string[] {
    return spy.mock.calls.map((call: unknown[]) => String(call[0])).filter((message: string) => message.startsWith('xitekit:'))
  }

  it.each([
    ['the confirmation collision', confirmationCollision, 'password_confirmation'],
    ['two email fields on profile.edit', twoEmails, 'email'],
    ['a modal form', { ...form([{ type: 'text', name: 'name' }, { type: 'text', name: 'name' }]), mode: 'modal' } as Form, 'name'],
  ])('is not rendered (%s): an error, no input, no submit, a dev warning with the name', async (_name, schema, duplicate) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema, xk: guest, errors: { [duplicate]: 'Not accepted.' } })
    const alert = document.querySelector('[data-xk="form-invalid"]')
    expect(alert?.getAttribute('role')).toBe('alert')
    expect(alert?.getAttribute('data-xk-reason')).toBe('duplicate-names')
    expect(document.querySelector('form')).toBeNull()
    expect(document.querySelector('input, textarea, button[type="submit"], [role="dialog"]')).toBeNull()
    await flush()
    expect(visit).not.toHaveBeenCalled()
    const messages = warnings(warn)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(JSON.stringify(duplicate))
    expect(messages[0]).toContain('D28')
    expect(mounted.errors).toEqual([])
  })

  it('never puts a value of the colliding form into the DOM', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const schema = { ...twoEmails, values: { ...twoEmails.values, email: 'synthetic-value@example.test' } } as Form
    mounted = await mount(XitekitPage, { schema, xk: guest })
    expect(document.body.innerHTML).not.toContain('synthetic-value@example.test')
  })

  it('fails closed without a warning in production builds', async () => {
    vi.stubEnv('DEV', false)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: confirmationCollision, xk: guest })
    expect(document.querySelector('[data-xk="form-invalid"]')).not.toBeNull()
    expect(document.querySelector('input')).toBeNull()
    expect(warnings(warn)).toEqual([])
  })

  it('does not warn for valid forms', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: fixture<Form>('auth/valid/register.json'), xk: guest })
    expect(document.querySelector('[data-xk="form-invalid"]')).toBeNull()
    expect(warnings(warn)).toEqual([])
  })
})

describe('a form with malformed field entries', () => {
  it.each([
    ['null', [null]],
    ['a string', ['email']],
    ['no name', [{ type: 'text' }]],
    ['an empty name', [{ type: 'text', name: '' }]],
    ['no type', [{ name: 'email' }]],
  ])('fails closed on %s: an error, no input, no exception', async (_name, fields) => {
    mounted = await mount(XitekitPage, { schema: form([{ type: 'text', name: 'ok' }, ...fields]), xk: guest })
    expect(mounted.errors).toEqual([])
    expect(document.querySelector('[data-xk="form-invalid"]')).not.toBeNull()
    expect(document.querySelector('input, form')).toBeNull()
  })
})

