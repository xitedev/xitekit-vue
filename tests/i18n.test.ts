import { describe, expect, it } from 'vitest'
import {
  builtinDictionaries,
  builtinLocales,
  createPageTranslator,
  createTranslator,
  resolveLocale,
} from '../src/index.ts'
import { dictionary, fixture } from './helpers/fixtures.ts'

describe('built-in dictionaries', () => {
  it('are the vendored spec dictionaries for en, uk, ru and ka', () => {
    expect([...builtinLocales].sort()).toEqual(['en', 'ka', 'ru', 'uk'])
    for (const locale of builtinLocales) {
      expect(builtinDictionaries[locale]).toEqual(dictionary(locale))
    }
  })

  it('have the same ui.* keys in every locale', () => {
    const keys = Object.keys(builtinDictionaries.en!).filter((key) => key.startsWith('ui.')).sort()
    expect(keys.length).toBeGreaterThan(100)
    for (const locale of builtinLocales) {
      expect(Object.keys(builtinDictionaries[locale]!).filter((key) => key.startsWith('ui.')).sort()).toEqual(keys)
    }
  })
})

describe('translator', () => {
  it('fills {name} placeholders and keeps unknown ones', () => {
    const t = createTranslator('en', dictionary('en'))
    expect(t.t('ui.pagination.page', { page: 2, pages: 5 })).toBe('Page 2 of 5')
    expect(t.t('ui.pagination.range', { from: 1 })).toBe('1–{to} of {total}')
    expect(t.t('form.validation.required', { attribute: 'Email' })).toBe('Email is required.')
  })

  it('returns the key for a missing message', () => {
    const t = createTranslator('en', {})
    expect(t.t('ui.nope')).toBe('ui.nope')
    expect(t.has('ui.nope')).toBe(false)
  })

  it('lets later layers win and ignores empty values', () => {
    const t = createTranslator('en', { a: 'one', b: 'two' }, { a: 'three', b: '' })
    expect(t.t('a')).toBe('three')
    expect(t.t('b')).toBe('two')
  })

  it('resolves BCP 47 tags to dictionary locales', () => {
    expect(resolveLocale('uk')).toBe('uk')
    expect(resolveLocale('uk-UA')).toBe('uk')
    expect(resolveLocale('KA')).toBe('ka')
    expect(resolveLocale('de')).toBe('en')
    expect(resolveLocale(undefined)).toBe('en')
  })

  it('layers built-in en < app en < built-in locale < app locale < server for a page', () => {
    const t = createPageTranslator('ru', { 'ui.action.save': 'server' }, {
      en: { 'app.only': 'app en', 'ui.action.cancel': 'app cancel en' },
      ru: { 'ui.action.cancel': 'app cancel ru', 'ui.action.save': 'app save ru' },
    })
    expect(t.locale).toBe('ru')
    expect(t.t('ui.action.save')).toBe('server')
    expect(t.t('ui.action.cancel')).toBe('app cancel ru')
    expect(t.t('app.only')).toBe('app en')
    expect(t.t('ui.action.back')).toBe(dictionary('ru')['ui.action.back'])
  })

  it('keeps the built-in translation when an app overrides a key only in en', () => {
    const messages = { en: { 'ui.action.cancel': 'Dismiss' } }
    expect(createPageTranslator('ru', undefined, messages).t('ui.action.cancel')).toBe(dictionary('ru')['ui.action.cancel'])
    expect(createPageTranslator('en', undefined, messages).t('ui.action.cancel')).toBe('Dismiss')
    expect(createPageTranslator('de', undefined, messages).t('ui.action.cancel')).toBe('Dismiss')
  })

  it('accepts the shared-props fixture dictionaries', () => {
    const shared = fixture<{ i18n: Record<string, string>; locale: string }>('shared-props/valid/full.json')
    const t = createPageTranslator(shared.locale, shared.i18n)
    expect(t.t('ui.save')).toBe('Save')
    const sample = fixture<Record<string, string>>('i18n/valid/sample.json')
    expect(createTranslator('en', sample).t('ui.pagination.page_of', { page: 1, last: 3 })).toBe('Page 1 of 3')
  })
})
