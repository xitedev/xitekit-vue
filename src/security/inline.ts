import { safeHref } from './href'

/**
 * `common.schema.json#/$defs/inlineText` (§8.2): plain text or the
 * restricted inline set `<b>`, `<i>` and `<a href>`. The string is parsed
 * by the browser's inert `DOMParser` (no script runs, nothing is fetched)
 * and read back as this small tree; any other element contributes only its
 * text, attributes other than a safe `href` are dropped. Without
 * `DOMParser` the whole string is text.
 */
export type InlineNode = { text: string } | { tag: 'b' | 'i'; children: InlineNode[] } | { tag: 'a'; href?: string; children: InlineNode[] }

const MARKUP = /[<&]/

function read(node: Node, depth: number): InlineNode[] {
  if (node.nodeType === 3) {
    const text = node.textContent ?? ''
    return text === '' ? [] : [{ text }]
  }
  if (node.nodeType !== 1) {
    return []
  }
  const children = depth > 8 ? [{ text: node.textContent ?? '' }] : [...node.childNodes].flatMap((child) => read(child, depth + 1))
  const tag = (node as Element).tagName.toLowerCase()
  if (tag === 'b' || tag === 'strong') {
    return [{ tag: 'b', children }]
  }
  if (tag === 'i' || tag === 'em') {
    return [{ tag: 'i', children }]
  }
  if (tag === 'a') {
    return [{ tag: 'a', href: safeHref((node as Element).getAttribute('href')), children }]
  }
  if (tag === 'br') {
    return [{ text: '\n' }]
  }
  return tag === 'script' || tag === 'style' || tag === 'template' ? [] : children
}

export function inlineNodes(value: unknown): InlineNode[] {
  if (typeof value !== 'string' || value === '') {
    return []
  }
  if (!MARKUP.test(value) || typeof DOMParser === 'undefined') {
    return [{ text: value }]
  }
  const body = new DOMParser().parseFromString(`<!doctype html><body>${value}`, 'text/html').body
  return [...body.childNodes].flatMap((child) => read(child, 0))
}

/** The text of inline content, markup dropped (for `title` attributes and labels). */
export function inlinePlainText(value: unknown): string {
  const flatten = (nodes: InlineNode[]): string => nodes.map((node) => ('text' in node ? node.text : flatten(node.children))).join('')
  return flatten(inlineNodes(value))
}
