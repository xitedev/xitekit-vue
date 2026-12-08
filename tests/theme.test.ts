// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small throwaway apps per test */
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { brightness, contrast, hexColors, mix, parseHex, samples, toHex, type Rgb } from '../src/contrast.ts'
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

  it('carries the document CSP nonce when one is given (D163)', () => {
    createApp({ render: () => null }).use(createXitekit({ cspNonce: 'r4nd0mN0nce' }))
    expect(document.head.querySelector<HTMLStyleElement>('style[data-xk-theme]')?.nonce).toBe('r4nd0mN0nce')
  })

  it('sets the nonce before the element is connected, and rewrites a reused one (D163)', () => {
    const connected: (string | undefined)[] = []
    const observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => connected.push((node as HTMLStyleElement).nonce))))
    observer.observe(document.head, { childList: true })
    createApp({ render: () => null }).use(createXitekit({ cspNonce: 'first' }))
    observer.takeRecords().forEach((record) => record.addedNodes.forEach((node) => connected.push((node as HTMLStyleElement).nonce)))
    observer.disconnect()
    expect(connected).toEqual(['first'])
    const css = themeCss(undefined)
    const element = document.head.querySelector<HTMLStyleElement>('style[data-xk-theme]')!
    element.removeAttribute('nonce')
    element.nonce = ''
    createApp({ render: () => null }).use(createXitekit({ cspNonce: 'second' }))
    expect(element.nonce).toBe('second')
    expect(element.textContent).toBe(css)
  })
})

