import { describe, expect, it } from 'vitest'
import {
  computedTarget,
  isSafeKey,
  notificationHref,
  safeEndpoint,
  safeHref,
  safeLocalHref,
  safeNavHref,
  safeRedirect,
  safeWidgetUrl,
  SPEC_ENDPOINT_PATTERN,
  SPEC_HREF_PATTERN,
  SPEC_LOCAL_HREF_PATTERN,
} from '../src/security/href.ts'
import { fixtureDir } from './helpers/fixtures.ts'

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
  '/a\u0085b',
  'https:\\\\evil.example',
  'https:evil.example',
  'evil.example/path',
  '',
]

// Path tricks that only a same-origin action URL must refuse.
const hostilePaths = [
  '/.//evil.example',
  '/a/%2e%2e//evil.example',
  '/%2e%2e//evil.example',
  '/%2f%2fevil.example',
  '/%2F%2Fevil.example?x=1',
  '/a%5cb',
  '/a/%2E%2E/admin',
  '/a/%252e%252e/admin',
  '/a/%25252Fadmin',
  '/a/%255Cadmin',
  '/a%0a',
  '/a b',
  '/ /evil.example',
  '/admin /x?y=1',
  '/a b',
  '/a b',
  '/a　b',
  '/a﻿b',
  '/a//b',
  '/a/./b',
  '/a/../b',
  '/..',
  '/café',
]

/** Strings of a spec defs fixture directory (`common/defs/<def>/<valid|invalid>`). */
function defs(path: string): [string, unknown][] {
  return fixtureDir<unknown>(path)
}

describe('safeHref (display links, spec href)', () => {
  it.each(['/admin', '/admin/items?page=2#top', '?q=1', '#section', 'https://other.example/x', 'http://other.example', 'mailto:help@example.com', 'tel:+15550100'])(
    'accepts %j',
    (href) => {
      expect(safeHref(href)).toBe(href)
    },
  )

  it.each(defs('common/defs/href/valid'))('accepts the spec fixture %s', (_path, href) => {
    expect(safeHref(href)).toBe(href)
  })

  it.each(defs('common/defs/href/invalid'))('rejects the spec fixture %s', (_path, href) => {
    expect(safeHref(href)).toBeUndefined()
  })

  it.each(hostile)('rejects %j', (href) => {
    expect(safeHref(href)).toBeUndefined()
  })

  it('rejects non-strings and overlong values', () => {
    expect(safeHref(undefined)).toBeUndefined()
    expect(safeHref(42)).toBeUndefined()
    expect(safeHref(`/${'a'.repeat(2048)}`)).toBeUndefined()
  })

  // The spec pattern only checks the start of the value: backslashes and
  // unparsable URLs behind a valid prefix are refused here.
  it.each(['/a\\b', 'https://', 'https://[x'])('refuses %j although the spec pattern accepts it', (href) => {
    expect(SPEC_HREF_PATTERN.test(href)).toBe(true)
    expect(safeHref(href)).toBeUndefined()
  })
})

describe('safeLocalHref (spec localHref) and safeRedirect', () => {
  it.each(['/', '/admin', '/admin/', '/admin/items?page=2#top', '/login?next=%2Fadmin%2Fitems', '/admin#a%2Fb', '/a%20b', '/search?q=a%20b', '/a/b.c'])(
    'accepts %j',
    (href) => {
      expect(safeLocalHref(href)).toBe(href)
      expect(safeRedirect(href)).toBe(href)
    },
  )

  it.each(defs('common/defs/localHref/valid'))('accepts the spec fixture %s', (_path, href) => {
    expect(safeLocalHref(href)).toBe(href)
  })

  it.each(defs('common/defs/localHref/invalid'))('rejects the spec fixture %s', (_path, href) => {
    expect(safeLocalHref(href)).toBeUndefined()
    expect(safeRedirect(href)).toBeUndefined()
  })

  it.each([
    ...hostile,
    ...hostilePaths,
    // Absolute URLs, also same-origin, and bare query or fragment references
    // are not a localHref (0.3.0-alpha.0).
    'https://app.example/admin',
    'http://app.example/admin',
    'https://app.example@evil.example/x',
    '?q=1',
    '#section',
    'mailto:help@example.com',
    'tel:+15550100',
    'admin',
  ])('rejects %j', (href) => {
    expect(safeLocalHref(href)).toBeUndefined()
    expect(safeRedirect(href)).toBeUndefined()
  })

  // The spec lets a double-encoded separator through ("consumers decode
  // once"); the renderer refuses it in the path, also an encoded control.
  it.each(['/a/%252e%252e/admin', '/a/%252Fb', '/a/%255cb', '/a%0ab', '/a%7fb'])(
    'refuses %j although the spec pattern accepts it',
    (href) => {
      expect(SPEC_LOCAL_HREF_PATTERN.test(href)).toBe(true)
      expect(safeLocalHref(href)).toBeUndefined()
    },
  )

  it('keeps encoded separators in the query and fragment', () => {
    expect(safeLocalHref('/login?next=%2F%2Fevil.example')).toBe('/login?next=%2F%2Fevil.example')
    expect(safeLocalHref('/x#%2e%2e')).toBe('/x#%2e%2e')
  })

  it('rejects non-strings and overlong values', () => {
    expect(safeLocalHref(undefined)).toBeUndefined()
    expect(safeLocalHref(['/admin'])).toBeUndefined()
    expect(safeLocalHref(`/${'a'.repeat(2048)}`)).toBeUndefined()
  })
})

