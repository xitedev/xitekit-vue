import { isDevBuild } from './dev'

/**
 * The client-side theme of `createXitekit({ theme })` (docs/theme.md).
 * Every token is optional; an unset token keeps the stock look.
 *
 * A gradient primary colour on top of Nuxt UI's `primary`:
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
  /** Corner radius scale (`--ui-radius`): `none`, `sm`, `md` (stock), `lg`, `xl`, `full` (controls nearly pills, containers well rounded). */
  radius?: ThemeRadius
  /** Spacing scale (`--spacing`): paddings, gaps, control and row heights. Stock: `comfortable`. */
  density?: ThemeDensity
  /** Sans-serif font stack: installed or self-hosted family names only, e.g. `Inter, system-ui, sans-serif`. */
  fontSans?: string
  /** Monospace font stack, same rules as `fontSans`. */
  fontMono?: string
  /** Root font size (`12px`-`20px`, or `75%`-`125%`); rem-based sizes follow it. */
  fontSizeBase?: string
  /** `none` flattens every shadow (menus, dialogs, cards). Stock: `default`. */
  shadows?: 'default' | 'none'
  /**
   * `accessible` (default): light mode draws status colours with darker
   * shades (`success` and `warning` 800, `secondary`, `info` and `error`
   * 700), so text on their
   * tints and white text on solid buttons meet WCAG AA; Nuxt UI's stock 500
   * does not. `stock` keeps Nuxt UI's shades. Dark mode keeps Nuxt UI's 400.
   */
  statusShades?: 'accessible' | 'stock'
  /** Light-mode colours; dark mode keeps Nuxt UI's unless `colorsDark` sets them. */
  colors?: ThemeColors
  /** Dark-mode colours. */
  colorsDark?: ThemeColors
}

export type ThemeRadius = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
export type ThemeDensity = 'compact' | 'comfortable' | 'spacious'

/**
 * Colours over Nuxt UI's tokens, one set per mode: a light colour is never
 * right in dark mode (stock dark mode uses lighter status shades and dark
 * text on solid surfaces).
 */
export interface ThemeColors {
  secondary?: string
  success?: string
  info?: string
  warning?: string
  danger?: string
  background?: string
  backgroundMuted?: string
  backgroundElevated?: string
  backgroundAccented?: string
  border?: string
  borderMuted?: string
  borderAccented?: string
  text?: string
  textMuted?: string
  textHighlighted?: string
}

const COLORS: Record<string, string> = {
  secondary: '--ui-secondary',
  success: '--ui-success',
  info: '--ui-info',
  warning: '--ui-warning',
  danger: '--ui-error',
  background: '--ui-bg',
  backgroundMuted: '--ui-bg-muted',
  backgroundElevated: '--ui-bg-elevated',
  backgroundAccented: '--ui-bg-accented',
  border: '--ui-border',
  borderMuted: '--ui-border-muted',
  borderAccented: '--ui-border-accented',
  text: '--ui-text',
  textMuted: '--ui-text-muted',
  textHighlighted: '--ui-text-highlighted',
}
// `full` stays finite: every `rounded-*` scales `--ui-radius`, so a pill radius would turn cards and checkboxes round too.
const RADIUS: Record<ThemeRadius, string> = { none: '0', sm: '0.125rem', md: '0.25rem', lg: '0.375rem', xl: '0.5rem', full: '1rem' }
const DENSITY: Record<ThemeDensity, string | undefined> = { compact: '0.225rem', comfortable: undefined, spacious: '0.275rem' }
// Family names only: no quotes, no url(), no @font-face, so nothing loads from anywhere (CSP).
const FONT_STACK = /^-?[a-z0-9_][a-z0-9 _-]*(?:\s*,\s*-?[a-z0-9_][a-z0-9 _-]*)*$/i
const IDENTIFIER = /^-?[a-z_][a-z0-9_-]*$/i
const FONT_SIZE = /^(?:(?:1[2-9](?:\.\d+)?|20(?:\.0+)?)px|(?:(?:7[5-9]|[89]\d|1[01]\d|12[0-4])(?:\.\d+)?|125(?:\.0+)?)%)$/

/**
 * A stack as CSS: one-word families (`system-ui`, `-apple-system`, `Inter`)
 * stay bare, the rest are quoted (`"Source Sans 3"`), since an unquoted
 * family must be identifiers. The charset holds no quote or backslash.
 */
