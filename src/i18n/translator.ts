import type { I18NDictionary } from '../../vendor/xitekit-spec/types/index'
import en from '../../vendor/xitekit-spec/i18n/en.json'
import uk from '../../vendor/xitekit-spec/i18n/uk.json'
import { rendererDictionaries } from './renderer'

export type TranslateParams = Readonly<Record<string, string | number>>

export interface Translator {
  /** Dictionary locale actually used (`en` when the requested one is unknown). */
  readonly locale: string
  /** Message for `key` with `{name}` placeholders filled; the key itself when missing. */
  t(key: string, params?: TranslateParams): string
  has(key: string): boolean
}

/**
 * Dictionaries shipped with the spec (`xitekit-spec/i18n/*.json`), vendored
 * at the commit in spec.lock. Every locale has the same keys as `en`.
 * Only `en` and `uk` ship for now; other locales come later.
 */
export const builtinDictionaries: Readonly<Record<string, I18NDictionary>> = Object.freeze({
  en,
  uk,
})

export const builtinLocales: readonly string[] = Object.freeze(Object.keys(builtinDictionaries))

export const FALLBACK_LOCALE = 'en'

/**
 * Maps a BCP 47 tag to a dictionary locale: exact match, then the language
 * subtag (`uk-UA` -> `uk`), then `en`.
 */
export function resolveLocale(locale: string | undefined, available: readonly string[] = builtinLocales): string {
  if (locale) {
    if (available.includes(locale)) {
      return locale
    }
    const language = locale.split('-')[0]?.toLowerCase()
    if (language && available.includes(language)) {
      return language
    }
  }
  return FALLBACK_LOCALE
}

function format(message: string, params: TranslateParams | undefined): string {
  if (!params) {
    return message
  }
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

/**
 * Minimal translator over flat dotted dictionaries. Later layers win.
 * Values are plain text; the caller renders them escaped.
 */
export function createTranslator(locale: string, ...layers: (I18NDictionary | undefined)[]): Translator {
  const messages: Record<string, string> = {}
  for (const layer of layers) {
    if (!layer) {
      continue
    }
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === 'string' && value.length > 0) {
        messages[key] = value
      }
    }
  }
  return {
    locale,
    t(key, params) {
      const message = messages[key]
      return message === undefined ? key : format(message, params)
    },
    has(key) {
      return Object.prototype.hasOwnProperty.call(messages, key)
    },
  }
}

/**
 * Translator for a page, lowest priority first:
 * built-in `en` < app `en` < built-in locale < app locale < `shared.xk.i18n`.
 * English is only the fallback: an app's English override never hides the
 * built-in translation of the user's locale. The server always wins.
 *
 * "Built-in" is the spec dictionary with the renderer's own keys
 * (`rendererDictionaries`, keys the spec does not have yet) below it, per
 * locale.
 */
export function createPageTranslator(
  locale: string | undefined,
  shared?: I18NDictionary,
  messages?: Readonly<Record<string, I18NDictionary>>,
): Translator {
  // An app's own messages make a locale available even when none is built in (`ka` while only en/uk ship).
  const resolved = resolveLocale(locale, [...builtinLocales, ...Object.keys(messages ?? {})])
  const localized = resolved !== FALLBACK_LOCALE
  return createTranslator(
    resolved,
    rendererDictionaries[FALLBACK_LOCALE],
    builtinDictionaries[FALLBACK_LOCALE],
    messages?.[FALLBACK_LOCALE],
    localized ? rendererDictionaries[resolved] : undefined,
    localized ? builtinDictionaries[resolved] : undefined,
    localized ? messages?.[resolved] : undefined,
    shared,
  )
}
