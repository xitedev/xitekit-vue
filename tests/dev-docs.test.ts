// D248 item 3: the renderer's docs index (docs.json) splits pages as the spec's vectors say, and
// the index built from docs/ has the shape a backend's development MCP server reads.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { buildDocsIndex, devDocsPage } from '../scripts/lib/dev-docs.mjs'

interface PageVector {
  input: { page: string; markdown: string; fallbackTitle: string }
  expected: unknown
  note?: string
}

const vectors = (
  JSON.parse(
    readFileSync(new URL('../vendor/xitekit-spec/fixtures/dev-docs/page/case.json', import.meta.url), 'utf8'),
  ) as { vectors: PageVector[] }
).vectors

describe('devDocsPage', () => {
  it('has vectors to check', () => {
    expect(vectors.length).toBeGreaterThanOrEqual(3)
  })
  for (const [index, vector] of vectors.entries()) {
    it(`vector ${index}: ${vector.note ?? ''}`, () => {
      const { page, markdown, fallbackTitle } = vector.input
      expect(devDocsPage(page, markdown, fallbackTitle)).toEqual(vector.expected)
    })
  }
})

describe('docs.json', () => {
  it('indexes every docs page under renderer/ with the package version', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string
      xitekit: { spec: string }
    }
    const index = await buildDocsIndex(fileURLToPath(new URL('../docs', import.meta.url)), pkg.version)
    expect(index.source).toBe('renderer')
    expect(index.version).toBe(pkg.version)
    const ids = index.pages.map((page) => page.page)
    expect(ids).toContain('renderer/guide/installation')
    expect(ids).not.toContain('renderer/backlog')
    expect(new Set(ids).size).toBe(ids.length)
    for (const page of index.pages) {
      expect(page.page).toMatch(/^renderer\/[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/)
      expect(page.sections.length).toBeGreaterThan(0)
      for (const section of page.sections) {
        expect([1, 2, 3]).toContain(section.depth)
        expect(section.heading.length).toBeGreaterThan(0)
      }
    }
    const spec = readFileSync(new URL('../vendor/xitekit-spec/SPEC_VERSION', import.meta.url), 'utf8').trim()
    expect(pkg.xitekit.spec).toBe(spec)
  })
})
