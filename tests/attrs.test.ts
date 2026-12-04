import { describe, expect, it } from 'vitest'
import { isAllowedAttrName, safeAttrs } from '../src/security/attrs.ts'

describe('safeAttrs', () => {
  it('keeps plain attributes, lowercased', () => {
    expect(
      safeAttrs({ inputMode: 'numeric', 'data-test': 'x', 'aria-describedby': 'hint', spellcheck: false, size: 20, pattern: '[0-9]+' }),
    ).toEqual({ inputmode: 'numeric', 'data-test': 'x', 'aria-describedby': 'hint', spellcheck: false, size: 20, pattern: '[0-9]+' })
  })

  it.each([
    'onfocus',
    'onFocus',
    'ONCLICK',
    'style',
    'Style',
    'type',
    'name',
    'id',
    'value',
    'form',
    'formaction',
    'formAction',
    'formtarget',
    'src',
    'href',
    'xlink:href',
    'autocomplete',
    'readonly',
    'disabled',
    'required',
    'placeholder',
    'maxlength',
    'class',
    'modelValue',
    'aria-invalid',
    '1abc',
    'a b',
    '',
  ])('drops %j', (name) => {
    expect(isAllowedAttrName(name)).toBe(false)
    expect(safeAttrs({ [name]: 'x' })).toEqual({})
  })

  it('makes DOM property names plain attributes', () => {
    expect(safeAttrs({ innerHTML: '<b>x</b>' })).toEqual({ innerhtml: '<b>x</b>' })
  })

  it('drops values that are not strings, finite numbers or booleans', () => {
    expect(safeAttrs({ a: null, b: {}, c: [], d: Number.NaN, e: () => 1 })).toEqual({})
    expect(safeAttrs(null)).toEqual({})
    expect(safeAttrs(['x'])).toEqual({})
  })
})
