import { describe, expect, it } from 'vitest'
import { callingCode, isRegion, localNumber, parsePhone, readPhone } from '../src/form/phone.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'

interface Vector {
  op: 'parse'
  note?: string
  input: { text: string; country?: string; nonGeographic?: boolean }
  expected?: { value: { number: string; country: string | null }; international: string; national: string; uri: string }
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
      const result = parsePhone(vector.input.text, vector.input.country, { nonGeographic: vector.input.nonGeographic })
      if (vector.expected) {
        expect(result).toEqual({ ok: true, ...vector.expected })
      } else {
        expect(result).toEqual({ ok: false, error: vector.error })
      }
    })
  }
})

describe('phone wire values', () => {
  it('reads the valid fixtures; non-geographic ones only on a field with nonGeographic (D114)', () => {
    for (const [path, value] of fixtureDir<{ country: string | null }>('phone/valid')) {
      expect(readPhone(value, { nonGeographic: true }), path).toEqual(value)
      expect(readPhone(value), path).toEqual(value.country === null ? undefined : value)
    }
    expect(fixtureDir('phone/valid').filter(([path]) => path.includes('non-geographic')).length).toBe(9)
  })

  it('refuses the invalid fixtures, with or without nonGeographic', () => {
    for (const [path, value] of fixtureDir<unknown>('phone/invalid')) {
      expect(readPhone(value), path).toBeUndefined()
      expect(readPhone(value, { nonGeographic: true }), path).toBeUndefined()
    }
  })

  it('refuses a non-geographic number that libphonenumber does not consider valid', () => {
    expect(readPhone({ number: '+8821234567890', country: null }, { nonGeographic: true })).toBeUndefined()
    expect(readPhone({ number: '+380501234567', country: null }, { nonGeographic: true })).toBeUndefined()
  })

  it('refuses a region that is not the region of the number, and drops unknown keys (D115)', () => {
    expect(readPhone({ number: '+380501234567', country: 'US' })).toBeUndefined()
    expect(readPhone({ number: '+380501234567', country: 'UA', label: 'x' })).toEqual({ number: '+380501234567', country: 'UA' })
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

  it('shows a non-geographic number in full international form next to any region (D114)', () => {
    const shown = localNumber('+80012345678', 'UA', { nonGeographic: true })
    expect(shown).toBe('+800 1234 5678')
    expect(parsePhone(shown, 'UA', { nonGeographic: true })).toMatchObject({ ok: true, value: { number: '+80012345678', country: null } })
  })
})

describe('non-geographic phone cells (D114)', () => {
  it('show the international form and link the number, with no region', async () => {
    const { cellView } = await import('../src/index.ts')
    const column = { type: 'text', name: 'phone', format: 'phone', formatOptions: { asLink: true } } as never
    const view = cellView(column, { v: { number: '+80012345678', country: null } } as never, 'en', { yes: 'Yes', no: 'No' })
    expect(view.text).toBe('+800 1234 5678')
    expect(view.href).toBe('tel:+80012345678')
  })
})

describe('non-geographic reveals and cell shapes (D114)', () => {
  it('reads a revealed non-geographic value and shows it in international form', async () => {
    const { readRevealResponse, revealedText } = await import('../src/table/protocol.ts')
    const value = { number: '+80012345678', country: null }
    expect(readRevealResponse({ value })).toEqual({ value })
    expect(revealedText({ name: 'phone' }, value, 'en', { yes: 'Yes', no: 'No' })).toBe('+800 1234 5678')
    expect(revealedText({ name: 'phone' }, { number: '+380501234567', country: 'UA' }, 'en', { yes: 'Yes', no: 'No' })).toBe('+380 50 123 4567')
    expect(readRevealResponse({ value: { number: '+380501234567', country: null } })).toBeUndefined()
    expect(readRevealResponse({ value: { number: '+80012345678', country: 'UA' } })).toBeUndefined()
    expect(readRevealResponse({ value: { number: '+80012345678', country: '001' } })).toBeUndefined()
  })

  it('never links a phone cell whose country does not match its calling code', async () => {
    const { cellView } = await import('../src/index.ts')
    const column = { type: 'text', name: 'phone', format: 'phone', formatOptions: { asLink: true } } as never
    for (const v of [{ number: '+380501234567', country: null }, { number: '+80012345678', country: 'UA' }]) {
      expect(cellView(column, { v } as never, 'en', { yes: 'Yes', no: 'No' }).href, JSON.stringify(v)).toBeUndefined()
    }
  })

  it('never shows a non-geographic number without its calling code', () => {
    for (const [path, value] of fixtureDir<{ number: string; country: null }>('phone/valid').filter(([path]) => path.includes('non-geographic'))) {
      const code = value.number.slice(0, 4)
      for (const region of [undefined, 'UA', 'US']) {
        expect(localNumber(value.number, region, { nonGeographic: true }).startsWith(`${code} `), `${path} ${region}`).toBe(true)
      }
    }
  })
})
