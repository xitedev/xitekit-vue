import { describe, expect, it } from 'vitest'
import { safeEndpoint, safeHref, safeRedirect, SPEC_ENDPOINT_PATTERN, SPEC_HREF_PATTERN } from '../src/security/href.ts'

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

  // The spec pattern only checks the start of the value: whitespace,
  // backslashes and unparsable URLs behind a valid prefix are refused here.
  it.each(['/\t/evil.example', '/\n/evil.example', '/admin ', '/a\\b', 'https://', 'https://exa mple.example'])(
    'refuses %j although the spec pattern accepts it',
    (href) => {
      expect(SPEC_HREF_PATTERN.test(href)).toBe(true)
      expect(safeHref(href)).toBeUndefined()
    },
  )
})

describe('safeRedirect', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/items?page=2#top', '/admin/items?page=2#top'],
    ['?q=1', '?q=1'],
    ['#section', '#section'],
    ['https://app.example/admin?x=1#y', '/admin?x=1#y'],
    ['/login?next=%2Fadmin%2Fitems', '/login?next=%2Fadmin%2Fitems'],
    ['/admin#a%2Fb', '/admin#a%2Fb'],
    // Whitespace is refused in the path only: a query or fragment keeps it.
    ['/search?q=a b', '/search?q=a b'],
    ['/a%20b', '/a%20b'],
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
    '/a/%2e%2e//evil.example',
    '/%2e%2e//evil.example',
    '/%2f%2fevil.example',
    '/%2F%2Fevil.example?x=1',
    '/a%5cb',
    '/a/%2E%2E/admin',
    '/a/%252e%252e/admin',
    '/a/%25252Fadmin',
    '/a%0a',
    'https://app.example/%2f%2fevil.example',
    'https://app.example/a/%252e%252e/admin',
    'mailto:help@example.com',
    'tel:+15550100',
    '/a b',
    '/ /evil.example',
    '/admin /x?y=1',
    '/a\u00a0b',
    '/a\u2028b',
    '/a\u3000b',
    'https://app.example/a b',
  ])('rejects %j', (href) => {
    expect(safeRedirect(href, ORIGIN)).toBeUndefined()
  })

  it('rejects everything without a usable origin', () => {
    expect(safeRedirect('/admin', undefined)).toBeUndefined()
    expect(safeRedirect('/admin', 'null')).toBeUndefined()
    expect(safeRedirect('/admin', 'file:///tmp')).toBeUndefined()
  })
})

describe('safeEndpoint', () => {
  it.each(['/_xk/auth/login', '/_xk/form/admin.items.edit-form', '/_xk/form/a%20b', '/_xk/form/a%25b', '/_xk/form/x/12', '/_xk/form/café', '/'])('accepts %j', (endpoint) => {
    expect(safeEndpoint(endpoint)).toBe(endpoint)
  })

  it.each([
    '//evil.example/collect',
    '/\\evil.example',
    'https://x.example/a',
    'javascript:x',
    '/a\tb',
    '/a\\tb',
    '/a b',
    '/a\u00a0b',
    '/a\u0000b',
    '/a\u007fb',
    '/./' + '/evil.example/collect',
    '/a/../' + '/evil.example',
    '/_xk/form//12',
    '/_xk/form/',
    '/_xk/./form',
    '/_xk/form/..',
    '/_xk/form/%2e%2e',
    '/_xk/form/%2E',
    '/_xk/form/.%2e/x',
    '/_xk/form/a%2fb',
    '/_xk/form/a%2Fb',
    '/_xk/form/a%5cb',
    '/_xk/form/a%5Cb',
    '/_xk/form/a%252e%252e',
    '/_xk/form/a%25252Fb',
    '/_xk/form/a%255cb',
    '/_xk/form/a%0ab',
    '/_xk/form/a%7Fb',
    '/%2f%2fevil.example',
    '/_xk/form?x=1',
    '/_xk/form#x',
    ' /_xk/form',
    '_xk/form',
    '',
  ])('rejects %j', (endpoint) => {
    expect(safeEndpoint(endpoint)).toBeUndefined()
  })

  it('rejects values the spec pattern accepts but a browser sends to another host', () => {
    for (const endpoint of ['//evil.example/collect', '/./' + '/evil.example']) {
      expect(SPEC_ENDPOINT_PATTERN.test(endpoint)).toBe(true)
      expect(safeEndpoint(endpoint)).toBeUndefined()
    }
  })

  it('rejects non-strings and overlong values', () => {
    expect(safeEndpoint(undefined)).toBeUndefined()
    expect(safeEndpoint(42)).toBeUndefined()
    expect(safeEndpoint(`/${'a'.repeat(2048)}`)).toBeUndefined()
  })
})
