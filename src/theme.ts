/**
 * A gradient primary colour on top of Nuxt UI's `primary`.
 *
 * Nuxt UI paints solid primary surfaces with the `bg-primary` utility
 * (solid buttons and badges, progress bars, checked checkboxes and
 * switches, selected calendar days, the active-item bar of a navigation menu). These rules put
 * `--xk-primary-gradient` over exactly those surfaces as a background
 * image, so tints (`bg-primary/10`), text, borders and focus rings keep the
 * solid `--ui-primary`, the fallback where a gradient cannot apply. The
 * rules are global: the host's own Nuxt UI components get the gradient too.
 */
export interface XitekitTheme {
  /** A CSS gradient, e.g. `linear-gradient(135deg, #7c3aed, #c026d3)`. */
  primaryGradient?: string
  /**
   * Solid fallback for text, borders, rings and tints (sets `--ui-primary`
   * in light and dark mode). Default: Nuxt UI's own primary.
   */
  primary?: string
}

const GRADIENT = /^(?:repeating-)?(?:linear|radial|conic)-gradient\(.+\)$/i
// A value goes into a style sheet: nothing that could end the declaration or the rule.
const UNSAFE = /[;{}<>\\]|\/\*|\*\//

function cssValue(value: unknown, pattern?: RegExp): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const text = value.trim()
  return text !== '' && text.length <= 512 && !UNSAFE.test(text) && (pattern === undefined || pattern.test(text)) ? text : undefined
}

const SURFACES = [
  '[class~="bg-primary"]',
  '[class~="data-[state=checked]:bg-primary"][data-state="checked"]',
  '[class~="data-selected:bg-primary"][data-selected]',
  '[class~="before:bg-primary"]::before',
  '[class~="after:bg-primary"]::after',
]

/**
 * The style sheet for a theme: the custom properties and the gradient
 * rules; `''` when the theme sets nothing usable. Put it in the host CSS for
 * server rendering; `createXitekit({ theme })` adds it to the page itself.
 */
export function themeCss(theme: XitekitTheme | undefined): string {
  const gradient = cssValue(theme?.primaryGradient, GRADIENT)
  const primary = cssValue(theme?.primary)
  const rules: string[] = []
  const vars = [gradient === undefined ? '' : `--xk-primary-gradient: ${gradient};`, primary === undefined ? '' : `--ui-primary: ${primary};`].filter((line) => line !== '')
  if (vars.length > 0) {
    // `:root:root` outranks Nuxt UI's `:root` and `.dark` blocks.
    rules.push(`:root:root, :root:root.dark { ${vars.join(' ')} }`)
  }
  if (gradient !== undefined) {
    rules.push(`${SURFACES.join(', ')} { background-image: var(--xk-primary-gradient); }`)
    // `hover:bg-primary/75` only changes the colour under the image: brighten instead.
    rules.push('[class~="bg-primary"][class~="hover:bg-primary/75"]:not(:disabled):not([aria-disabled="true"]):hover { filter: brightness(1.1); }')
  }
  return rules.join('\n')
}

/** Adds (or replaces) the theme style element in the document head; nothing on the server or without a theme. */
export function applyTheme(theme: XitekitTheme | undefined): void {
  if (typeof document === 'undefined' || theme === undefined) {
    return
  }
  const css = themeCss(theme)
  let element = document.head.querySelector<HTMLStyleElement>('style[data-xk-theme]')
  if (css === '') {
    element?.remove()
    return
  }
  if (element === null) {
    element = document.createElement('style')
    element.setAttribute('data-xk-theme', '')
    document.head.append(element)
  }
  element.textContent = css
}
