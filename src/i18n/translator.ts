import type { I18NDictionary } from '../../vendor/xitekit-spec/types/index'
import en from '../../vendor/xitekit-spec/i18n/en.json'
import ka from '../../vendor/xitekit-spec/i18n/ka.json'
import ru from '../../vendor/xitekit-spec/i18n/ru.json'
import uk from '../../vendor/xitekit-spec/i18n/uk.json'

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
 */
export const builtinDictionaries: Readonly<Record<string, I18NDictionary>> = Object.freeze({
  en,
  uk,
  ru,
  ka,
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
 * Translator for a page, lowest priority first: the built-in English
 * dictionary, the built-in dictionary of the resolved locale, app messages
 * from `createXitekit({ messages })`, and finally `shared.xk.i18n` from the
 * server (the server always wins).
 */
export function createPageTranslator(
  locale: string | undefined,
  shared?: I18NDictionary,
  messages?: Readonly<Record<string, I18NDictionary>>,
): Translator {
  const resolved = resolveLocale(locale)
  const localized = resolved !== FALLBACK_LOCALE
  return createTranslator(
    resolved,
    builtinDictionaries[FALLBACK_LOCALE],
    localized ? builtinDictionaries[resolved] : undefined,
    messages?.[FALLBACK_LOCALE],
    localized ? messages?.[resolved] : undefined,
    shared,
  )
}