function fontStack(stack: string | undefined): string | undefined {
  return stack
    ?.split(',')
    .map((family) => family.trim().replace(/\s+/g, ' '))
    .map((family) => (IDENTIFIER.test(family) ? family : `"${family}"`))
    .join(', ')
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

function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string): T | undefined {
  if (value === undefined) {
    return undefined
  }
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T
  }
  if (isDevBuild()) {
    console.warn(`[xitekit] theme.${name} is not used: ${JSON.stringify(value)}`)
  }
  return undefined
}

function colorRecord(value: unknown, name: string): Record<string, unknown> {
  if (value === undefined) {
    return {}
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const colors = value as Record<string, unknown>
    const unknown = Object.keys(colors).filter((key) => !Object.hasOwn(COLORS, key))
    if (unknown.length > 0 && isDevBuild()) {
      console.warn(`[xitekit] theme.${name} ignores ${unknown.join(', ')}`)
    }
    return colors
  }
  if (isDevBuild()) {
    console.warn(`[xitekit] theme.${name} is not used: not an object`)
  }
  return {}
}

/** `--ui-…: value;` for every known key of a colour set. */
function colorDeclarations(colors: Record<string, unknown>, name: string): string[] {
  return Object.entries(COLORS).flatMap(([key, property]) => {
    const value = Object.hasOwn(colors, key) ? cssValue(colors[key], COLOR, `${name}.${key}`) : undefined
    return value === undefined ? [] : [`${property}: ${value};`]
  })
}

// In the `theme` layer, after Nuxt UI's own: a token of `colors` and the host's unlayered CSS still win.
const ACCESSIBLE_STATUS =
  '@layer theme { :root:not(.dark), .light { ' +
  Object.entries({ secondary: 700, success: 800, info: 700, warning: 800, error: 700 })
    .map(([color, shade]) => `--ui-${color}: var(--ui-color-${color}-${shade});`)
    .join(' ') +
  ' } }'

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
  const radius = oneOf(theme?.radius, Object.keys(RADIUS) as ThemeRadius[], 'radius')
  const density = oneOf(theme?.density, Object.keys(DENSITY) as ThemeDensity[], 'density')
  const spacing = density === undefined ? undefined : DENSITY[density]
  const fontSans = fontStack(cssValue(theme?.fontSans, FONT_STACK, 'fontSans'))
  const fontMono = fontStack(cssValue(theme?.fontMono, FONT_STACK, 'fontMono'))
  const fontSize = cssValue(theme?.fontSizeBase, FONT_SIZE, 'fontSizeBase')
  const flat = oneOf(theme?.shadows, ['default', 'none'] as const, 'shadows') === 'none'
  const light = colorRecord(theme?.colors, 'colors')
  const dark = colorRecord(theme?.colorsDark, 'colorsDark')
  // Nuxt UI declares its colours on `:root, :host, .light` and `.dark`: the
  // same scopes here, so a nested `.dark` or `.light` element keeps the theme.
  // These rules are unlayered and beat Nuxt UI's layered ones, so a per-mode
  // colour goes only where its mode is on.
  const accessible = oneOf(theme?.statusShades, ['accessible', 'stock'] as const, 'statusShades') !== 'stock'
  const rules = [
    accessible ? ACCESSIBLE_STATUS : undefined,
    block(':root, :host', [
      radius !== undefined && `--ui-radius: ${RADIUS[radius]};`,
      spacing !== undefined && `--spacing: ${spacing};`,
      fontSans !== undefined && `--font-sans: ${fontSans};`,
      fontMono !== undefined && `--font-mono: ${fontMono};`,
    ]),
    // Tailwind inlines shadow sizes into `shadow-*` utilities, which set `--tw-shadow` on the element: an unlayered rule beats them. Rings stay.
    block('*, ::before, ::after, ::backdrop', [flat && '--tw-shadow: 0 0 #0000; --tw-inset-shadow: 0 0 #0000;']),
    block(':root', [fontSize !== undefined && `font-size: ${fontSize};`]),
    block(':root, :host, .light, .dark', [
      gradient !== undefined && `--xk-primary-gradient: ${gradient};`,
      primary !== undefined && `--ui-primary: ${primary};`,
      painted && `--xk-primary-foreground: ${foreground ?? '#fff'};`,
    ]),
    block(':root:not(.dark), :host, .light', colorDeclarations(light, 'colors')),
    block('.dark', [
      gradientDark !== undefined && `--xk-primary-gradient: ${gradientDark};`,
      primaryDark !== undefined && `--ui-primary: ${primaryDark};`,
      ...colorDeclarations(dark, 'colorsDark'),
    ]),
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
 * server.
 */
export function applyTheme(theme: XitekitTheme | undefined): void {
  if (typeof document === 'undefined') {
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
