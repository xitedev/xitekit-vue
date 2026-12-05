// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { inlineNodes, inlinePlainText } from '../src/security/inline.ts'

describe('inline text (§8.2)', () => {
  it('reads <b>, <i> and <a href> as markup', () => {
    expect(inlineNodes('Plain & simple')).toEqual([{ text: 'Plain & simple' }])
    expect(inlineNodes('a <B>bold</B> <i>it</i> <a href="/docs" onclick="x()" target="_top">docs</a>')).toEqual([
      { text: 'a ' },
      { tag: 'b', children: [{ text: 'bold' }] },
      { text: ' ' },
      { tag: 'i', children: [{ text: 'it' }] },
      { text: ' ' },
      { tag: 'a', href: '/docs', children: [{ text: 'docs' }] },
    ])
    expect(inlineNodes("<a href='https://example.com/?a=1&amp;b=2'>x</a>")).toEqual([{ tag: 'a', href: 'https://example.com/?a=1&b=2', children: [{ text: 'x' }] }])
    expect(inlineNodes('<b>open')).toEqual([{ tag: 'b', children: [{ text: 'open' }] }])
    expect(inlineNodes(42)).toEqual([])
  })

  it.each(['javascript:alert(1)', 'jav&#x09;ascript:alert(1)', ' javascript:alert(1)', '//evil.example', '/\\evil.example', 'data:text/html,x', 'JaVaScRiPt:alert(1)'])('drops the unsafe href %s', (href) => {
    expect(inlineNodes(`<a href="${href}">x</a>`)).toEqual([{ tag: 'a', href: undefined, children: [{ text: 'x' }] }])
  })

  it('keeps any other < as text, so plain text survives', () => {
    expect(inlinePlainText('a<b')).toBe('a<b')
    expect(inlinePlainText('x <y> z')).toBe('x <y> z')
    expect(inlinePlainText('1 < 2 &lt;b&gt;')).toBe('1 < 2 <b>')
    expect(inlineNodes('<script>alert(1)</script><img src=x onerror=alert(1)>')).toEqual([{ text: '<script>alert(1)</script><img src=x onerror=alert(1)>' }])
    expect(inlineNodes('<strong>s</strong><br>')).toEqual([{ text: '<strong>s</strong><br>' }])
    expect(inlineNodes('<bdi>x</bdi>')).toEqual([{ text: '<bdi>x</bdi>' }])
  })

  it('does not nest links and caps the depth', () => {
    expect(inlineNodes('<a href="/a">1<a href="/b">2</a>3</a>')).toEqual([{ tag: 'a', href: '/a', children: [{ text: '1' }, { text: '2' }] }, { text: '3' }])
    const deep = inlineNodes('<b>'.repeat(20) + 'x')
    let depth = 0
    let node = deep[0]
    while (node !== undefined && 'children' in node) {
      depth++
      node = node.children[0]
    }
    expect(depth).toBe(8)
    expect(inlinePlainText('<b>'.repeat(20) + 'x')).toBe('x')
  })

  it('reads plain text for attributes', () => {
    expect(inlinePlainText('Use <b>care</b>, <a href="/x">see</a>')).toBe('Use care, see')
  })
})
