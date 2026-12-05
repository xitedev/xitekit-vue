import { isDevBuild } from './dev'

/**
 * A gradient primary colour on top of Nuxt UI's `primary`.
 *
 * Nuxt UI paints solid primary surfaces with `bg-primary` (solid buttons,
 * badges and alerts, progress, checked checkboxes and switches, selected
 * calendar days, the highlight bar of a navigation menu, stepper and
 * timeline indicators). These rules put `--xk-primary-gradient` over
 * exactly those surfaces as a background image, so tints
 * (`bg-primary/10`), text, borders and focus rings keep the solid
 * `--ui-primary`, the fallback where a gradient cannot apply. The rules are
 * global: the host's own Nuxt UI components get the gradient too.
 */
export interface XitekitTheme {
  /** A CSS gradient, e.g. `linear-gradient(135deg, #7c3aed, #c026d3)`. */
  primaryGradient?: string
  /** The gradient in dark mode. Default: `primaryGradient`. */
  primaryGradientDark?: string
  /**
   * Solid fallback for text, borders, rings and tints (`--ui-primary`).
   * Default: Nuxt UI's own primary.
   */
  primary?: string
  /** `primary` in dark mode. Default: `primary`. */
  primaryDark?: string
  /** Text and icons on the gradient. Default: white. */
  primaryForeground?: string
}

const GRADIENT = /^(?:repeating-)?(?:linear|radial|conic)-gradient\(.+\)$/i
const COLOR = /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|var\(--[a-z0-9-]+\)|[a-z]+)$/i
// A value goes into a style sheet: nothing that could end it, load anything, or swallow the next rule.
const UNSAFE = /[;{}<>\\"'@!\n\r]|\/\*|\*\/|url\(|image-set\(|image\(|element\(/i

function balanced(text: string): boolean {
  let depth = 0
  for (const char of text) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0
    if (depth < 0) {
      return false
    }
  }
  return depth === 0
}

function cssValue(value: unknown, pattern: RegExp, name: string): string | undefined {
  if (value === undefined) {
    return undefined
  }
  const text = typeof value === 'string' ? value.trim() : ''
  if (text !== '' && text.length <= 512 && !UNSAFE.test(text) && balanced(text) && pattern.test(text)) {
    return text
  }
  if (isDevBuild()) {
    console.warn(`[xitekit] theme.${name} is not used: ${JSON.stringify(value)}`)
  }
  return undefined
}

const SURFACES = [
  '[class~="bg-primary"]',
  '[class~="data-[state=checked]:bg-primary"][data-state="checked"]',
  '[class~="data-selected:bg-primary"][data-selected]',
  '.group[data-state="active"] [class~="group-data-[state=active]:bg-primary"]',
  '.group[data-state="completed"] [class~="group-data-[state=completed]:bg-primary"]',
]
const PSEUDO_SURFACES = ['[class~="before:bg-primary"]::before', '[class~="after:bg-primary"]::after']

function block(selector: string, declarations: (string | false)[]): string | undefined {
  const lines = declarations.filter((line): line is string => line !== false)
  return lines.length === 0 ? undefined : `${selector} { ${lines.join(' ')} }`
}

/**
 * The style sheet for a theme: the custom properties and the gradient
 * rules; `''` when the theme sets nothing usable. Put it in the host CSS for
 * server rendering; `createXitekit({ theme })` adds it to the page itself.
 */
export function themeCss(theme: XitekitTheme | undefined): string {
  const gradient = cssValue(theme?.primaryGradient, GRADIENT, 'primaryGradient')
  const gradientDark = cssValue(theme?.primaryGradientDark, GRADIENT, 'primaryGradientDark')
  const primary = cssValue(theme?.primary, COLOR, 'primary')
  const primaryDark = cssValue(theme?.primaryDark, COLOR, 'primaryDark')
  const foreground = cssValue(theme?.primaryForeground, COLOR, 'primaryForeground')
  const painted = gradient !== undefined || gradientDark !== undefined
  // Nuxt UI declares `--ui-primary` on `:root, :host, .light` and `.dark`: the
  // same scopes here, so a nested `.dark` or `.light` element keeps the theme.
  const rules = [
    block(':root, :host, .light, .dark', [
      gradient !== undefined && `--xk-primary-gradient: ${gradient};`,
      primary !== undefined && `--ui-primary: ${primary};`,
      painted && `--xk-primary-foreground: ${foreground ?? '#fff'};`,
    ]),
    block('.dark', [gradientDark !== undefined && `--xk-primary-gradient: ${gradientDark};`, primaryDark !== undefined && `--ui-primary: ${primaryDark};`]),
  ]
  if (painted) {
    // In the components layer, so a utility on the element (`bg-none`) still wins.
    const paint = 'background-image: var(--xk-primary-gradient); background-origin: border-box; background-repeat: no-repeat;'
    rules.push(
      `@layer components { ${SURFACES.join(', ')} { ${paint} color: var(--xk-primary-foreground); } ${PSEUDO_SURFACES.join(', ')} { ${paint} } ` +
        '@media (hover: hover) { [class~="bg-primary"][class~="hover:bg-primary/75"]:not(:disabled):not([aria-disabled="true"]):hover { filter: brightness(1.1); } } ' +
        '[class~="bg-primary"][class~="active:bg-primary/75"]:not(:disabled):not([aria-disabled="true"]):active { filter: brightness(0.95); } }\n' +
        // Solid buttons carry `text-inverted`, a utility that beats the components layer and turns dark in dark mode.
        '@layer utilities { [class~="bg-primary"][class~="text-inverted"] { color: var(--xk-primary-foreground); } }',
    )
  }
  return rules.filter((rule): rule is string => rule !== undefined).join('\n')
}

/**
 * Adds (or replaces) the `<style data-xk-theme>` element in the document
 * head (one a server-rendered page already has is reused); nothing on the
 * server or without a theme.
 */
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
  if (element.textContent !== css) {
    element.textContent = css
  }
}
