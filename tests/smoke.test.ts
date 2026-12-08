import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createXitekit, version } from '../src/index.ts'

describe('library smoke', () => {
  it('exports the package.json version', () => {
    expect(version).toBe(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)
  })

  it('createXitekit returns a Vue plugin with the package version', () => {
    const xitekit = createXitekit()
    expect(xitekit.version).toBe(version)
    expect(xitekit.install).toBeTypeOf('function')
    expect(xitekit.resolve).toBeTypeOf('function')
  })
})
