// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Field, type Form, type SharedProps } from '../src/index.ts'
import { compareDecimal, fieldRules, isEmptyValue, parseRule, ruleFailure, type Rule } from '../src/form/rules.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app: SharedProps = { i18n: {}, locale: 'en', user: { id: 1, name: 'Admin' } } as unknown as SharedProps
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function rules(...texts: string[]): Rule[] {
  return texts.map((text) => parseRule(text)).filter((rule): rule is Rule => rule !== undefined)
}

function fail(field: Partial<Field> & { name: string }, list: Rule[], value: unknown): string | undefined {
  const failure = ruleFailure({ type: 'text', ...field } as Field, list, value, 'Name')
  return failure === undefined ? undefined : `${failure.key}${failure.params.min !== undefined ? ` min=${failure.params.min}` : ''}${failure.params.max !== undefined ? ` max=${failure.params.max}` : ''}${failure.blocks ? ' blocks' : ''}`
}

describe('rulesClient vocabulary (D84)', () => {
  it('parses the vocabulary and ignores unknown rules and malformed parameters', () => {
    expect(rules('required', 'email', 'url', 'integer', 'numeric', 'min:2', 'max:1.5', 'between:-3,10')).toHaveLength(8)
    for (const bad of ['regex:/a/', 'unique', 'in:a,b', 'min:', 'min:01', 'max:1e3', 'max:1.50', 'between:5,1', 'between:1', 'between:1,2,3', 'min:-0', 'max:9007199254740993', 'size:3']) {
      expect(parseRule(bad), bad).toBeUndefined()
    }
    expect(parseRule(42)).toBeUndefined()
  })

  it('takes the union of field rules and rulesClient', () => {
    const field = { type: 'text', name: 'title', rules: ['required'] } as unknown as Field
    expect(fieldRules({ rulesClient: { title: ['max:5', 'nonsense'] } }, field).map((rule) => rule.name)).toEqual(['required', 'max'])
  })

  it('compares decimals exactly', () => {
    expect(compareDecimal('0.1', '0.10')).toBe(0)
    expect(compareDecimal('9007199254740993', '9007199254740992')).toBe(1)
    expect(compareDecimal('-2', '-10')).toBe(1)
    expect(compareDecimal('-0.5', '0')).toBe(-1)
    expect(compareDecimal('+1', '1')).toBe(0)
  })

  it('treats null, "", white space on trimming inputs and empty lists as empty, never 0 or false', () => {
    expect(isEmptyValue(null, true)).toBe(true)
    expect(isEmptyValue('   ', true)).toBe(true)
    expect(isEmptyValue('  ', false)).toBe(false)
    expect(isEmptyValue([], true)).toBe(true)
    expect(isEmptyValue({}, true)).toBe(true)
    expect(isEmptyValue(0, true)).toBe(false)
    expect(isEmptyValue(false, true)).toBe(false)
  })

  it('fails required on empty values only, and only required blocks', () => {
    expect(fail({ name: 'n' }, rules('required'), '   ')).toBe('form.validation.required blocks')
    expect(fail({ name: 'n', inputType: 'password' } as never, rules('required'), '   ')).toBeUndefined()
    expect(fail({ name: 'n', type: 'boolean' } as never, rules('required'), false)).toBeUndefined()
    expect(fail({ name: 'n' }, rules('email', 'min:3', 'url'), '')).toBeUndefined()
  })

  it('counts code points on text inputs and bounds values on number inputs', () => {
    expect(fail({ name: 'n' }, rules('min:3'), 'a😀')).toBe('form.validation.min_length min=3')
    expect(fail({ name: 'n' }, rules('max:2'), ' a😀 ')).toBeUndefined()
    expect(fail({ name: 'n', type: 'textarea' } as never, rules('between:2,4'), 'abcde')).toBe('form.validation.max_length max=4')
    expect(fail({ name: 'n', inputType: 'number' } as never, rules('min:1000'), '999.99')).toBe('form.validation.min_value min=1000')
    expect(fail({ name: 'n', inputType: 'number' } as never, rules('max:1.5'), 2)).toBe('form.validation.max_value max=1.5')
    expect(fail({ name: 'n', type: 'money' } as never, rules('between:1,10'), { amount: '10.01', currency: 'UAH' })).toBe('form.validation.max_value max=10')
    expect(fail({ name: 'n', type: 'money' } as never, rules('required'), { amount: '', currency: 'UAH' })).toBe('form.validation.required blocks')
  })

  it('bounds the value of a text input when integer or numeric is among its rules', () => {
    expect(fail({ name: 'n' }, rules('integer', 'min:1000'), '50')).toBe('form.validation.min_value min=1000')
    expect(fail({ name: 'n' }, rules('min:1000'), '50')).toBe('form.validation.min_length min=1000')
    expect(fail({ name: 'n' }, rules('integer'), '5.5')).toBe('form.validation.integer')
    expect(fail({ name: 'n' }, rules('numeric'), '1e3')).toBe('form.validation.numeric')
    expect(fail({ name: 'n' }, rules('numeric'), '+.5')).toBeUndefined()
  })

  it('counts items on list inputs and ignores min/max elsewhere', () => {
    expect(fail({ name: 'n', type: 'tags' } as never, rules('max:2'), ['a', 'b', 'c'])).toBe('form.validation.max_items max=2')
    expect(fail({ name: 'n', type: 'select', multiple: true } as never, rules('min:2'), [1])).toBe('form.validation.min_items min=2')
    expect(fail({ name: 'n', type: 'select' } as never, rules('min:2'), 'a')).toBeUndefined()
    expect(fail({ name: 'n', type: 'datetime' } as never, rules('max:1'), '2026-12-06')).toBeUndefined()
  })

  it('counts nothing on a translatable value, and treats U+FEFF as text', () => {
    expect(fail({ name: 'n', translatable: ['uk', 'en'] } as never, rules('min:3'), { uk: 'a', en: '' })).toBeUndefined()
    expect(isEmptyValue('\ufeff', true)).toBe(false)
  })

  it('checks email and url grammars on the whole value', () => {
    expect(fail({ name: 'n' }, rules('email'), 'a@b')).toBeUndefined()
    expect(fail({ name: 'n' }, rules('email'), 'a b@c')).toBe('form.validation.email')
    expect(fail({ name: 'n' }, rules('url'), 'https://example.com/x')).toBeUndefined()
    expect(fail({ name: 'n' }, rules('url'), 'javascript:alert(1)')).toBe('form.validation.url')
    expect(fail({ name: 'n' }, rules('url'), 'example.com')).toBe('form.validation.url')
  })
})