describe('gradient primary theme', () => {
  it('sets the gradient and the solid fallback, and paints only solid primary surfaces', () => {
    const css = stock({ primaryGradient: GRADIENT, primary: '#7c3aed' })
    expect(css).toContain(`:root, :host, .light, .dark { --xk-primary-gradient: ${GRADIENT}; --ui-primary: #7c3aed; --xk-primary-foreground: #fff; }`)
    expect(css).toContain(
      'background-image: linear-gradient(var(--xk-primary-shade, transparent), var(--xk-primary-shade, transparent)), var(--xk-primary-gradient); background-origin: border-box; background-repeat: no-repeat;',
    )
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

describe('gradient stops and contrast (XIT-259)', () => {
  const STOPS = ['#7c3aed', '#a855f7', '#ec4899']
  const declared = (css: string, scope: string, name: string): string | undefined => {
    const rule = css.split('\n').find((line) => line.startsWith(`${scope} {`))
    return rule?.match(new RegExp(`${name}: ([^;]+);`))?.[1]
  }
  const shadeOf = (value: string | undefined): number => Number(value?.match(/\/ ([\d.]+)\)/)?.[1] ?? 0)
  const accentStops = (value: string | undefined): Rgb[] => hexColors(value ?? '')

  it('builds the gradient from the stops and a readable solid primary from the middle stop', () => {
    const css = stock({ primaryStops: STOPS })
    expect(declared(css, ':root, :host, .light, .dark', '--xk-primary-gradient')).toBe('linear-gradient(135deg, #7c3aed, #a855f7, #ec4899)')
    const light = parseHex(declared(css, ':root, :host, .light, .dark', '--ui-primary')!)!
    const dark = parseHex(declared(css, '.dark', '--ui-primary')!)!
    for (const surface of ['#ffffff', '#f1f5f9']) {
      expect(contrast(light, parseHex(surface)!)).toBeGreaterThanOrEqual(4.5)
    }
    for (const surface of ['#1c1917', '#292524']) {
      expect(contrast(dark, parseHex(surface)!)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('shades fills so the foreground keeps 4.5:1 on every stop, in light and dark mode', () => {
    for (const theme of [{ primaryStops: STOPS }, { primaryStops: STOPS, primaryStopsDark: ['#a78bfa', '#f0abfc'] }]) {
      const css = stock(theme)
      for (const [scope, stops] of [
        [':root:not(.dark), :host, .light', theme.primaryStops],
        ['.dark', (theme as { primaryStopsDark?: string[] }).primaryStopsDark ?? theme.primaryStops],
      ] as const) {
        const amount = shadeOf(declared(css, scope, '--xk-primary-shade'))
        for (const color of samples(stops.map((stop) => parseHex(stop)!))) {
          const shaded = mix(color, [0, 0, 0], amount)
          expect(contrast(shaded, [255, 255, 255]), `${scope} ${toHex(color)}`).toBeGreaterThanOrEqual(4.5)
          // The hover brightening of solid buttons keeps it too.
          expect(contrast(brightness(shaded, 1.1), [255, 255, 255]), `${scope} ${toHex(color)} hover`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('lightens fills under a dark foreground', () => {
    const css = stock({ primaryStops: ['#7c3aed', '#1e1b4b'], primaryForeground: '#111111' })
    const shade = declared(css, ':root:not(.dark), :host, .light', '--xk-primary-shade')!
    expect(shade).toMatch(/^rgb\(255 255 255 \/ /)
    for (const color of samples([parseHex('#7c3aed')!, parseHex('#1e1b4b')!])) {
      expect(contrast(mix(color, [255, 255, 255], shadeOf(shade)), parseHex('#111111')!)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the solid primary readable on its own 10 % tints, and on a dark page set alone', () => {
    const css = stock({ primaryStops: STOPS, colors: { background: '#111111' } })
    const light = parseHex(declared(css, ':root, :host, .light, .dark', '--ui-primary')!)!
    const page = parseHex('#111111')!
    expect(contrast(light, page)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(light, mix(page, light, 0.1))).toBeGreaterThanOrEqual(4.5)
    const stockCss = stock({ primaryStops: STOPS })
    const primary = parseHex(declared(stockCss, ':root, :host, .light, .dark', '--ui-primary')!)!
    for (const surface of ['#ffffff', '#f1f5f9']) {
      expect(contrast(primary, mix(parseHex(surface)!, primary, 0.1))).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('leaves a theme with only primaryGradient as it was: no derived primary, shade or accent', () => {
    const css = stock({ primaryGradient: 'linear-gradient(135deg, #7c3aed, #c026d3)' })
    expect(css).not.toContain('--ui-primary')
    expect(css).not.toContain('--xk-primary-shade:')
    expect(css).not.toContain('--xk-accent-gradient:')
    // Stops with an explicit gradient: the gradient paints the fills, so no shade is computed from the stops.
    const both = stock({ primaryStops: ['#1e1b4b', '#312e81'], primaryGradient: 'linear-gradient(#fde68a, #fef3c7)' })
    expect(both).not.toContain('--xk-primary-shade:')
    expect(both).toContain('--xk-accent-gradient:')
  })

  it('holds accent headings to 4.5:1 when a small root font size makes them normal text', () => {
    const css = stock({ primaryStops: ['#c4b5fd', '#ec4899'], fontSizeBase: '75%' })
    for (const stop of accentStops(declared(css, ':root:not(.dark), :host, .light', '--xk-accent-gradient'))) {
      expect(contrast(stop, [255, 255, 255])).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('moves accent heading and border stops to 3:1 on the page, also over the theme background', () => {
    const css = stock({ primaryStops: ['#c4b5fd', '#ec4899'], colors: { background: '#fafaf9' }, colorsDark: { background: '#000000' } })
    for (const [scope, surfaces] of [
      // The theme sets only the page colour: it stands for the raised surface too.
      [':root:not(.dark), :host, .light', ['#fafaf9']],
      ['.dark', ['#000000']],
    ] as const) {
      const stops = accentStops(declared(css, scope, '--xk-accent-gradient'))
      expect(stops).toHaveLength(9)
      for (const stop of stops) {
        for (const surface of surfaces) {
          expect(contrast(stop, parseHex(surface)!)).toBeGreaterThanOrEqual(3)
        }
      }
    }
    expect(css).toContain('.xk-accent-text { background-image: var(--xk-accent-gradient, var(--xk-primary-gradient)); -webkit-background-clip: text; background-clip: text;')
    expect(css).toContain('.xk-accent-border::before { content: ""; position: absolute;')
    expect(css).toContain('border-radius: inherit;')
    expect(css).toContain('@media (forced-colors: active)')
  })

  it('keeps an explicit primary for both modes and the stock look without a gradient', () => {
    const css = stock({ primaryStops: STOPS, primary: '#6d28d9' })
    expect(declared(css, ':root, :host, .light, .dark', '--ui-primary')).toBe('#6d28d9')
    expect(declared(css, '.dark', '--ui-primary')).toBeUndefined()
    expect(stock({ primary: '#6d28d9' })).not.toContain('xk-accent')
  })

  it('refuses stops that are not 2 to 5 hex colours', () => {
    for (const bad of [['#7c3aed'], ['#7c3aed', 'red'], ['#7c3aed', '#7c3aed; } body {'], Array(6).fill('#7c3aed'), '#7c3aed', [1, 2]]) {
      expect(stock({ primaryStops: bad }), JSON.stringify(bad)).toBe('')
    }
  })
})
