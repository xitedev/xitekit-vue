/**
 * Figures typed by the user (D68): a number travels as a safe integer or a
 * canonical decimal string (`common.schema.json#/$defs/decimal`), built from
 * the typed text by string operations, never through a binary float.
 */

const NUMBER_TEXT = /^([+-]?)([0-9]*)(?:\.([0-9]*))?(?:[eE]([+-]?[0-9]{1,3}))?$/

/** At most this many digits are expanded from an exponent (`1e400` stays as typed). */
const MAX_DIGITS = 40

/**
 * The canonical text of a typed number: `"1.50"` is `"1.5"`, `".5"` is
 * `"0.5"`, `"1e5"` is `"100000"`, `"-0.0"` is `"0"`. `undefined` when the
 * text is not a plain number.
 */
export function canonicalNumberText(text: string): string | undefined {
  const match = NUMBER_TEXT.exec(text.trim())
  if (!match) {
    return undefined
  }
  const [, sign, whole = '', fraction = '', exponentText] = match
  if (whole === '' && fraction === '') {
    return undefined
  }
  const exponent = exponentText === undefined ? 0 : Number(exponentText)
  let digits = whole + fraction
  let point = whole.length + exponent
  if (point > MAX_DIGITS + digits.length || point < -MAX_DIGITS) {
    return undefined
  }
  if (point < 0) {
    digits = '0'.repeat(-point) + digits
    point = 0
  } else if (point > digits.length) {
    digits += '0'.repeat(point - digits.length)
  }
  const integer = digits.slice(0, point).replace(/^0+/, '') || '0'
  const decimals = digits.slice(point).replace(/0+$/, '')
  if (integer.length + decimals.length > MAX_DIGITS) {
    return undefined
  }
  const body = decimals === '' ? integer : `${integer}.${decimals}`
  return body === '0' || sign !== '-' ? body : `-${body}`
}

/**
 * The value of a number input: `null` when empty, a safe integer as a JSON
 * number, a fraction as its canonical decimal string, anything else (text
 * the user typed, an integer past 2^53) as the typed string, for the
 * server to refuse.
 */
export function numberInputValue(text: string): number | string | null {
  if (text.trim() === '') {
    return null
  }
  const canonical = canonicalNumberText(text)
  if (canonical === undefined) {
    return text
  }
  if (!canonical.includes('.')) {
    const value = Number(canonical)
    return Number.isSafeInteger(value) ? value : canonical
  }
  return canonical
}
