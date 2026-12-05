import { safeHref } from './href'

/**
 * `common.schema.json#/$defs/inlineText` (§8.2): plain text or the
 * restricted inline set `<b>`, `<i>` and `<a href>`. Only those tags are
 * read as markup; every other `<` is literal text, so plain text such as
 * `a < b` or `<name>@host` shows as sent. Character references are decoded
 * in text and in `href`. Read the same way with or without a DOM (SSR).
 */
export type InlineNode = { text: string } | { tag: 'b' | 'i'; children: InlineNode[] } | { tag: 'a'; href?: string; children: InlineNode[] }

type Open = { tag: 'b' | 'i' | 'a'; href?: string; children: InlineNode[] }

const TAG = /<(\/?)(b|i|a)(?=[\s/>])([^<>]*)>/gi
const HREF = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
const ENTITY = /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos|nbsp));/gi
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const MAX_DEPTH = 8

function decode(text: string): string {
  return text.replace(ENTITY, (whole, dec?: string, hex?: string, name?: string) => {
    if (name !== undefined) {
      return NAMED[name.toLowerCase()]
    }
    const code = dec !== undefined ? Number(dec) : parseInt(hex!, 16)
    return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : whole
  })
}

function hrefOf(attributes: string): string | undefined {
  const match = HREF.exec(attributes)
  if (match === null) {
    return undefined
  }
  // Browsers strip tab and newline from URLs, so `jav&#x09;ascript:` must not slip past the check.
  return safeHref(decode(match[1] ?? match[2] ?? match[3]).replace(/[\t\n\r]/g, ''))
}

export function inlineNodes(value: unknown): InlineNode[] {
  if (typeof value !== 'string' || value === '') {
    return []
  }
  const root: InlineNode[] = []
  const stack: Open[] = []
  const target = (): InlineNode[] => (stack.length === 0 ? root : stack[stack.length - 1].children)
  const text = (raw: string) => {
    if (raw !== '') {
      target().push({ text: decode(raw) })
    }
  }
  let at = 0
  for (const match of value.matchAll(TAG)) {
    text(value.slice(at, match.index))
    at = match.index + match[0].length
    const tag = match[2].toLowerCase() as Open['tag']
    if (match[1] === '/') {
      const index = stack.map((open) => open.tag).lastIndexOf(tag)
      if (index !== -1) {
        stack.length = index
      }
      continue
    }
    if (stack.length >= MAX_DEPTH || (tag === 'a' && stack.some((open) => open.tag === 'a'))) {
      continue
    }
    const open: Open = tag === 'a' ? { tag, href: hrefOf(match[3]), children: [] } : { tag, children: [] }
    target().push(open as InlineNode)
    stack.push(open)
  }
  text(value.slice(at))
  return root
}

/** The text of inline content, markup dropped (for `title` attributes and labels). */
export function inlinePlainText(value: unknown): string {
  const flatten = (nodes: InlineNode[]): string => nodes.map((node) => ('text' in node ? node.text : flatten(node.children))).join('')
  return flatten(inlineNodes(value))
}