describe('safeNavHref (auth links, D21)', () => {
  it.each(defs('common/defs/navHref/valid'))('accepts the spec fixture %s', (_path, href) => {
    expect(safeNavHref(href)).toBe(href)
  })

  it.each(defs('common/defs/navHref/invalid'))('rejects the spec fixture %s', (_path, href) => {
    expect(safeNavHref(href)).toBeUndefined()
  })

  it.each(['/forgot-password', '/register?plan=free', 'https://id.example/signup', 'https://id.example:8443/a?b=c#d'])('accepts %j', (href) => {
    expect(safeNavHref(href)).toBe(href)
  })

  it.each([
    ...hostile,
    ...hostilePaths,
    'http://id.example/signup',
    'HTTPS://id.example/signup',
    'https://user@id.example/signup',
    'https://user:pw@id.example/signup',
    'https://app.example@evil.example/signup',
    'https://id.example\\@evil.example',
    'https:///evil.example',
    'https://',
    'mailto:help@example.com',
    'tel:+15550100',
    '?register=1',
    '#register',
    'https://id.example/a\tb',
  ])('rejects %j', (href) => {
    expect(safeNavHref(href)).toBeUndefined()
  })
})

describe('notificationHref (notification url, D21)', () => {
  type Page = { items: { url?: unknown }[] }

  it('keeps the localHref of the valid notifications fixture', () => {
    for (const [, page] of fixtureDir<Page>('notifications/valid')) {
      for (const item of page.items) {
        expect(notificationHref(item)).toBe(typeof item.url === 'string' ? item.url : undefined)
      }
    }
  })

  it.each(fixtureDir<Page>('notifications/invalid').filter(([path]) => path.includes('/url-')))(
    'refuses the url of the spec fixture %s',
    (_path, page) => {
      for (const item of page.items) {
        expect(notificationHref(item)).toBeUndefined()
      }
    },
  )

  it.each([
    'https://app.example/inbox',
    'http://app.example/inbox',
    '//evil.example/x',
    '/\\evil.example',
    'javascript:alert(1)',
    'mailto:a@example.com',
    '?page=2',
    '#top',
    '/a/%2e%2e/admin',
    '/a/%2F/b',
    '/a\tb',
    '',
    42,
    null,
  ])('refuses %j', (url) => {
    expect(notificationHref({ id: 'n1', title: 'T', read: false, createdAt: '2026-12-04T00:00:00Z', url })).toBeUndefined()
  })

  it('accepts app paths with query and fragment, and has no target without url', () => {
    expect(notificationHref({ url: '/admin/exports/3?download=1#file' })).toBe('/admin/exports/3?download=1#file')
    expect(notificationHref({ id: 'n1' })).toBeUndefined()
    expect(notificationHref(null)).toBeUndefined()
    expect(notificationHref('/admin')).toBeUndefined()
  })
})

