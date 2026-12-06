import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { canonicalNumberText } from '../number'

/**
 * Exact bridges between the wire's decimal strings (D68) and Nuxt UI's
 * `UInputNumber`, which works on binary floats. A value is shown in it only
 * when the float spells the same decimal back (`displayNumber`); what is sent
 * comes from the text the user typed whenever that text means the float the
 * input settled on (`exactNumberText`), so neither a long integer nor a
 * fraction is ever rounded on the way to the server.
 */

/** The grouping and decimal symbols of `locale` (`en`: `,` and `.`). */
export function numberSymbols(locale: string): { group: string; decimal: string } {
  let parts: Intl.NumberFormatPart[]
  try {
    parts = new Intl.NumberFormat(locale, { useGrouping: true }).formatToParts(12345.6)
  } catch {
    parts = new Intl.NumberFormat('en', { useGrouping: true }).formatToParts(12345.6)
  }
  return {
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
  }
}

const SPACES = /[\s\u00A0\u202F]/g

/**
 * The canonical decimal text of a number typed in `locale` (`"1 249,5"` in
 * `uk` is `"1249.5"`), or `undefined` when it is not a plain number.
 */
export function localeNumberText(text: string, locale: string): string | undefined {
  const { group, decimal } = numberSymbols(locale)
  let plain = text.replace(SPACES, '').replace(/^[\u2212\u2012\u2013]/, '-')
  if (group.replace(SPACES, '') !== '') {
    plain = plain.split(group).join('')
  }
  if (decimal !== '.') {
    if (plain.includes('.')) {
      return undefined
    }
    plain = plain.replace(decimal, '.')
  }
  return /^-?[0-9]*\.?[0-9]*$/.test(plain) ? canonicalNumberText(plain) : undefined
}

/** Digits after the decimal symbol in text typed in `locale`. */
export function typedFractionDigits(text: string, locale: string): number {
  const { decimal } = numberSymbols(locale)
  const index = text.indexOf(decimal)
  return index === -1 ? 0 : text.slice(index + decimal.length).replace(/[^0-9]/g, '').length
}

/**
 * The float to show for a wire value: `null` when empty, a number when it
 * spells the value back exactly, `undefined` when it cannot (a long integer,
 * too many digits, not a number): the field then stays a plain text input.
 */
export function displayNumber(value: unknown, maxFraction = 10): number | null | undefined {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : undefined) : typeof value === 'string' ? value : undefined
  const canonical = text === undefined ? undefined : canonicalNumberText(text)
  if (canonical === undefined) {
    return undefined
  }
  // More decimals than the input shows would be rounded away on the next blur.
  if ((canonical.split('.')[1] ?? '').length > maxFraction) {
    return undefined
  }
  const float = Number(canonical)
  return canonicalNumberText(String(float)) === canonical ? float : undefined
}

/**
 * `displayNumber` of a field's value, decided again only while the field
 * (element `id`) does not have focus: the input is never swapped between
 * the number and the text input under the user's fingers.
 */
export function useShownNumber(value: () => unknown, maxFraction: () => number, id: () => string): Ref<number | null | undefined> {
  const shown = ref<number | null | undefined>(displayNumber(value(), maxFraction()))
  function update(): void {
    if (typeof document === 'undefined' || document.activeElement?.id !== id()) {
      shown.value = displayNumber(value(), maxFraction())
    }
  }
  watch([value, maxFraction], update)
  function onFocusOut(event: FocusEvent): void {
    if (event.target instanceof HTMLElement && event.target.id === id()) {
      setTimeout(update)
    }
  }
  onMounted(() => document.addEventListener('focusout', onFocusOut))
  onBeforeUnmount(() => document.removeEventListener('focusout', onFocusOut))
  return shown
}

/**
 * The decimal text to send once the input settled on `float`: the typed text
 * when it means that float (it keeps every digit the user typed), else the
 * float's own shortest spelling (a stepper press, or digits the display
 * rounded away, which the user then sees). `null` when empty.
 */
export function exactNumberText(float: number | null | undefined, typed: string, locale: string): string | null {
  if (float === null || float === undefined || Number.isNaN(float)) {
    return null
  }
  const text = localeNumberText(typed, locale)
  if (text !== undefined && Number(text) === float) {
    return text
  }
  // Only a float short enough to be exact is spelled out; anything longer
  // would carry binary rounding to the server.
  const spelled = canonicalNumberText(String(float))
  return spelled !== undefined && spelled.replace(/^-|\./g, '').replace(/^0+/, '').length <= 15 ? spelled : null
}
