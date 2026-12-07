// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small throwaway apps per test */
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { createXitekit, themeCss } from '../src/index.ts'

const GRADIENT = 'linear-gradient(135deg, #7c3aed, #c026d3)'

afterEach(() => {
  document.head.querySelector('style[data-xk-theme]')?.remove()
})

function surfaces(css: string): string {
  const layer = css.split('\n').find((rule) => rule.startsWith('@layer components { '))!
  return layer.slice('@layer components { '.length).split(' { ')[0]!
}

/** The theme without the default accessible status shades, so a test sees only its own tokens. */
function stock(theme?: Record<string, unknown>): string {
  return themeCss({ statusShades: 'stock', ...theme } as never)
}

describe('accessible status shades', () => {
  it('draws light-mode status colours with shades 700 and 800 by default, in the theme layer', () => {
    const css = themeCss(undefined)
    expect(css).toBe(
      '@layer theme { :root:not(.dark), .light { --ui-secondary: var(--ui-color-secondary-700); --ui-success: var(--ui-color-success-800); --ui-info: var(--ui-color-info-700); --ui-warning: var(--ui-color-warning-800); --ui-error: var(--ui-color-error-700); } }',
    )
    expect(themeCss({})).toBe(css)
    expect(themeCss({ statusShades: 'stock' })).toBe('')
  })

  it('is installed without a theme', () => {
    createApp({ render: () => null }).use(createXitekit())
    expect(document.head.querySelector('style[data-xk-theme]')?.textContent).toContain('--ui-color-success-800')
  })
})

