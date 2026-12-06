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
  /** Dictionary key of the item's accessible name and tooltip. */
  label: string
  mark?: string
  level?: 1 | 2 | 3
}

const ENTRIES: Readonly<Record<string, EditorToolbarEntry>> = Object.freeze({
  bold: { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', label: 'ui.editor.bold' },
  italic: { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', label: 'ui.editor.italic' },
  underline: { kind: 'mark', mark: 'underline', icon: 'i-lucide-underline', label: 'ui.editor.underline' },
  strike: { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough', label: 'ui.editor.strike' },
  code: { kind: 'mark', mark: 'code', icon: 'i-lucide-code', label: 'ui.editor.code' },
  heading: { kind: 'heading', level: 2, icon: 'i-lucide-heading', label: 'ui.editor.heading' },
  h1: { kind: 'heading', level: 1, icon: 'i-lucide-heading-1', label: 'ui.editor.h1' },
  h2: { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', label: 'ui.editor.h2' },
  h3: { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', label: 'ui.editor.h3' },
  link: { kind: 'link', icon: 'i-lucide-link', label: 'ui.editor.link' },
  bulletList: { kind: 'bulletList', icon: 'i-lucide-list', label: 'ui.editor.bulletList' },
  orderedList: { kind: 'orderedList', icon: 'i-lucide-list-ordered', label: 'ui.editor.orderedList' },
  blockquote: { kind: 'blockquote', icon: 'i-lucide-text-quote', label: 'ui.editor.blockquote' },
  codeBlock: { kind: 'codeBlock', icon: 'i-lucide-square-code', label: 'ui.editor.codeBlock' },
  horizontalRule: { kind: 'horizontalRule', icon: 'i-lucide-separator-horizontal', label: 'ui.editor.horizontalRule' },
  undo: { kind: 'undo', icon: 'i-lucide-undo', label: 'ui.editor.undo' },
  redo: { kind: 'redo', icon: 'i-lucide-redo', label: 'ui.editor.redo' },
  clearFormatting: { kind: 'clearFormatting', icon: 'i-lucide-remove-formatting', label: 'ui.editor.clearFormatting' },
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
export function toolbarItems(groups: readonly (readonly string[])[], t: (key: string) => string = (key) => key): Record<string, unknown>[][] {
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
      const label = t(entry.label)
      const item: Record<string, unknown> = { kind: entry.kind, icon: entry.icon, 'aria-label': label, tooltip: { text: label } }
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

export function richTextToolbar(field: Extract<Field, { type: 'rich_text' }>, t?: (key: string) => string): Record<string, unknown>[][] {
  return toolbarItems([Array.isArray(field.toolbar) ? field.toolbar : DEFAULT_RICH_TEXT_TOOLBAR], t)
}

export function markdownToolbar(field: Extract<Field, { type: 'markdown' }>, t?: (key: string) => string): Record<string, unknown>[][] {
  return toolbarItems(Array.isArray(field.toolbarItems) ? field.toolbarItems : DEFAULT_MARKDOWN_TOOLBAR, t)
}

/** A string value as the editor gets it; anything else is empty. */
export function editorText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

const EMPTY_PARAGRAPH = /<p>(?:\s|<br\s*\/?>)*<\/p>\s*$/

/**
 * The HTML the editor reports, without the empty paragraphs at its end (the
 * editor's empty document is `<p></p>`), so an empty field is sent as `""`
 * and a trailing empty line is not sent as markup.
 */
export function richTextValue(html: unknown): string {
  if (typeof html !== 'string') {
    return ''
  }
  let out = html.trim()
  while (EMPTY_PARAGRAPH.test(out)) {
    out = out.replace(EMPTY_PARAGRAPH, '').trimEnd()
  }
  return out
}

/**
 * Markdown the editor's schema cannot hold (GFM task lists and tables,
 * images, raw HTML). The visual editor would drop or damage it on the first
 * edit, so a source with any of these stays in the source editor, and the
 * preview says it is incomplete.
 */
export function unsupportedMarkdown(source: string): boolean {
  return (
    /^\s{0,3}(?:[-*+]|\d+[.)])\s+\[[ xX]\]/m.test(source) ||
    /^\s{0,3}\|?\s*:?-{1,}:?\s*\|/m.test(source) ||
    /!\[[^\]]*\]/.test(source) ||
    /<\/?[a-zA-Z!?]/.test(source)
  )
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
export const EDITOR_SIZE_CLASS = 'min-h-[var(--xk-editor-min-height,8rem)] h-(--xk-editor-height) overflow-y-auto'

/**
 * Classes of the editable element of a visual editor: Nuxt UI pads it only
 * from `sm` up and spaces blocks for long-form pages, too loose in a form.
 */
export const EDITOR_BASE_CLASS = `px-3 py-2 sm:px-3 *:my-3 ${EDITOR_SIZE_CLASS}`

/** Classes of the toolbar band above a visual editor. */
export const EDITOR_TOOLBAR_CLASS = 'rounded-t-md border-b border-default bg-elevated/50 px-1 py-1'

/** A pixel size from the schema (`minHeight`, `height`), or none. */
export function pixels(value: unknown): string | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? `${value}px` : undefined
}

/**
 * Attributes of the editable element. UEditor hands them to ProseMirror
 * once, when the editor is created, and ProseMirror writes every attribute
 * it gets (`undefined` as "undefined"), so only set ones are listed.
 */
export function editorAttributes(input: { id: string; label: string; invalid: boolean; editable: boolean; required?: boolean }): Record<string, string> {
  const attrs: Record<string, string> = { id: input.id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': input.label }
  if (input.invalid) {
    attrs['aria-invalid'] = 'true'
  }
  if (input.required && input.editable) {
    attrs['aria-required'] = 'true'
  }
  if (!input.editable) {
    attrs['aria-readonly'] = 'true'
    // Read-only content can be taller than its box: keyboard users scroll it.
    attrs.tabindex = '0'
  }
  return attrs
}

/** Attributes of a read-only rendering (the Markdown preview): a labelled region. */
export function previewAttributes(input: { id: string; label: string }): Record<string, string> {
  return { id: input.id, role: 'region', 'aria-label': input.label, tabindex: '0' }
}