describe('rulesClient in a page form (D84)', () => {
  function form(): Form {
    return fixture('form/valid/generator-rules-client.json') as unknown as Form
  }

  async function render(schema: Form = form()): Promise<HTMLElement> {
    mounted = await mount(XitekitPage, { schema, xk: app, errors: {} }, createXitekit(), '/items/create')
    await flush()
    return mounted.root
  }

  function submit(): void {
    mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  }

  function errorOf(name: string): string | undefined {
    return mounted!.root.querySelector(`[data-xk-field="${name}"] [id$="-error"]`)?.textContent?.trim() ?? undefined
  }

  async function type(name: string, value: string): Promise<HTMLInputElement> {
    const input = mounted!.root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    return input
  }

  it('blocks the save on a required rule and shows the message; other rules only show theirs', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render()
    await type('contact', 'not an address')
    submit()
    await flush()
    expect(visit).not.toHaveBeenCalled()
    expect(errorOf('title')).toBe('Title is required.')
    expect(errorOf('contact')).toBe('Contact email must be a valid email address.')
    await type('title', 'Pump')
    submit()
    await flush()
    // email is not blocking: the save goes to the server, which judges.
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('checks a field when focus leaves it, and clears its own message once it passes', async () => {
    await render()
    const slug = await type('slug', 'ab')
    slug.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    await flush()
    expect(errorOf('slug')).toBe('Slug must be at least 3 characters.')
    await type('slug', 'abc')
    slug.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    await flush()
    expect(errorOf('slug')).toBeUndefined()
  })

  it('never blocks on a field the user cannot change', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = form()
    schema.fields = schema.fields.map((field) => (field.name === 'title' ? { ...field, readonly: true } : field)) as Form['fields']
    await render(schema)
    submit()
    await flush()
    expect(visit).toHaveBeenCalledTimes(1)
  })

  it('never applies rules of a field that is not shown', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = form()
    schema.fields = schema.fields.map((field) => (field.name === 'title' ? { ...field, visible: false } : field)) as Form['fields']
    await render(schema)
    submit()
    await flush()
    expect(visit).toHaveBeenCalledTimes(1)
    expect(errorOf('title')).toBeUndefined()
  })
})
