// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createPageTranslator, fieldLabelWithSource, unlabelledPresetFields, type Field, type Form, type SharedProps } from '../src/index.ts'
import { dictionary, fixture, fixtureDir } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

// D29: a field the server adds to a preset form that no dictionary row labels
// MUST carry `label`; without it the renderer falls back to the field name
// (humanized) and warns in development builds.

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const en = dictionary('en')
const applicationField = fixture<Form>('auth/valid/profile-edit-application-field.json')

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

function xitekitWarnings(spy: ReturnType<typeof vi.spyOn>): string[] {
  return spy.mock.calls.map((call: unknown[]) => String(call[0])).filter((message: string) => message.startsWith('xitekit:'))
}

function labelOf(name: string): string | undefined {
  // The words said only to screen readers (Required, Hidden value) are not part of the label text.
  const label = document.querySelector(`[data-xk-field="${name}"] label`)?.cloneNode(true) as HTMLElement | undefined
  label?.querySelector('[data-xk="field-spoken"]')?.remove()
  return label?.textContent?.trim()
}

const withoutLabel = {
  ...applicationField,
  fields: applicationField.fields.map((field) => (field.name === 'first_name' ? { ...field, label: undefined } : field)),
} as Form

describe('labels of application fields on preset forms (D29)', () => {
  it('shows the label of auth/valid/profile-edit-application-field and dictionary labels for the rest, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: applicationField, xk: guest })
    expect(labelOf('first_name')).toBe('First name')
    expect(labelOf('name')).toBe(en['auth.field.name'])
    expect(labelOf('email')).toBe(en['auth.field.email'])
    expect(xitekitWarnings(warn)).toEqual([])
  })

  it('falls back to the humanized field name without label, and warns once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: withoutLabel, xk: guest })
    expect(mounted.errors).toEqual([])
    expect(labelOf('first_name')).toBe('First name')
    const messages = xitekitWarnings(warn)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('"first_name"')
    expect(messages[0]).toContain('D29')
  })

  it('does not warn in production builds', async () => {
    vi.stubEnv('DEV', false)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: withoutLabel, xk: guest })
    expect(labelOf('first_name')).toBe('First name')
    expect(xitekitWarnings(warn)).toEqual([])
  })

  it('takes auth.field.<name> from the server dictionary (xk.i18n) before falling back', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: withoutLabel, xk: { ...guest, i18n: { 'auth.field.first_name': 'Given name' } } })
    expect(labelOf('first_name')).toBe('Given name')
    expect(xitekitWarnings(warn)).toEqual([])
  })

  it('renders a label with markup as text', async () => {
    const schema = { ...applicationField, fields: applicationField.fields.map((field) => (field.name === 'first_name' ? { ...field, label: '<i data-xk-injected>First</i> name' } : field)) } as Form
    mounted = await mount(XitekitPage, { schema, xk: guest })
    expect(labelOf('first_name')).toBe('<i data-xk-injected>First</i> name')
    expect(document.querySelector('[data-xk-injected]')).toBeNull()
  })

  it.each([...fixtureDir<Form>('auth/valid'), ...fixtureDir<Form>('form/valid')])('finds no unlabelled field in %s', (_path, schema) => {
    expect(unlabelledPresetFields(schema, createPageTranslator('en'))).toEqual([])
  })

  it('leaves out forms without a preset, hidden inputs and fields that are not rendered', () => {
    const t = createPageTranslator('en')
    const fields = [
      { type: 'text', name: 'first_name' },
      { type: 'text', name: 'reset_token', inputType: 'hidden' },
      { type: 'text', name: 'nickname', visible: false },
    ] as Field[]
    expect(unlabelledPresetFields({ ...applicationField, fields } as Form, t)).toEqual(['first_name'])
    expect(unlabelledPresetFields({ ...applicationField, preset: undefined, fields } as Form, t)).toEqual([])
  })

  it('names the source of each label', () => {
    const t = createPageTranslator('en')
    expect(fieldLabelWithSource({ type: 'text', name: 'x', label: 'X' } as Field, t)).toEqual({ text: 'X', source: 'label' })
    expect(fieldLabelWithSource({ type: 'text', name: 'email' } as Field, t)).toEqual({ text: en['auth.field.email'], source: 'dictionary' })
    expect(fieldLabelWithSource({ type: 'text', name: 'pin', inputType: 'password', autocomplete: 'new-password' } as Field, t)).toEqual({ text: en['ui.password.new'], source: 'dictionary' })
    expect(fieldLabelWithSource({ type: 'text', name: 'first_name' } as Field, t)).toEqual({ text: 'First name', source: 'name' })
  })
})