describe('gradient primary theme', () => {
  it('sets the gradient and the solid fallback, and paints only solid primary surfaces', () => {
    const css = stock({ primaryGradient: GRADIENT, primary: '#7c3aed' })
    expect(css).toContain(`:root, :host, .light, .dark { --xk-primary-gradient: ${GRADIENT}; --ui-primary: #7c3aed; --xk-primary-foreground: #fff; }`)
    expect(css).toContain('background-image: var(--xk-primary-gradient); background-origin: border-box; background-repeat: no-repeat;')
    expect(css).toContain('@layer components')
    // Solid buttons keep the foreground in dark mode too, over Nuxt UI's `text-inverted` utility.
    expect(css).toContain('@layer utilities { [class~="bg-primary"][class~="text-inverted"] { color: var(--xk-primary-foreground); } }')
    expect(stock({ primary: 'oklch(0.6 0.25 300)' })).toBe(':root, :host, .light, .dark { --ui-primary: oklch(0.6 0.25 300); }')
    expect(stock({ primaryGradient: GRADIENT, primaryGradientDark: 'linear-gradient(#a78bfa, #f0abfc)', primaryDark: '#a78bfa', primaryForeground: '#111' })).toContain(
      '.dark { --xk-primary-gradient: linear-gradient(#a78bfa, #f0abfc); --ui-primary: #a78bfa; }',
    )
    expect(stock(undefined)).toBe('')
  })

  it('refuses values that are not a gradient or could break out of the style sheet', () => {
    for (const bad of [
      '#7c3aed',
      'url(x)',
      'linear-gradient(red, blue); } body { display: none',
      'linear-gradient(red, blue)</style><script>',
      'linear-gradient(red /* x */, blue)',
      'linear-gradient(red, blue), url(https://example.com/x.png)',
      'linear-gradient((red, blue)',
      'linear-gradient(red, "blue)',
      'linear-gradient(red, blue !important)',
      '',
    ]) {
      expect(stock({ primaryGradient: bad }), bad).toBe('')
    }
    for (const bad of ['red; } * { color: red', 'linear-gradient(red, blue)', 'rgb(1 2 3) url(x)', 'var(x)']) {
      expect(stock({ primary: bad }), bad).toBe('')
    }
  })

  it('matches solid primary buttons and badges, not tints or other colours', () => {
    const selector = surfaces(stock({ primaryGradient: GRADIENT }))
    const host = document.createElement('div')
    document.body.append(host)
    const app = createApp({
      render: () => [
        h(UButton, { color: 'primary', label: 'Save', 'data-test': 'solid' }),
        h(UButton, { color: 'primary', variant: 'soft', label: 'Soft', 'data-test': 'soft' }),
        h(UButton, { color: 'neutral', label: 'Other', 'data-test': 'neutral' }),
        h(UBadge, { color: 'primary', label: 'New', 'data-test': 'badge' }),
      ],
    })
    app.mount(host)
    const matches = (name: string) => host.querySelector(`[data-test="${name}"]`)!.matches(selector)
    expect(matches('solid')).toBe(true)
    expect(matches('badge')).toBe(true)
    expect(matches('soft')).toBe(false)
    expect(matches('neutral')).toBe(false)
    app.unmount()
    host.remove()
  })

  it('matches the other primary surfaces Nuxt UI paints solid', () => {
    const selector = surfaces(stock({ primaryGradient: GRADIENT }))
    const element = (html: string) => {
      const host = document.createElement('div')
      host.innerHTML = html
      return host.querySelector('[data-test]')!
    }
    expect(element('<button class="border-2 data-[state=checked]:bg-primary" data-state="checked" data-test></button>').matches(selector)).toBe(true)
    expect(element('<button class="border-2 data-[state=checked]:bg-primary" data-state="unchecked" data-test></button>').matches(selector)).toBe(false)
    expect(element('<div class="data-selected:bg-primary" data-selected="" data-test></div>').matches(selector)).toBe(true)
    expect(element('<div class="data-selected:bg-primary" data-test></div>').matches(selector)).toBe(false)
    expect(element('<div class="group" data-state="completed"><span class="group-data-[state=completed]:bg-primary" data-test></span></div>').matches(selector)).toBe(true)
    expect(element('<div class="group" data-state="inactive"><span class="group-data-[state=active]:bg-primary" data-test></span></div>').matches(selector)).toBe(false)
    expect(stock({ primaryGradient: GRADIENT })).toContain('[class~="after:bg-primary"]::after')
  })

  it('adds the style element on install, once', () => {
    const xitekit = createXitekit({ theme: { primaryGradient: GRADIENT } })
    createApp({ render: () => null }).use(xitekit)
    createApp({ render: () => null }).use(xitekit)
    const styles = document.head.querySelectorAll('style[data-xk-theme]')
    expect(styles).toHaveLength(1)
    expect(styles[0]!.textContent).toContain(GRADIENT)
    createApp({ render: () => null }).use(createXitekit())
    expect(document.head.querySelectorAll('style[data-xk-theme]')).toHaveLength(1)
    expect(document.head.querySelector('style[data-xk-theme]')!.textContent).not.toContain(GRADIENT)
    createApp({ render: () => null }).use(createXitekit({ theme: { statusShades: 'stock' } }))
    expect(document.head.querySelector('style[data-xk-theme]')).toBeNull()
  })
})

const COLOR_KEYS = {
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
} as const

function recordWarnings(run: () => void): string[] {
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(' '))
  try {
    run()
  } finally {
    console.warn = warn
  }
  return warnings
}

