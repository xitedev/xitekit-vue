import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Right-to-left layouts (roadmap P4.1): the renderer uses logical classes
 * (`ms-`, `pe-`, `start-`, `text-start`), so `dir="rtl"` mirrors it without
 * per-locale CSS, and back or forward arrows flip with `rtl:-scale-x-100`.
 */
const SRC = join(__dirname, '..', 'src')

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      return sources(path)
    }
    return /\.(ts|vue)$/.test(entry) && !path.endsWith(join('icons', 'lucide.ts')) ? [path] : []
  })
}

const files = sources().map((path) => ({ path: relative(SRC, path).split('\\').join('/'), text: readFileSync(path, 'utf8') }))
const PHYSICAL = /(?<![\w-])(?:-?(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr)-[\w[.]|(?:text|float|clear)-(?:left|right)\b|rounded-(?:l|r|tl|tr|bl|br)(?:-|\b)|border-(?:l|r)(?:-|\b))/

describe('right-to-left', () => {
  it('uses logical classes only (ms/me, ps/pe, start/end, text-start/end)', () => {
    const found = files.flatMap(({ path, text }) =>
      text
        .split('\n')
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => !/^\s*(?:\/\/|\*)/.test(line) && PHYSICAL.test(line))
        .map(({ index, line }) => `${path}:${index + 1}: ${line.trim().slice(0, 120)}`),
    )
    expect(found).toEqual([])
  })

  it('flips back and forward arrows in right-to-left layouts', () => {
    const arrows = files.flatMap(({ path, text }) =>
      [...text.matchAll(/i-lucide-(?:arrow|chevron)-(?:left|right)'?"?[^\n]*(?:\n[^\n]*){0,6}/g)]
        // On the icon itself, or on a button's icon (`rtl:[&_svg]:-scale-x-100`).
        .filter((match) => !/rtl:(?:\[&_svg\]:)?-scale-x-100/.test(match[0]))
        .map((match) => `${path}: ${match[0].split('\n')[0]!.trim()}`),
    )
    // A row link's default icon is a command icon token passed to Nuxt UI; it stays as the server's icons do.
    expect(arrows.filter((line) => !line.includes('RowCommands.vue'))).toEqual([])
  })
})
