import { describe, expect, it } from 'vitest'
import { createXitekit, version } from '../src/index.ts'

describe('library smoke', () => {
  it('exports version 0.0.0', () => {
    expect(version).toBe('0.0.0')
  })

  it('createXitekit returns the package version', () => {
    expect(createXitekit()).toEqual({ version: '0.0.0' })
  })
})
