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
  it('are the vendored spec dictionaries for en and uk', () => {
    expect([...builtinLocales].sort()).toEqual(['en', 'uk'])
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
    expect(resolveLocale('UK')).toBe('uk')
    // ka and ru are not shipped for now: they fall back to en.
    expect(resolveLocale('ka')).toBe('en')
    expect(resolveLocale('ru-RU')).toBe('en')
    expect(resolveLocale('de')).toBe('en')
    expect(resolveLocale(undefined)).toBe('en')
  })

  it('layers built-in en < app en < built-in locale < app locale < server for a page', () => {
    const t = createPageTranslator('uk', { 'ui.action.save': 'server' }, {
      en: { 'app.only': 'app en', 'ui.action.cancel': 'app cancel en' },
      uk: { 'ui.action.cancel': 'app cancel uk', 'ui.action.save': 'app save uk' },
    })
    expect(t.locale).toBe('uk')
    expect(t.t('ui.action.save')).toBe('server')
    expect(t.t('ui.action.cancel')).toBe('app cancel uk')
    expect(t.t('app.only')).toBe('app en')
    expect(t.t('ui.action.back')).toBe(dictionary('uk')['ui.action.back'])
  })

  it('uses the app messages for a locale that is not built in, en below them', () => {
    const t = createPageTranslator('ka', undefined, { ka: { 'ui.action.save': 'შენახვა' } })
    expect(t.locale).toBe('ka')
    expect(t.t('ui.action.save')).toBe('შენახვა')
    expect(t.t('ui.action.cancel')).toBe(dictionary('en')['ui.action.cancel'])
    expect(createPageTranslator('ka-GE', undefined, { ka: { 'ui.action.save': 'x' } }).locale).toBe('ka')
    expect(createPageTranslator('ka').locale).toBe('en')
  })

  it('keeps the built-in translation when an app overrides a key only in en', () => {
    const messages = { en: { 'ui.action.cancel': 'Dismiss' } }
    expect(createPageTranslator('uk', undefined, messages).t('ui.action.cancel')).toBe(dictionary('uk')['ui.action.cancel'])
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
