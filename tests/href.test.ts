import { describe, expect, it } from 'vitest'
import { safeHref, safeRedirect, SPEC_HREF_PATTERN } from '../src/security/href.ts'

const ORIGIN = 'https://app.example'

// Hostile values every helper must reject, including whitespace and control
// characters that browsers strip before parsing a URL.
const hostile = [
  '//evil.example',
  '//evil.example/path',
  '/\\evil.example',
  '\\\\evil.example',
  '/\t/evil.example',
  '/\n/evil.example',
  'javascript:alert(1)',
  'JavaScript:alert(1)',
  ' javascript:alert(1)',
  '\tjavascript:alert(1)',
  '\u0000javascript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:msgbox(1)',
  ' /admin',
  '/admin ',
  '\u001f/admin',
  'https:\\\\evil.example',
  'https:evil.example',
  'evil.example/path',
  '',
]

describe('safeHref', () => {
  it.each(['/admin', '/admin/items?page=2#top', '?q=1', '#section', 'https://other.example/x', 'http://other.example', 'mailto:help@example.com', 'tel:+15550100'])(
    'accepts %j',
    (href) => {
      expect(safeHref(href)).toBe(href)
    },
  )

  it.each(hostile)('rejects %j', (href) => {
    expect(safeHref(href)).toBeUndefined()
  })

  it('rejects non-strings and overlong values', () => {
    expect(safeHref(undefined)).toBeUndefined()
    expect(safeHref(42)).toBeUndefined()
    expect(safeHref(`/${'a'.repeat(2048)}`)).toBeUndefined()
  })

  it('never accepts what the spec pattern rejects', () => {
    for (const href of hostile) {
      if (!SPEC_HREF_PATTERN.test(href)) {
        expect(safeHref(href)).toBeUndefined()
      }
    }
  })
})

describe('safeRedirect', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/items?page=2#top', '/admin/items?page=2#top'],
    ['?q=1', '?q=1'],
    ['#section', '#section'],
    ['https://app.example/admin?x=1#y', '/admin?x=1#y'],
  ])('follows %j as %j', (href, target) => {
    expect(safeRedirect(href, ORIGIN)).toBe(target)
  })

  it.each([
    ...hostile,
    'https://other.example/x',
    'http://app.example/admin',
    'https://app.example.evil.example/x',
    'https://app.example@evil.example/x',
    'https://app.example/.//evil.example',
    '/.//evil.example',
    'mailto:help@example.com',
    'tel:+15550100',
  ])('rejects %j', (href) => {
    expect(safeRedirect(href, ORIGIN)).toBeUndefined()
  })

  it('rejects everything without a usable origin', () => {
    expect(safeRedirect('/admin', undefined)).toBeUndefined()
    expect(safeRedirect('/admin', 'null')).toBeUndefined()
    expect(safeRedirect('/admin', 'file:///tmp')).toBeUndefined()
  })
})