describe('theme tokens', () => {
  it.each([
    [{ radius: 'none' }, ':root, :host { --ui-radius: 0; }'],
    [{ radius: 'sm' }, ':root, :host { --ui-radius: 0.125rem; }'],
    [{ radius: 'lg' }, ':root, :host { --ui-radius: 0.375rem; }'],
    [{ radius: 'xl' }, ':root, :host { --ui-radius: 0.5rem; }'],
    [{ radius: 'full' }, ':root, :host { --ui-radius: 1rem; }'],
    [{ density: 'compact' }, ':root, :host { --spacing: 0.225rem; }'],
    [{ density: 'spacious' }, ':root, :host { --spacing: 0.275rem; }'],
    [{ fontSans: 'Inter, system-ui, sans-serif' }, ':root, :host { --font-sans: Inter, system-ui, sans-serif; }'],
    [{ fontSans: '-apple-system, Source  Sans 3, 8bit, sans-serif' }, ':root, :host { --font-sans: -apple-system, "Source Sans 3", "8bit", sans-serif; }'],
    [{ fontMono: 'JetBrains Mono, ui-monospace, monospace' }, ':root, :host { --font-mono: "JetBrains Mono", ui-monospace, monospace; }'],
    [{ fontSizeBase: '15px' }, ':root { font-size: 15px; }'],
    [{ fontSizeBase: '20px' }, ':root { font-size: 20px; }'],
    [{ fontSizeBase: '93.75%' }, ':root { font-size: 93.75%; }'],
    [{ fontSizeBase: '125%' }, ':root { font-size: 125%; }'],
  ] as const)('%o', (theme, css) => {
    expect(stock(theme)).toBe(css)
  })

  it.each(Object.entries(COLOR_KEYS))('colour %s sets %s in its mode only', (key, property) => {
    expect(stock({ colors: { [key]: '#123456' } })).toBe(`:root:not(.dark), :host, .light { ${property}: #123456; }`)
    expect(stock({ colorsDark: { [key]: 'oklch(0.7 0.1 200)' } })).toBe(`.dark { ${property}: oklch(0.7 0.1 200); }`)
  })

  it('flattens box shadows with shadows none and keeps rings', () => {
    expect(stock({ shadows: 'none' })).toBe('*, ::before, ::after, ::backdrop { --tw-shadow: 0 0 #0000; --tw-inset-shadow: 0 0 #0000; }')
    expect(stock({ shadows: 'default' })).toBe('')
  })

  it('keeps the stock look: nothing set, comfortable density', () => {
    expect(stock({})).toBe('')
    expect(stock({ density: 'comfortable' })).toBe('')
    expect(stock({ radius: 'md' })).toBe(':root, :host { --ui-radius: 0.25rem; }')
  })

  it('never puts a light colour into dark mode', () => {
    const css = stock({ colors: { background: '#ffffff', success: '#15803d' } })
    const darkRules = css.split('\n').filter((rule) => /(?:^|, )\.dark \{/.test(rule))
    expect(darkRules).toEqual([])
  })

  it.each([
    ['radius', { radius: 'huge' }],
    ['density', { density: 'tight' }],
    ['shadows', { shadows: 'soft' }],
    ['fontSans', { fontSans: 'Inter, url(https://fonts.example.com/inter.woff2)' }],
    ['fontSans', { fontSans: 'Inter; } * {' }],
    ['fontSans', { fontSans: '@import x' }],
    ['fontSans', { fontSans: 'Inter</style>' }],
    ['fontSans', { fontSans: 'Inter /* x */' }],
    ['fontSans', { fontSans: 'Inter,' }],
    ['fontSans', { fontSans: ', Inter' }],
    ['fontSans', { fontSans: '' }],
    ['fontMono', { fontMono: '"Fira Code", monospace' }],
    ['fontSizeBase', { fontSizeBase: '11px' }],
    ['fontSizeBase', { fontSizeBase: '20.5px' }],
    ['fontSizeBase', { fontSizeBase: '1rem' }],
    ['fontSizeBase', { fontSizeBase: '74%' }],
    ['fontSizeBase', { fontSizeBase: '125.5%' }],
    ['fontSizeBase', { fontSizeBase: 'calc(16px)' }],
    ['colors.success', { colors: { success: 'red; } body { display: none' } }],
    ['colors.danger', { colors: { danger: 'url(x)' } }],
    ['colors.text', { colors: { text: '#000 !important' } }],
    ['colorsDark.background', { colorsDark: { background: 'rgb(1 2 3) url(x)' } }],
    ['colors ignores ring', { colors: { ring: '#f00' } }],
    ['colorsDark', { colorsDark: 'dark' }],
  ] as const)('refuses %s: %o', (name, theme) => {
    let css = ''
    const warnings = recordWarnings(() => {
      css = stock(theme as never)
    })
    expect(css).toBe('')
    expect(warnings.some((warning) => warning.includes(`theme.${name}`))).toBe(true)
  })
})
