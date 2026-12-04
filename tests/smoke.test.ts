import { describe, expect, it } from 'vitest'
import { createXitekit, version } from '../src/index.ts'

describe('library smoke', () => {
  it('exports version 0.0.0', () => {
    expect(version).toBe('0.0.0')
  })

  it('createXitekit returns a Vue plugin with the package version', () => {
    const xitekit = createXitekit()
    expect(xitekit.version).toBe('0.0.0')
    expect(xitekit.install).toBeTypeOf('function')
    expect(xitekit.resolve).toBeTypeOf('function')
  })
})
