import { describe, expect, it } from 'vitest'
import {
  buildPageObject,
  htmlRequestPath,
  lookupPage,
  pathOf,
  serializeInertiaPage,
} from '../playground/vue-mock/inertia-mock-host.ts'

describe('inertia mock host', () => {
  it('resolves the known hello path', () => {
    expect(pathOf('/?x=1')).toBe('/')
    expect(lookupPage('/')).toEqual({
      component: 'Hello',
      props: { title: 'Hello xitekit' },
    })
    expect(buildPageObject('/')).toMatchObject({
      component: 'Hello',
      url: '/',
    })
  })

  it('returns nothing for an unknown path', () => {
    expect(lookupPage('/missing')).toBeUndefined()
    expect(buildPageObject('/missing')).toBeUndefined()
  })

  it('escapes < so the page script cannot close itself', () => {
    const encoded = serializeInertiaPage({
      component: 'Hello',
      props: { title: '</script><img>' },
      url: '/',
      version: 'dev',
      encryptHistory: false,
      clearHistory: false,
    })
    expect(encoded).not.toContain('</script>')
    expect(encoded).toContain('\\u003c/script>')
    expect(encoded).toContain('\\u003cimg>')
  })

  it('maps index.html transforms to /', () => {
    expect(htmlRequestPath({ path: '/index.html' })).toBe('/')
    expect(htmlRequestPath({ path: '/index.html', originalUrl: '/missing' })).toBe('/missing')
  })
})
