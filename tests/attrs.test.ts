import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'
import { describe, expect, it } from 'vitest'
import { ALLOWED_ATTRS, COMPONENT_PROPS, fieldAttrs, isAllowedAttrName, normalizeName, safeAttrs, selectAttrs } from '../src/security/attrs.ts'

function propNames(component: unknown): string[] {
  return Object.keys((component as { props?: Record<string, unknown> }).props ?? {})
}

describe('safeAttrs', () => {
  it('keeps the allowlisted plain attributes, lowercased', () => {
    expect(
      safeAttrs({
        inputMode: 'numeric',
        'data-test': 'x',
        'aria-describedby': 'hint',
        'Aria-Label': 'Label',
        spellcheck: false,
        pattern: '[0-9]+',
        title: 'Digits only',
        autocapitalize: 'off',
        autocorrect: 'off',
        enterKeyHint: 'next',
        dir: 'rtl',
        lang: 'ka',
        tabIndex: 0,
        accept: 'image/png',
      }),
    ).toEqual({
      inputmode: 'numeric',
      'data-test': 'x',
      'aria-describedby': 'hint',
      'aria-label': 'Label',
      spellcheck: false,
      pattern: '[0-9]+',
      title: 'Digits only',
      autocapitalize: 'off',
      autocorrect: 'off',
      enterkeyhint: 'next',
      dir: 'rtl',
      lang: 'ka',
      tabindex: 0,
      accept: 'image/png',
    })
  })

  it.each([
    // Spec rule: handlers and style.
    'onfocus',
    'onFocus',
    'ONCLICK',
    'style',
    'Style',
    // Bound by the renderer, or form wiring and URLs.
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
    'minlength',
    'maxlength',
    'min',
    'max',
    'step',
    'rows',
    'class',
    'aria-invalid',
    'ARIA-INVALID',
    'data-slot',
    // Nuxt UI component props, in every spelling Vue maps to the prop.
    'as',
    'AS',
    'model-modifiers',
    'modelModifiers',
    'Model-Modifiers',
    'modelmodifiers',
    'model-value',
    'modelValue',
    'default-value',
    'defaultValue',
    'autofocus-delay',
    'autofocusDelay',
    'autofocus',
    'autoresize',
    'maxrows',
    'color',
    'variant',
    'size',
    'icon',
    'leading-icon',
    'trailing-icon',
    'loading',
    'loading-icon',
    'highlight',
    'fixed',
    'avatar',
    'ui',
    // Not on the allowlist.
    'innerHTML',
    'is',
    'key',
    'ref',
    'slot',
    'aria-',
    'data-',
    'datafoo',
    // Not spec names.
    '1abc',
    'a b',
    '',
  ])('drops %j', (name) => {
    expect(isAllowedAttrName(name)).toBe(false)
    expect(safeAttrs({ [name]: 'x' })).toEqual({})
  })

  it('drops values that are not strings, finite numbers or booleans', () => {
    expect(safeAttrs({ title: null, lang: {}, dir: [], tabindex: Number.NaN, pattern: () => 1 })).toEqual({})
    expect(safeAttrs(null)).toEqual({})
    expect(safeAttrs(['x'])).toEqual({})
  })

  it('knows every prop of the installed UInput and UTextarea', () => {
    const props = [...propNames(UInput), ...propNames(UTextarea)]
    expect(props.length).toBeGreaterThan(20)
    for (const prop of props) {
      expect(COMPONENT_PROPS.has(normalizeName(prop)), prop).toBe(true)
      expect(isAllowedAttrName(prop), prop).toBe(false)
    }
  })

  it('allows no name that Vue would match to a component prop', () => {
    for (const name of ALLOWED_ATTRS) {
      expect(COMPONENT_PROPS.has(normalizeName(name)), name).toBe(false)
    }
  })

  it('binds no attrs at all on a masked field', () => {
    const attrs = { title: '+995 555 12 34 56', 'data-raw': '+995 555 12 34 56', 'aria-label': 'x', inputmode: 'tel' }
    expect(fieldAttrs({ masked: true, attrs })).toEqual({})
    expect(fieldAttrs({ masked: false, attrs })).toEqual(attrs)
    expect(fieldAttrs({ attrs: { as: 'button', title: 't' } })).toEqual({ title: 't' })
  })

  it.each([1, 'true', 'false', 0, null, {}])('fails closed: binds no attrs on a field with masked: %j', (masked) => {
    expect(fieldAttrs({ masked, attrs: { title: '+995 555 12 34 56' } })).toEqual({})
  })
})

describe('selectAttrs (D63)', () => {
  it('keeps plain aria-*, data-* and a string title, lowercased, values as JSON text', () => {
    expect(selectAttrs({ attrs: { 'ARIA-Description': 'Help', 'data-count': 3, 'data-on': true, Title: 'Tip', 'aria-roledescription': false } })).toEqual({
      'aria-description': 'Help',
      'data-count': '3',
      'data-on': 'true',
      title: 'Tip',
      'aria-roledescription': 'false',
    })
  })

  it('drops combobox state, names, id references, data-xk-*, data-slot and everything else', () => {
    const denied = ['aria-expanded', 'aria-controls', 'aria-activedescendant', 'aria-haspopup', 'aria-autocomplete', 'aria-invalid', 'aria-required', 'aria-disabled', 'aria-readonly', 'aria-multiselectable', 'aria-busy', 'aria-hidden', 'aria-selected', 'aria-checked', 'aria-pressed', 'aria-modal', 'aria-live', 'aria-atomic', 'aria-relevant', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-errormessage', 'aria-owns', 'aria-details', 'aria-flowto', 'data-xk-field', 'data-xk', 'data-slot', 'data-state', 'data-disabled', 'data-placeholder', 'data-highlighted', 'data-reka-collection-item', 'role', 'tabindex', 'id', 'name', 'value', 'class', 'inputmode', 'pattern', 'dir', 'lang', 'onclick', 'style', 'aria-', 'data-']
    expect(selectAttrs({ attrs: Object.fromEntries(denied.map((name) => [name, 'x'])) })).toEqual({})
    expect(selectAttrs({ attrs: { title: 1, 'data-x': { a: 1 }, 'data-y': Number.NaN } })).toEqual({})
  })

  it('binds nothing on a masked field or from a non-object', () => {
    expect(selectAttrs({ masked: true, attrs: { title: 'raw' } })).toEqual({})
    expect(selectAttrs({ attrs: ['title'] })).toEqual({})
    expect(selectAttrs({})).toEqual({})
  })
})

describe('attrs numbers (D68)', () => {
  it('binds safe integers and drops fractions and unsafe integers', () => {
    expect(safeAttrs({ 'data-n': 3, 'data-f': 1.5, 'data-u': 2 ** 53, 'data-s': '1.5' })).toEqual({ 'data-n': 3, 'data-s': '1.5' })
    expect(selectAttrs({ attrs: { 'data-n': 3, 'data-f': 1.5 } })).toEqual({ 'data-n': '3' })
  })
})
