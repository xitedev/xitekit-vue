// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { inlineNodes, inlinePlainText } from '../src/security/inline.ts'

describe('inline text (§8.2)', () => {
  it('keeps <b>, <i> and safe <a href>, and only the text of anything else', () => {
    expect(inlineNodes('Plain & simple')).toEqual([{ text: 'Plain & simple' }])
    expect(inlineNodes('a <b>bold</b> <i>it</i> <a href="/docs" onclick="x()">docs</a>')).toEqual([
      { text: 'a ' },
      { tag: 'b', children: [{ text: 'bold' }] },
      { text: ' ' },
      { tag: 'i', children: [{ text: 'it' }] },
      { text: ' ' },
      { tag: 'a', href: '/docs', children: [{ text: 'docs' }] },
    ])
    expect(inlineNodes('<a href="javascript:alert(1)">x</a>')).toEqual([{ tag: 'a', href: undefined, children: [{ text: 'x' }] }])
    expect(inlineNodes('<img src=x onerror=alert(1)><script>alert(1)</script><span style="x">kept</span>')).toEqual([{ text: 'kept' }])
    expect(inlineNodes('&lt;b&gt;')).toEqual([{ text: '<b>' }])
    expect(inlineNodes(42)).toEqual([])
  })

  it('reads plain text for attributes', () => {
    expect(inlinePlainText('Use <b>care</b>, <a href="/x">see</a>')).toBe('Use care, see')
  })
})
