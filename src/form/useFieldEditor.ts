import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useXitekitI18n } from '../context'
import { safeHref } from '../security/href'

/** The parts of a TipTap editor (behind Nuxt UI `UEditor`) the fields use. */
interface LiveEditor {
  isDestroyed?: boolean
  options: { editorProps?: { attributes?: unknown } & Record<string, unknown> }
  setOptions(options: Record<string, unknown>): void
  getAttributes(name: string): Record<string, unknown>
  isActive(name: string): boolean
  can(): { setLink(attrs: { href: string }): boolean; unsetLink(): boolean }
  chain(): {
    focus(): ReturnType<LiveEditor['chain']>
    unsetLink(): ReturnType<LiveEditor['chain']>
    extendMarkRange(name: string): ReturnType<LiveEditor['chain']>
    setLink(attrs: { href: string }): ReturnType<LiveEditor['chain']>
    run(): boolean
  }
  state: { selection: { empty: boolean } }
}

/** A link target the editor may keep: a safe display link (`safeHref`) TipTap accepts too. */
export function allowedEditorLink(url: string, defaultValidate: (url: string) => boolean): boolean {
  return safeHref(url) !== undefined && defaultValidate(url)
}

/**
 * TipTap starter kit options of the built-in editors: links only to safe
 * display links and not opened on click, no trailing empty paragraph (it
 * would be sent as markup the user never typed).
 */
export const EDITOR_STARTER_KIT = Object.freeze({
  trailingNode: false,
  link: {
    openOnClick: false,
    isAllowedUri: (url: string, ctx: { defaultValidate: (url: string) => boolean }) => allowedEditorLink(url, ctx.defaultValidate),
  },
})

const MANAGED = ['id', 'role', 'aria-multiline', 'aria-label', 'aria-invalid', 'aria-readonly', 'aria-required', 'tabindex']

/**
 * Glue between a field and its `UEditor` (template ref `editorRef`):
 * - the editable element's attributes follow `attrs` on the live editor
 *   (UEditor applies its attributes once, and remounting it on every change
 *   of `aria-invalid` would drop focus and undo history);
 * - `fromUser()` tells an edit from the update TipTap reports after the
 *   value was replaced from outside (a resolve patch, a reset), so only the
 *   user's edits become the field's value;
 * - a `link` toolbar handler with a translated prompt that keeps only safe links.
 */
export function useFieldEditor(attrs: ComputedRef<Record<string, string>>, value: () => unknown): {
  editorRef: Ref<{ editor?: LiveEditor } | null>
  fromUser: () => boolean
  /** Typed loosely: the TipTap `Editor` type is not a dependency of this package. */
  handlers: ComputedRef<Record<string, never>>
} {
  const { t } = useXitekitI18n()
  const editorRef = ref<{ editor?: LiveEditor } | null>(null)
  // UEditor replaces its content in its own watcher of the new value, which
  // runs after this one in the same flush; its update is not the user's.
  let replacing = false
  watch(value, () => {
    replacing = true
    void nextTick(() => {
      replacing = false
    })
  })

  function live(): LiveEditor | undefined {
    const editor = editorRef.value?.editor
    return editor && !editor.isDestroyed ? editor : undefined
  }

  watch(attrs, (next) => {
    const editor = live()
    if (!editor) {
      return
    }
    const editorProps = editor.options.editorProps ?? {}
    const current = (editorProps.attributes ?? {}) as Record<string, string>
    const kept = Object.fromEntries(Object.entries(current).filter(([name]) => !MANAGED.includes(name)))
    editor.setOptions({ editorProps: { ...editorProps, attributes: { ...kept, ...next } } })
  })

  const handlers = computed(() => ({
    link: {
      canExecute: (editor: LiveEditor) => editor.can().setLink({ href: '' }) || editor.can().unsetLink(),
      execute: (editor: LiveEditor) => {
        const chain = editor.chain()
        if (editor.getAttributes('link').href) {
          return chain.focus().unsetLink()
        }
        const href = typeof window !== 'undefined' ? window.prompt(t('ui.editor.link_prompt')) : null
        const safe = href ? safeHref(href.trim()) : undefined
        if (!safe) {
          return chain
        }
        return editor.isActive('code') ? chain.focus().extendMarkRange('code').setLink({ href: safe }) : chain.focus().setLink({ href: safe })
      },
      isActive: (editor: LiveEditor) => editor.isActive('link'),
      isDisabled: (editor: LiveEditor) => editor.state.selection.empty && !editor.isActive('link'),
    },
  }) as unknown as Record<string, never>)

  return {
    editorRef,
    fromUser: () => !replacing,
    handlers,
  }
}

/**
 * Click guard for read-only editor content (a read-only rich text, the
 * Markdown preview): a link the editor kept with an empty or unsafe target
 * (TipTap blanks a refused one) does nothing; a safe one opens as TipTap
 * renders it (`target="_blank"`, `rel="noopener noreferrer nofollow"`).
 */
export function guardEditorLinks(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest('a') : null
  if (target && !safeHref(target.getAttribute('href') ?? '')) {
    event.preventDefault()
  }
}
