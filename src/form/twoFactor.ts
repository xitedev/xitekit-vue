import { encode } from 'uqr'
import type { Form } from '../spec'

/** D76 settings actions, in the order their buttons show. */
export type TwoFactorAction = 'enable' | 'regenerate' | 'disable'

export interface TwoFactorView {
  status: 'disabled' | 'enabled'
  actions: TwoFactorAction[]
  recoveryCodesLeft?: number
  /** `recovery_low`: 3 or fewer unused codes. */
  low: boolean
}

export type TwoFactorAnswer =
  | { type: 'setup'; secret: string; otpauthUri: string }
  | { type: 'codes'; codes: string[] }
  | { type: 'disabled' }

const ACTIONS: readonly TwoFactorAction[] = ['enable', 'regenerate', 'disable']
const LOW_CODES = 3

/** Path of each action under the form's endpoint (`regenerate` posts to `/recovery-codes`). */
export const TWO_FACTOR_PATHS: Readonly<Record<TwoFactorAction | 'confirm', string>> = {
  enable: 'enable',
  confirm: 'confirm',
  regenerate: 'recovery-codes',
  disable: 'disable',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The `twoFactor` state of a `profile.twofactor` form, or undefined when it
 * is missing or malformed. Actions the status does not allow (`enable` while
 * enabled, `disable`/`regenerate` while disabled) are dropped: the server
 * refuses them anyway, and a button that can only fail is noise.
 */
export function twoFactorView(form: Form): TwoFactorView | undefined {
  const state: unknown = (form as { twoFactor?: unknown }).twoFactor
  if (!isRecord(state) || (state.status !== 'disabled' && state.status !== 'enabled') || !Array.isArray(state.actions)) {
    return undefined
  }
  const status = state.status
  const listed = new Set(state.actions.filter((action): action is TwoFactorAction => ACTIONS.includes(action as TwoFactorAction)))
  const actions = ACTIONS.filter((action) => listed.has(action) && (action === 'enable') === (status === 'disabled'))
  const left = state.recoveryCodesLeft
  const recoveryCodesLeft = status === 'enabled' && typeof left === 'number' && Number.isSafeInteger(left) && left >= 0 ? left : undefined
  return { status, actions, recoveryCodesLeft, low: recoveryCodesLeft !== undefined && recoveryCodesLeft <= LOW_CODES }
}

const OTPAUTH_PARAMS = new Map<string, RegExp | null>([
  ['secret', null],
  ['issuer', null],
  ['algorithm', /^(SHA1|SHA256|SHA512)$/],
  ['digits', /^(6|8)$/],
  ['period', /^30$/],
])
// Unpadded base32 lengths modulo 8 that encode whole bytes.
const BASE32_TAILS = new Set([0, 2, 4, 5, 7])
const SECRET = /^[A-Z2-7]{32,128}$/
const OTPAUTH = /^otpauth:\/\/totp\/[^\s?#/]+\?[^\s#]*$/
// Shown as escaped text: any printable code without spaces at the ends or control characters.
const RECOVERY_CODE = /^[^\s\p{C}](?:[^\p{C}]*[^\s\p{C}])?$/u

function decoded(text: string): string | undefined {
  try {
    return decodeURIComponent(text)
  } catch {
    return undefined
  }
}

/**
 * D76 `twoFactorSetup` checks: whole unpadded base32 secret, a `totp` URI
 * whose parameters (names and values percent-decoded, names compared
 * case-insensitively) are only `secret` (once, equal to `secret`),
 * `issuer`, `algorithm`, `digits` and `period` with their allowed values,
 * each at most once. Anything else (an `image` parameter, a second secret,
 * a mismatch) means no QR code.
 */
export function isSafeSetup(secret: unknown, otpauthUri: unknown): boolean {
  if (typeof secret !== 'string' || typeof otpauthUri !== 'string' || !SECRET.test(secret) || !BASE32_TAILS.has(secret.length % 8)) {
    return false
  }
  if (otpauthUri.length > 2048 || !OTPAUTH.test(otpauthUri)) {
    return false
  }
  const seen = new Map<string, string>()
  for (const pair of otpauthUri.slice(otpauthUri.indexOf('?') + 1).split('&')) {
    if (pair === '') {
      continue
    }
    const at = pair.indexOf('=')
    const name = decoded(at < 0 ? pair : pair.slice(0, at))?.toLowerCase()
    const value = decoded(at < 0 ? '' : pair.slice(at + 1))
    if (name === undefined || value === undefined || !OTPAUTH_PARAMS.has(name) || seen.has(name)) {
      return false
    }
    const allowed = OTPAUTH_PARAMS.get(name)
    if (allowed && !allowed.test(value)) {
      return false
    }
    seen.set(name, value)
  }
  return seen.get('secret') === secret
}

/**
 * Reads a `twoFactorResponse`: exactly one of `setup`, `recoveryCodes` or
 * `status: "disabled"`, closed objects. A setup that fails `isSafeSetup` is
 * refused (an error, no QR code). Recovery codes are taken when there are 1
 * to 16 strings of at most 64 printable characters: the server has already
 * replaced the old set, so the format and entropy rules it alone must keep
 * (`check:schema`: 8 to 16, unique, letters and digits) do not hide codes
 * the user needs. They are shown as escaped text.
 */
export function readTwoFactorAnswer(body: unknown): TwoFactorAnswer | undefined {
  if (!isRecord(body)) {
    return undefined
  }
  // D115: unknown keys are ignored, but the answer is exactly one of its known variants.
  if (['setup', 'recoveryCodes', 'status'].filter((key) => key in body).length !== 1) {
    return undefined
  }
  if (isRecord(body.setup)) {
    const setup = body.setup
    if (!isSafeSetup(setup.secret, setup.otpauthUri)) {
      return undefined
    }
    return { type: 'setup', secret: setup.secret as string, otpauthUri: setup.otpauthUri as string }
  }
  if (Array.isArray(body.recoveryCodes)) {
    const codes = body.recoveryCodes
    if (codes.length < 1 || codes.length > 16 || !codes.every((code) => typeof code === 'string' && code.length <= 64 && RECOVERY_CODE.test(code))) {
      return undefined
    }
    return { type: 'codes', codes: [...codes] as string[] }
  }
  if (body.status === 'disabled') {
    return { type: 'disabled' }
  }
  return undefined
}

/** Digits of the codes the app will show: `digits` of a checked setup URI (6 or 8), else 6. */
export function otpDigits(otpauthUri: string): number {
  for (const pair of otpauthUri.slice(otpauthUri.indexOf('?') + 1).split('&')) {
    const at = pair.indexOf('=')
    if (at > 0 && decoded(pair.slice(0, at))?.toLowerCase() === 'digits') {
      return decoded(pair.slice(at + 1)) === '8' ? 8 : 6
    }
  }
  return 6
}

/** The setup key in groups of four for manual entry (`ABCD EFGH …`). */
export function groupSecret(secret: string): string {
  return secret.replace(/(.{4})(?=.)/g, '$1 ')
}

/**
 * The QR code of `text` as SVG path data (one `M x y h1 v1 h-1 z` square per
 * dark module), drawn locally: no network, image URL or `data:` source.
 */
export function qrPath(text: string): { size: number; path: string } {
  const { size, data } = encode(text, { ecc: 'M', border: 2 })
  const parts: string[] = []
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) {
        parts.push(`M${x} ${y}h1v1h-1z`)
      }
    })
  })
  return { size, path: parts.join('') }
}

/** The plain-text file a user downloads: one code per line. */
export function recoveryCodesText(codes: readonly string[]): string {
  return `${codes.join('\n')}\n`
}
