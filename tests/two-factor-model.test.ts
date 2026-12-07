import { describe, expect, it } from 'vitest'
import type { Form } from '../src/index.ts'
import { groupSecret, qrPath, readTwoFactorAnswer, recoveryCodesText, twoFactorView } from '../src/form/twoFactor.ts'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'

describe('twoFactorResponse (D76)', () => {
  it.each(fixtureDir<unknown>('auth/defs/twoFactorResponse/valid'))('reads %s', (_path, body) => {
    expect(readTwoFactorAnswer(body)).toBeDefined()
  })

  // Recovery codes the server already issued are shown even when they break
  // its own format rules (`check:schema`): hiding them would lock the user out.
  const shownAnyway = ['digits-only', 'low-entropy', 'repeated-character', 'short', 'duplicate', 'normalized-duplicate', 'too-few'].map((name) => `recovery-code${name.includes('dupl') || name === 'too-few' ? 's' : ''}-${name}.json`)
  it.each(shownAnyway)('shows the codes of %s', (name) => {
    expect(readTwoFactorAnswer(fixture(`auth/defs/twoFactorResponse/invalid/${name}`))?.type).toBe('codes')
  })

  it.each(refusedFixtureDir<unknown>('auth/defs/twoFactorResponse/invalid').filter(([path]) => !shownAnyway.some((name) => path.endsWith(name))))(
    'refuses %s',
    (_path, body) => {
      expect(readTwoFactorAnswer(body)).toBeUndefined()
    },
  )

  it('reads the answers by type', () => {
    expect(readTwoFactorAnswer({ status: 'disabled' })).toEqual({ type: 'disabled' })
    expect(readTwoFactorAnswer({ recoveryCodes: ['k7m2q-x9p4t'] })).toEqual({ type: 'codes', codes: ['k7m2q-x9p4t'] })
    expect(readTwoFactorAnswer({ recoveryCodes: ['a\u0000b'] })).toBeUndefined()
    expect(readTwoFactorAnswer({ recoveryCodes: [' padded'] })).toBeUndefined()
    expect(readTwoFactorAnswer({ recoveryCodes: ['x'.repeat(65)] })).toBeUndefined()
    expect(readTwoFactorAnswer({ recoveryCodes: [] })).toBeUndefined()
    expect(readTwoFactorAnswer(null)).toBeUndefined()
  })
})

describe('twoFactor state (D76)', () => {
  it('lists the actions the status allows, in button order', () => {
    const enabled = twoFactorView(fixture<Form>('auth/valid/profile-twofactor-enabled.json'))
    expect(enabled).toEqual({ status: 'enabled', actions: ['regenerate', 'disable'], recoveryCodesLeft: 7, low: false })
    const disabled = twoFactorView(fixture<Form>('auth/valid/profile-twofactor-disabled.json'))
    expect(disabled?.actions).toEqual(['enable'])
    expect(disabled?.recoveryCodesLeft).toBeUndefined()
    const odd = { ...fixture<Form>('auth/valid/profile-twofactor-disabled.json'), twoFactor: { status: 'disabled', actions: ['disable', 'enable'], recoveryCodesLeft: 2 } } as unknown as Form
    expect(twoFactorView(odd)).toEqual({ status: 'disabled', actions: ['enable'], recoveryCodesLeft: undefined, low: false })
  })

  it('warns at 3 or fewer codes', () => {
    const base = fixture<Form>('auth/valid/profile-twofactor-enabled.json')
    expect(twoFactorView({ ...base, twoFactor: { status: 'enabled', actions: [], recoveryCodesLeft: 3 } } as unknown as Form)?.low).toBe(true)
  })

  it('has no view without a state', () => {
    expect(twoFactorView(fixture<Form>('auth/valid/twofactor.json'))).toBeUndefined()
  })
})

describe('two-factor helpers', () => {
  it('groups the setup key by four', () => {
    expect(groupSecret('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXPA')).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP A')
  })

  it('draws a QR code as square path data', () => {
    const { size, path } = qrPath('otpauth://totp/Example:user%40example.test?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP')
    expect(size).toBeGreaterThan(20)
    expect(path).toMatch(/^(M\d+ \d+h1v1h-1z)+$/)
  })

  it('writes one code per line', () => {
    expect(recoveryCodesText(['a', 'b'])).toBe('a\nb\n')
  })
})
