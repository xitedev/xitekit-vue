import { badgeColor } from '../dashboard/cells'

/**
 * Chart colors come from the theme's CSS variables (Nuxt UI `--ui-*`), read
 * once per render and on a color-mode change. A series `color` is a token
 * (`success`, `danger`, ...), never a raw CSS color (D78).
 */
export interface ChartTheme {
  tokens: Record<string, string>
  palette: string[]
  text: string
  muted: string
  border: string
  grid: string
  background: string
  hover: string
  onColor: string
  decal: string
  /** The page's font: text is measured with it, so labels and legend items do not overlap. */
  font: string
}

const TOKENS = ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'] as const

export const FALLBACK_THEME: ChartTheme = {
  tokens: { primary: '#22c55e', secondary: '#3b82f6', success: '#22c55e', info: '#3b82f6', warning: '#f59e0b', error: '#ef4444', neutral: '#737373' },
  palette: ['#22c55e', '#3b82f6', '#8b5cf6', '#f59e0b', '#f43f5e', '#06b6d4'],
  text: '#404040',
  muted: '#737373',
  border: '#e5e5e5',
  grid: '#e5e5e5',
  background: '#ffffff',
  hover: 'rgba(115, 115, 115, 0.08)',
  onColor: '#ffffff',
  decal: 'rgba(255, 255, 255, 0.35)',
  font: 'sans-serif',
}

let probe: CanvasRenderingContext2D | null | undefined

/**
 * A CSS color as `rgba(...)`: the theme uses `oklch()`, which the chart
 * library cannot blend for hover and area fills. Painted on a 1×1 canvas;
 * where there is no canvas the value is used as it is.
 */
function toRgb(color: string): string {
  if (probe === undefined) {
    try {
      probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    } catch {
      probe = null
    }
  }
  if (probe === null || color === '') {
    return color
  }
  try {
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = '#000'
    probe.fillStyle = color
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
    return `rgba(${r}, ${g}, ${b}, ${Math.round(((a ?? 255) / 255) * 1000) / 1000})`
  } catch {
    return color
  }
}

/** The chart theme as the element sees it (its color mode included). */
export function readChartTheme(element: Element): ChartTheme {
  const style = (element.ownerDocument.defaultView ?? window).getComputedStyle(element)
  const read = (name: string, fallback: string) => {
    const value = style.getPropertyValue(name).trim()
    return value === '' ? fallback : toRgb(value)
  }
  const tokens = Object.fromEntries(TOKENS.map((token) => [token, read(`--ui-${token}`, FALLBACK_THEME.tokens[token]!)]))
  // Violet (`--ui-chart-3`) last: it sits next to many primaries.
  const palette = [1, 2, 4, 5, 6, 3].map((number) => read(`--ui-chart-${number}`, FALLBACK_THEME.palette[number - 1]!))
  return {
    tokens,
    palette,
    text: read('--ui-text', FALLBACK_THEME.text),
    muted: read('--ui-text-muted', FALLBACK_THEME.muted),
    border: read('--ui-border-accented', FALLBACK_THEME.border),
    grid: read('--ui-border', FALLBACK_THEME.grid),
    background: read('--ui-bg', FALLBACK_THEME.background),
    hover: FALLBACK_THEME.hover,
    onColor: read('--ui-text-inverted', FALLBACK_THEME.onColor),
    decal: FALLBACK_THEME.decal,
    font: style.fontFamily.trim() === '' ? FALLBACK_THEME.font : style.fontFamily,
  }
}

/** The color of series `index`: its token when sent, else the palette in turn. */
export function seriesColor(token: string | undefined, index: number, theme: ChartTheme): string {
  if (token !== undefined) {
    return theme.tokens[badgeColor(token)] ?? theme.tokens.neutral!
  }
  return theme.palette[index % theme.palette.length]!
}
