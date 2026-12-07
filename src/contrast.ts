/**
 * WCAG 2 contrast arithmetic for the theme (docs/theme.md, "Contrast"):
 * relative luminance, contrast ratio, and the smallest shift of a colour
 * toward black or white that reaches a ratio. Hex colours only.
 */

export type Rgb = readonly [number, number, number]

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

/** `#rgb` or `#rrggbb` as 0–255 channels; anything else is `undefined`. */
export function parseHex(text: string): Rgb | undefined {
  if (!HEX.test(text)) {
    return undefined
  }
  const hex = text.length === 4 ? [...text.slice(1)].map((digit) => digit + digit).join('') : text.slice(1)
  return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb
}

export function toHex(color: Rgb): string {
  return `#${color.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

/** Every `#rgb` / `#rrggbb` colour in a CSS value, in order. */
export function hexColors(text: string): Rgb[] {
  return (text.match(/#[0-9a-f]{3,8}\b/gi) ?? []).map(parseHex).filter((color): color is Rgb => color !== undefined)
}

function linear(channel: number): number {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/** `color` with `amount` (0–1) of `toward` laid over it. */
export function mix(color: Rgb, toward: Rgb, amount: number): Rgb {
  return color.map((channel, index) => channel + (toward[index]! - channel) * amount) as unknown as Rgb
}

export const BLACK: Rgb = [0, 0, 0]
export const WHITE: Rgb = [255, 255, 255]

// Searched against a hair more than asked, so 8-bit rounding in the browser cannot drop below it.
const MARGIN = 0.05

/** Every colour of an sRGB gradient through `stops`: the stops and 7 points between each pair. */
export function samples(stops: readonly Rgb[]): Rgb[] {
  const out: Rgb[] = [stops[0]!]
  for (let at = 1; at < stops.length; at += 1) {
    for (let step = 1; step <= 8; step += 1) {
      out.push(mix(stops[at - 1]!, stops[at]!, step / 8))
    }
  }
  return out
}

/** CSS `filter: brightness(factor)` on a colour. */
export function brightness(color: Rgb, factor: number): Rgb {
  return color.map((channel) => Math.min(255, channel * factor)) as unknown as Rgb
}

/**
 * The smallest amount of `toward` (in hundredths) laid over every colour so
 * each reaches `ratio` against every one of `against`, also after each of
 * `filters`; `undefined` when even the full shift does not.
 */
export function overlayFor(colors: readonly Rgb[], toward: Rgb, against: readonly Rgb[], ratio: number, filters: readonly ((color: Rgb) => Rgb)[] = [(color) => color]): number | undefined {
  for (let step = 0; step <= 100; step += 1) {
    const amount = step / 100
    const ok = colors.every((color) => filters.every((filter) => against.every((other) => contrast(filter(mix(color, toward, amount)), other) >= ratio + MARGIN)))
    if (ok) {
      return amount
    }
  }
  return undefined
}

/**
 * `color` moved toward black or white, whichever needs less, just enough to
 * reach `ratio` against every surface `against(candidate)` gives (a tint of
 * the candidate itself can be one of them); the best reachable colour when
 * neither direction gets there.
 */
export function readable(color: Rgb, against: (candidate: Rgb) => readonly Rgb[], ratio: number): Rgb {
  let best: { color: Rgb; worst: number } | undefined
  for (let step = 0; step <= 100; step += 1) {
    for (const toward of [BLACK, WHITE]) {
      const candidate = mix(color, toward, step / 100)
      const worst = Math.min(...against(candidate).map((other) => contrast(candidate, other)))
      if (worst >= ratio + MARGIN) {
        return candidate
      }
      if (best === undefined || worst > best.worst) {
        best = { color: candidate, worst }
      }
    }
  }
  return best!.color
}
