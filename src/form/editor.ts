import type { Field } from '../spec'

/**
 * Toolbar items of the built-in `rich_text` and `markdown` editors (Nuxt UI
 * `UEditor`). The spec leaves item names open (`^[a-z][a-zA-Z0-9_-]*$`);
 * the renderer knows the names below (the ToastUI names of `toolbarItems`
 * included) and skips any other name. Images are never offered: an image
 * URL is not a file the server stored, and `file` / `media_gallery` are the
 * spec's way to attach one.
 */
export interface EditorToolbarEntry {
  kind: string
  icon: string
  label: string
  mark?: string
  level?: 1 | 2 | 3
}

const ENTRIES: Readonly<Record<string, EditorToolbarEntry>> = Object.freeze({
  bold: { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', label: 'Bold' },
  italic: { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', label: 'Italic' },
  underline: { kind: 'mark', mark: 'underline', icon: 'i-lucide-underline', label: 'Underline' },
  strike: { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough', label: 'Strikethrough' },
  code: { kind: 'mark', mark: 'code', icon: 'i-lucide-code', label: 'Code' },
  heading: { kind: 'heading', level: 2, icon: 'i-lucide-heading', label: 'Heading' },
  h1: { kind: 'heading', level: 1, icon: 'i-lucide-heading-1', label: 'Heading 1' },
  h2: { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', label: 'Heading 2' },
  h3: { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', label: 'Heading 3' },
  link: { kind: 'link', icon: 'i-lucide-link', label: 'Link' },
  bulletList: { kind: 'bulletList', icon: 'i-lucide-list', label: 'Bullet list' },
  orderedList: { kind: 'orderedList', icon: 'i-lucide-list-ordered', label: 'Numbered list' },
  blockquote: { kind: 'blockquote', icon: 'i-lucide-text-quote', label: 'Quote' },
  codeBlock: { kind: 'codeBlock', icon: 'i-lucide-square-code', label: 'Code block' },
  horizontalRule: { kind: 'horizontalRule', icon: 'i-lucide-separator-horizontal', label: 'Horizontal rule' },
  undo: { kind: 'undo', icon: 'i-lucide-undo', label: 'Undo' },
  redo: { kind: 'redo', icon: 'i-lucide-redo', label: 'Redo' },
  clearFormatting: { kind: 'clearFormatting', icon: 'i-lucide-remove-formatting', label: 'Clear formatting' },
})

/** Aliases: ToastUI `toolbarItems` names and common short names. */
const ALIASES: Readonly<Record<string, string>> = Object.freeze({
  ul: 'bulletList',
  ol: 'orderedList',
  quote: 'blockquote',
  codeblock: 'codeBlock',
  hr: 'horizontalRule',
})

/** The toolbar of a `rich_text` field without `toolbar`. */
export const DEFAULT_RICH_TEXT_TOOLBAR: readonly string[] = Object.freeze([
  'bold', 'italic', 'underline', 'strike', 'link', 'bulletList', 'orderedList', 'blockquote', 'undo', 'redo',
])

/** The toolbar of a `markdown` field without `toolbarItems` (its WYSIWYG mode). */
export const DEFAULT_MARKDOWN_TOOLBAR: readonly (readonly string[])[] = Object.freeze([
  ['heading', 'bold', 'italic', 'strike'],
  ['hr', 'quote'],
  ['ul', 'ol'],
  ['link', 'code', 'codeblock'],
])

export function toolbarEntry(name: string): EditorToolbarEntry | undefined {
  const key = Object.prototype.hasOwnProperty.call(ALIASES, name) ? ALIASES[name] : name
  return Object.prototype.hasOwnProperty.call(ENTRIES, key) ? ENTRIES[key] : undefined
}

/**
 * The toolbar as Nuxt UI `UEditorToolbar` items: one group per input group,
 * unknown names skipped, empty groups dropped, a name shown once.
 */
export function toolbarItems(groups: readonly (readonly string[])[]): Record<string, unknown>[][] {
  const seen = new Set<string>()
  const out: Record<string, unknown>[][] = []
  for (const group of groups) {
    const items: Record<string, unknown>[] = []
    for (const name of group) {
      const entry = typeof name === 'string' ? toolbarEntry(name) : undefined
      const id = entry ? `${entry.kind}:${entry.mark ?? entry.level ?? ''}` : ''
      if (!entry || seen.has(id)) {
        continue
      }
      seen.add(id)
      const item: Record<string, unknown> = { kind: entry.kind, icon: entry.icon, 'aria-label': entry.label, tooltip: { text: entry.label } }
      if (entry.mark) {
        item.mark = entry.mark
      }
      if (entry.level) {
        item.level = entry.level
      }
      items.push(item)
    }
    if (items.length > 0) {
      out.push(items)
    }
  }
  return out
}

export function richTextToolbar(field: Extract<Field, { type: 'rich_text' }>): Record<string, unknown>[][] {
  return toolbarItems([Array.isArray(field.toolbar) ? field.toolbar : DEFAULT_RICH_TEXT_TOOLBAR])
}

export function markdownToolbar(field: Extract<Field, { type: 'markdown' }>): Record<string, unknown>[][] {
  return toolbarItems(Array.isArray(field.toolbarItems) ? field.toolbarItems : DEFAULT_MARKDOWN_TOOLBAR)
}

/** A string value as the editor gets it; anything else is empty. */
export function editorText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/**
 * The HTML an empty rich text editor reports (`<p></p>`) is sent as `""`,
 * so opening and leaving an empty field does not turn it into markup.
 */
export function richTextValue(html: unknown): string {
  if (typeof html !== 'string') {
    return ''
  }
  return /^(<p>\s*<\/p>)*$/.test(html.trim()) ? '' : html
}

/**
 * Sizes of the editable element (`minHeight` of `rich_text`, `height` of
 * `markdown`) as CSS variables on a wrapper: ProseMirror owns the element's
 * own `style`. The editor classes read them (`EDITOR_SIZE_CLASS`).
 */
export function editorSizeStyle(input: { minHeight?: unknown; height?: unknown }): Record<string, string> {
  const style: Record<string, string> = {}
  const min = pixels(input.minHeight)
  const height = pixels(input.height)
  if (min) {
    style['--xk-editor-min-height'] = min
  }
  if (height) {
    style['--xk-editor-height'] = height
  }
  return style
}

/** Classes of the editable element that apply `editorSizeStyle`. */
export const EDITOR_SIZE_CLASS = 'min-h-(--xk-editor-min-height) h-(--xk-editor-height) overflow-y-auto'

/** A pixel size from the schema (`minHeight`, `height`), or none. */
export function pixels(value: unknown): string | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? `${value}px` : undefined
}

/**
 * Attributes of the editable element. UEditor hands them to ProseMirror
 * once, when the editor is created, and ProseMirror writes every attribute
 * it gets (`undefined` as "undefined"), so only set ones are listed.
 */
export function editorAttributes(input: { id: string; label: string; invalid: boolean; editable: boolean }): Record<string, string> {
  const attrs: Record<string, string> = { id: input.id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': input.label }
  if (input.invalid) {
    attrs['aria-invalid'] = 'true'
  }
  if (!input.editable) {
    attrs['aria-readonly'] = 'true'
  }
  return attrs
}
