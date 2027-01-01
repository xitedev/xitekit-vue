import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import {
  LAYOUT_NAMES,
  createXitekit,
  defaultRegistry,
  defineRegistry,
  mergeRegistries,
  resolveField,
  resolveKind,
  version,
  XitekitErrorPage,
  XitekitPage,
} from '../src/index.ts'

const A = defineComponent({ render: () => null })
const B = { render: () => null }

describe('registry', () => {
  it('defineRegistry is a typed identity', () => {
    const input = { kinds: { a: A } }
    expect(defineRegistry(input)).toBe(input)
  })

  it('merges registries, later entries win', () => {
    const merged = mergeRegistries(
      defineRegistry({ kinds: { form: A, x: A }, fields: { text: A }, layouts: { app: A } }),
      defineRegistry({ kinds: { form: B }, fields: { money: B }, layouts: { app: B } }),
    )
    expect(merged.kinds).toEqual({ form: B, x: A })
    expect(merged.fields).toEqual({ text: A, money: B })
    expect(merged.layouts.app).toBe(B)
    expect(Object.isFrozen(merged.kinds)).toBe(true)
  })

  it('resolves only own keys', () => {
    const registry = mergeRegistries({ kinds: { form: A } })
    expect(resolveKind(registry, 'form')).toBe(A)
    expect(resolveKind(registry, 'table')).toBeUndefined()
    expect(resolveKind(registry, 'toString')).toBeUndefined()
    expect(resolveKind(registry, undefined)).toBeUndefined()
    expect(resolveField(registry, 'text')).toBeUndefined()
  })

  it('ships form, table, dashboard and detail, the built-in field types and every layout by default', () => {
    expect(Object.keys(defaultRegistry.kinds)).toEqual(['form', 'table', 'dashboard', 'detail'])
    expect(Object.keys(defaultRegistry.fields).sort()).toEqual(['async_select', 'boolean', 'checkbox', 'component', 'datetime', 'file', 'group', 'key_value', 'markdown', 'media_gallery', 'money', 'phone', 'radio', 'repeater', 'rich_text', 'select', 'tags', 'text', 'text_list', 'textarea', 'time'])
    expect(Object.keys(defaultRegistry.layouts).sort()).toEqual([...LAYOUT_NAMES].sort())
  })
})

describe('createXitekit', () => {
  it('exposes the version and the merged registry', () => {
    const xitekit = createXitekit({ registry: defineRegistry({ kinds: { report: A } }) })
    expect(xitekit.version).toBe(version)
    expect(version).toBe('1.10.0')
    expect(Object.keys(xitekit.registry.kinds).sort()).toEqual(['dashboard', 'detail', 'form', 'report', 'table'])
  })

  it('can drop the defaults', () => {
    const xitekit = createXitekit({ defaults: false, registry: { kinds: { report: A } } })
    expect(Object.keys(xitekit.registry.kinds)).toEqual(['report'])
    expect(xitekit.registry.layouts).toEqual({})
  })

  it('resolves its Inertia page components by name and nothing else', () => {
    const xitekit = createXitekit()
    expect(xitekit.resolve('Xitekit')).toBe(XitekitPage)
    expect(xitekit.resolve('XitekitError')).toBe(XitekitErrorPage)
    expect(xitekit.resolve('Dashboard')).toBeUndefined()
    const renamed = createXitekit({ pageComponent: 'Xk/Page', errorComponent: 'Error' })
    expect(renamed.resolve('Xk/Page')).toBe(XitekitPage)
    expect(renamed.resolve('Error')).toBe(XitekitErrorPage)
    expect(renamed.resolve('Xitekit')).toBeUndefined()
  })

  it('has spec endpoint defaults', () => {
    const { options } = createXitekit({ endpoints: { logout: '/logout' } })
    expect(options.endpoints).toEqual({ locale: '/_xk/locale', logout: '/logout', notifications: '/_xk/notifications', palette: '/_xk/palette', session: '/_xk/session' })
  })
})
