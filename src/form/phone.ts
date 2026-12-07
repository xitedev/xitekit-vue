import { getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max'

/**
 * Phone values (`phone.schema.json`, §8.13, Q11): `{number, country}`, with
 * `number` in E.164 and `country` the region of the number itself, derived
 * from the number with libphonenumber metadata (`libphonenumber-js`, max
 * metadata, as the spec's reference oracle). The field's `country` is only
 * the default region for national input; `+1 202 555 0143` typed on a UA
 * form is `US`. Non-geographic numbers (+800, +808, +870, +878, +881, +882,
 * +883, +888, +979) have no region: a field accepts them only with
 * `nonGeographic: true`, as `{number, country: null}` (D114).
 */

export type PhoneValue = { number: string; country: string } | { number: string; country: null }

export interface PhoneOptions {
  /** D114: the field's `nonGeographic` option. */
  nonGeographic?: boolean
}

export type PhoneParse =
  | { ok: true; value: PhoneValue; international: string; national: string; uri: string }
  | { ok: false; error: 'not_a_number' | 'non_geographic' | 'invalid_number' }

/** `phone.schema.json` geographic `number`. */
export const E164 = /^\+(?!(?:800|808|870|878|881|882|883|888|979))[1-9][0-9]{6,14}$/
export const NON_GEOGRAPHIC = /^\+(?:800|808|870|878|881|882|883|888|979)/
/** `phone.schema.json` non-geographic `number`: one of the nine calling codes, 7 to 12 more digits. */
export const NON_GEOGRAPHIC_E164 = /^\+(?:800|808|870|878|881|882|883|888|979)[0-9]{7,12}$/
const REGION = /^[A-Z]{2}$/

/** An ISO 3166-1 alpha-2 code that libphonenumber has metadata for. */
export function isRegion(value: unknown): value is CountryCode {
  return typeof value === 'string' && REGION.test(value) && isSupportedCountry(value)
}

/**
 * Parses what the user typed, with `region` as the default for national
 * input (the field's `country`). Errors in the spec's order: nothing
 * parseable, a non-geographic number without `nonGeographic`, a number not
 * valid for its region or, for a non-geographic one, its calling code.
 */
export function parsePhone(text: string, region?: unknown, options: PhoneOptions = {}): PhoneParse {
  const trimmed = text.trim()
  if (trimmed === '' || trimmed.length > 64) {
    return { ok: false, error: 'not_a_number' }
  }
  const parsed = parsePhoneNumberFromString(trimmed, isRegion(region) ? region : undefined)
  if (parsed === undefined) {
    return { ok: false, error: 'not_a_number' }
  }
  if (NON_GEOGRAPHIC.test(parsed.number) && options.nonGeographic === true) {
    if (!parsed.isValid() || !NON_GEOGRAPHIC_E164.test(parsed.number)) {
      return { ok: false, error: 'invalid_number' }
    }
    return {
      ok: true,
      value: { number: parsed.number, country: null },
      international: parsed.formatInternational(),
      national: parsed.formatNational(),
      uri: parsed.getURI(),
    }
  }
  if (NON_GEOGRAPHIC.test(parsed.number) || parsed.country === undefined) {
    return { ok: false, error: parsed.isPossible() || NON_GEOGRAPHIC.test(parsed.number) ? 'non_geographic' : 'invalid_number' }
  }
  if (!parsed.isValid() || !E164.test(parsed.number)) {
    return { ok: false, error: 'invalid_number' }
  }
  return {
    ok: true,
    value: { number: parsed.number, country: parsed.country },
    international: parsed.formatInternational(),
    national: parsed.formatNational(),
    uri: parsed.getURI(),
  }
}

/**
 * A wire value the renderer can show: exactly `{number, country}`, with an
 * E.164 `number` that is valid and whose region is `country`, or, with
 * `nonGeographic`, a valid non-geographic number and `country: null`.
 * Anything else (a string, a national number, a lowercase or wrong region,
 * a null country on a field without the option) is `undefined`.
 */
export function readPhone(value: unknown, options: PhoneOptions = {}): PhoneValue | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const record = value as Record<string, unknown>
  if (Object.keys(record).some((key) => key !== 'number' && key !== 'country')) {
    return undefined
  }
  if (typeof record.number !== 'string') {
    return undefined
  }
  if (record.country === null) {
    if (options.nonGeographic !== true || !NON_GEOGRAPHIC_E164.test(record.number)) {
      return undefined
    }
    const parsed = parsePhone(record.number, undefined, options)
    return parsed.ok && parsed.value.country === null ? parsed.value : undefined
  }
  if (!E164.test(record.number) || typeof record.country !== 'string' || !REGION.test(record.country)) {
    return undefined
  }
  const parsed = parsePhone(record.number)
  return parsed.ok && parsed.value.country === record.country ? parsed.value : undefined
}

/** `+380` for `UA`; `undefined` for a region without metadata. */
export function callingCode(region: string): string | undefined {
  return isRegion(region) ? `+${getCountryCallingCode(region)}` : undefined
}

/**
 * The number as shown next to a region picker: international form without
 * the calling code when it is `region`'s (`+380 44 123 4567` next to UA is
 * `44 123 4567`), else the full international form. Typed back with that
 * region as the default, it parses to the same number.
 */
export function localNumber(number: string, region?: string, options: PhoneOptions = {}): string {
  const parsed = parsePhone(number, undefined, options)
  if (!parsed.ok) {
    return number
  }
  const code = region === undefined ? undefined : callingCode(region)
  return code !== undefined && parsed.international.startsWith(`${code} `) ? parsed.international.slice(code.length + 1) : parsed.international
}

/** A phone wire value in international form (`+800 1234 5678`); the E.164 number when it does not parse. */
export function internationalNumber(value: PhoneValue): string {
  const parsed = parsePhone(value.number, undefined, { nonGeographic: value.country === null })
  return parsed.ok ? parsed.international : value.number
}