describe('safeEndpoint (spec endpoint)', () => {
  it.each(['/_xk/auth/login', '/_xk/form/admin.items.edit-form', '/_xk/form/x/12', '/_xk/table/a~b_c-d'])('accepts %j', (endpoint) => {
    expect(safeEndpoint(endpoint)).toBe(endpoint)
  })

  it.each(defs('common/defs/endpoint/valid'))('accepts the spec fixture %s', (_path, endpoint) => {
    expect(safeEndpoint(endpoint)).toBe(endpoint)
  })

  it.each(defs('common/defs/endpoint/invalid'))('rejects the spec fixture %s', (_path, endpoint) => {
    expect(safeEndpoint(endpoint)).toBeUndefined()
  })

  it.each([
    ...hostile,
    ...hostilePaths,
    '/',
    '/_xk/form/',
    '/_xk/form//12',
    '/_xk/./form',
    '/_xk/form/..',
    '/_xk/form/a%20b',
    '/_xk/form/a%25b',
    '/_xk/form/café',
    '/_xk/form?x=1',
    '/_xk/form#x',
    '_xk/form',
    'https://x.example/a',
  ])('rejects %j', (endpoint) => {
    expect(safeEndpoint(endpoint)).toBeUndefined()
  })

  it('is exactly the spec pattern (which no longer admits //host)', () => {
    expect(SPEC_ENDPOINT_PATTERN.test('//evil.example/collect')).toBe(false)
    expect(SPEC_ENDPOINT_PATTERN.test('/')).toBe(false)
  })

  it('rejects non-strings and overlong values', () => {
    expect(safeEndpoint(undefined)).toBeUndefined()
    expect(safeEndpoint(42)).toBeUndefined()
    expect(safeEndpoint(`/${'a'.repeat(2048)}`)).toBeUndefined()
  })
})

describe('safeWidgetUrl (lazy widget url)', () => {
  it.each(['/_xk/dashboard/admin.dashboard/widgets/top-products', '/_xk/w', '/_xk/0/a.b'])('accepts %j', (url) => {
    expect(safeWidgetUrl(url)).toBe(url)
  })

  it.each([
    ...hostile,
    ...hostilePaths,
    '/_xk',
    '/_xk/',
    '/admin/widgets/x',
    '/api/_xk/x',
    '/_XK/x',
    '/_xk/-x',
    '/_xk/_x',
    '/_xk/A',
    '/_xk/a/../../logout',
    '/_xk/a/%2e%2e/logout',
    '/_xk/a\\..\\..\\logout',
    '/_xk/a?x=1',
    '/_xk/a#x',
    '/_xk/a/',
    'https://app.example/_xk/a',
    '//app.example/_xk/a',
  ])('rejects %j', (url) => {
    expect(safeWidgetUrl(url)).toBeUndefined()
  })
})

describe('computed target URLs (D25)', () => {
  it('appends each parameter as one encoded segment with exactly one slash', () => {
    expect(computedTarget('/_xk/form/admin.items.edit-form', 12)).toBe('/_xk/form/admin.items.edit-form/12')
    expect(computedTarget('/_xk/form/x', 'a b')).toBe('/_xk/form/x/a%20b')
    expect(computedTarget('/_xk/form/x', 'ä')).toBe('/_xk/form/x/%C3%A4')
    expect(computedTarget('/_xk/table/t', 'buttons', 'archive')).toBe('/_xk/table/t/buttons/archive')
  })

  it.each(defs('common/defs/key/valid'))('accepts the spec key fixture %s', (_path, key) => {
    expect(isSafeKey(key)).toBe(true)
    expect(computedTarget('/_xk/form/x', key)).toBe(`/_xk/form/x/${encodeURIComponent(String(key))}`)
  })

  it.each(defs('common/defs/key/invalid'))('builds nothing from the spec key fixture %s', (_path, key) => {
    expect(isSafeKey(key)).toBe(false)
    expect(computedTarget('/_xk/form/x', key)).toBeUndefined()
  })

  it.each([
    ['/', 'evil.example'],
    ['/_xk/form/', 12],
    ['//evil.example', 12],
    ['/_xk/form/x', '.'],
    ['/_xk/form/x', '..'],
    ['/_xk/form/x', 'a/b'],
    ['/_xk/form/x', '..%2fadmin'],
    ['/_xk/form/x', 'a\\b'],
    ['/_xk/form/x', ''],
    ['/_xk/form/x', 'a'.repeat(192)],
    ['/_xk/form/x', '%2e%2e'],
    ['/_xk/form/x', '%2F'],
    ['/_xk/form/x', 1.5],
    ['/_xk/form/x', 2 ** 53],
    ['/_xk/form/x', null],
    ['/_xk/form/x', undefined],
    ['/_xk/form/x', { toString: () => 'x' }],
    [`/${'a'.repeat(2046)}`, 12],
  ])('builds nothing from %j + %j', (endpoint, key) => {
    expect(computedTarget(endpoint, key)).toBeUndefined()
  })
})
