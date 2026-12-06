import { describe, expect, it } from 'vitest'
import { callingCode, isRegion, localNumber, parsePhone, readPhone } from '../src/form/phone.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'

interface Vector {
  op: 'parse'
  note?: string
  input: { text: string; country?: string }
  expected?: { value: { number: string; country: string }; international: string; national: string; uri: string }
  error?: string
}

const parseCase = fixture<{ data: { libphonenumber: string }; vectors: Vector[] }>('phone/parse/case.json')

describe('phone codec (spec phone/parse vectors)', () => {
  it('uses the libphonenumber-js version the vectors were produced with', async () => {
    const { readFileSync } = await import('node:fs')
    const version = (JSON.parse(readFileSync('node_modules/libphonenumber-js/package.json', 'utf8')) as { version: string }).version
    expect(version).toBe(parseCase.data.libphonenumber)
  })

  for (const vector of parseCase.vectors) {
    it(`${JSON.stringify(vector.input)}${vector.note ? ` (${vector.note})` : ''}`, () => {
      const result = parsePhone(vector.input.text, vector.input.country)
      if (vector.expected) {
        expect(result).toEqual({ ok: true, ...vector.expected })
      } else {
        expect(result).toEqual({ ok: false, error: vector.error })
      }
    })
  }
})

describe('phone wire values', () => {
  it('reads the valid fixtures', () => {
    for (const [path, value] of fixtureDir('phone/valid')) {
      expect(readPhone(value), path).toEqual(value)
    }
  })

  it('refuses the invalid fixtures', () => {
    for (const [path, value] of fixtureDir<unknown>('phone/invalid')) {
      expect(readPhone(value), path).toBeUndefined()
    }
  })

  it('refuses a region that is not the region of the number, and extra keys', () => {
    expect(readPhone({ number: '+380501234567', country: 'US' })).toBeUndefined()
    expect(readPhone({ number: '+380501234567', country: 'UA', label: 'x' })).toBeUndefined()
    expect(readPhone(null)).toBeUndefined()
  })

  it('knows regions and their calling codes', () => {
    expect(isRegion('UA')).toBe(true)
    expect(isRegion('ua')).toBe(false)
    expect(isRegion('ZZ')).toBe(false)
    expect(callingCode('UA')).toBe('+380')
    expect(callingCode('XX')).toBeUndefined()
  })
})

describe('localNumber', () => {
  it('drops the calling code of the shown region only, and parses back to the same number', () => {
    expect(localNumber('+380501234567', 'UA')).toBe('50 123 4567')
    expect(localNumber('+48601234567', 'UA')).toBe('+48 601 234 567')
    expect(localNumber('+380501234567')).toBe('+380 50 123 4567')
    // US and CA share +1: the number keeps its own region when typed back.
    const canadian = localNumber('+16045550123', 'US')
    expect(canadian).toBe('604 555 0123')
    expect(parsePhone(canadian, 'US')).toMatchObject({ ok: true, value: { number: '+16045550123', country: 'CA' } })
    expect(parsePhone(localNumber('+380501234567', 'UA'), 'UA')).toMatchObject({ ok: true, value: { number: '+380501234567' } })
  })
})
