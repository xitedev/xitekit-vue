# Theme tokens

The theme is client-side: the app passes it to `createXitekit({ theme })`. The server never sends one, and the spec does not define one. Every token is optional, and an unset token keeps the stock Nuxt UI look, with one exception: light-mode status colours use darker shades for WCAG AA contrast (`statusShades`). `themeCss({ statusShades: 'stock' })` is `''`.

```ts
createXitekit({
  theme: {
    primaryGradient: 'linear-gradient(135deg, #7c3aed, #db2777)',
    primary: '#7c3aed',
    primaryDark: '#a78bfa',
    radius: 'lg',
    density: 'compact',
    fontSans: 'Inter, system-ui, sans-serif',
    fontMono: 'JetBrains Mono, ui-monospace, monospace',
    fontSizeBase: '93.75%',
    shadows: 'none',
    colors: { success: '#15803d', danger: '#b91c1c', background: '#fafaf9' },
    colorsDark: { success: '#4ade80', danger: '#f87171', background: '#0c0a09' },
  },
})
```

`createXitekit` writes the style sheet into `<style data-xk-theme>` in the document head, and reuses one a server-rendered page already has. For server rendering, or a CSP without `style-src 'unsafe-inline'`, put `themeCss(theme)` into the host's own CSS file instead and leave `theme` out of `createXitekit`.

The playground shows the token API with `?theme=tokens` on any page (for example `/mock/form-all?theme=tokens`).

## Tokens

| Token | Values | Stock | CSS |
|---|---|---|---|
| `primary` | a colour | Nuxt UI's primary | `--ui-primary` (light and dark) |
| `primaryDark` | a colour | `primary` | `--ui-primary` in `.dark` |
| `primaryGradient` | a CSS gradient | none | `--xk-primary-gradient` on solid primary surfaces |
| `primaryGradientDark` | a CSS gradient | `primaryGradient` | the gradient in `.dark` |
| `primaryForeground` | a colour | `#fff` with a gradient | text and icons on the gradient |
| `radius` | `none`, `sm`, `md`, `lg`, `xl`, `full` | `md` (0.25rem) | `--ui-radius`: 0, 0.125rem, 0.25rem, 0.375rem, 0.5rem, 1rem |
| `density` | `compact`, `comfortable`, `spacious` | `comfortable` | `--spacing`: 0.225rem, unset, 0.275rem |
| `fontSans` | a font stack | Tailwind's | `--font-sans` |
| `fontMono` | a font stack | Tailwind's | `--font-mono` |
| `fontSizeBase` | `12px`–`20px` or `75%`–`125%` | the browser's | `font-size` of `:root` |
| `shadows` | `default`, `none` | `default` | `none` sets `--tw-shadow` and `--tw-inset-shadow` to `0 0 #0000` on every element |
| `statusShades` | `accessible`, `stock` | `accessible` | light-mode status colours from shades 700/800 (`docs/a11y.md`); `stock` keeps Nuxt UI's 500 |
| `colors` | the colour set below | Nuxt UI's | light mode |
| `colorsDark` | the colour set below | Nuxt UI's | dark mode (`.dark`) |

**Radius.** Nuxt UI derives every corner from `--ui-radius` (`rounded-xs` is 0.5×, `rounded-sm` 1×, `rounded-md` 1.5×, `rounded-lg` 2×, `rounded-xl` 3×), so one token rounds buttons, inputs, checkboxes, cards, menus and dialogs alike. `full` is the roundest setting, not a pill radius: buttons and inputs come close to pills, while cards and dialogs stay rounded rectangles and checkboxes stay square-ish.

**Density.** Tailwind v4 computes its numeric spacing utilities (`p-*`, `gap-*`, `h-*`, `w-*`, `size-*`, margins, offsets, translates, and numeric line heights such as `leading-6`) from `--spacing`. The density changes it about ±10 %, which tightens or loosens table rows, form fields, controls, icons, avatars, cards, and the host's own Tailwind layout too. It does not touch `max-w-*` widths, arbitrary values, the header height or the container width. Sizes can land on fractional pixels. Font sizes do not change; use `fontSizeBase` for those.

**Fonts.** A stack is family names separated by commas: letters, digits, spaces, `-` and `_`. One-word families (`Inter`, `system-ui`, `-apple-system`) stay bare, and the rest are quoted by the library (`Source Sans 3` becomes `"Source Sans 3"`). Quotes in the value, `url()`, `@import` and `@font-face` are refused, so the theme never loads a font from anywhere and the host's CSP (`font-src 'self'`) holds. Self-host the font files in the app's own CSS and name the family here.

**Font size.** `fontSizeBase` sets the root font size. Everything sized in `rem` follows it, which covers text, spacing and controls, but not `rem` media-query breakpoints. Prefer a percentage (`93.75%` is 15px at the browser default): a `px` value overrides the user's own browser font size.

**Shadows.** `none` gives a flat look: every `shadow-*` and `inset-shadow-*` utility draws nothing, so menus, popovers, dialogs and cards keep their borders and rings but lose their shadows. Tailwind writes the shadow sizes into the utilities themselves, so the theme overrides the per-element `--tw-shadow` with an unlayered rule.

**Motion** stays with `src/motion.ts` rather than becoming a theme token: `createXitekit({ motion: false })` turns the enter animations off, and every animation already respects `prefers-reduced-motion`. A second switch in the theme would only duplicate that one.

### Colour sets

| Key | Nuxt UI token | Where it shows |
|---|---|---|
| `secondary` | `--ui-secondary` | secondary buttons and badges |
| `success` | `--ui-success` | success toasts, alerts, badges, `success` cell tones and deltas |
| `info` | `--ui-info` | info toasts and badges |
| `warning` | `--ui-warning` | warning toasts, alerts and `warning` tones |
| `danger` | `--ui-error` | errors, danger confirmations, field errors, `danger` tones |
| `background` | `--ui-bg` | the page |
| `backgroundMuted` | `--ui-bg-muted` | muted panels and inputs |
| `backgroundElevated` | `--ui-bg-elevated` | table stripes, the filter panel, menus, hovers |
| `backgroundAccented` | `--ui-bg-accented` | pressed and accented surfaces |
| `border` | `--ui-border` | borders and dividers |
| `borderMuted` | `--ui-border-muted` | soft dividers |
| `borderAccented` | `--ui-border-accented` | input borders, strong dividers |
| `text` | `--ui-text` | body text |
| `textMuted` | `--ui-text-muted` | hints, descriptions, captions |
| `textHighlighted` | `--ui-text-highlighted` | headings, values |

`colors` applies in light mode and `colorsDark` in dark mode. A colour left out of one set keeps Nuxt UI's colour in that mode, because light colours are rarely right in dark mode: stock dark mode uses lighter status shades and dark text on solid status surfaces. Focus rings follow `primary`.

Pasted inside a shadow root, `themeCss()` gives `:host` the light set, as Nuxt UI's own variables do.

## Values the theme refuses

A theme value lands in a style sheet, so the same filter guards every token:

- no `;`, `{`, `}`, `<`, `>`, `\`, quotes, `@`, `!`, line breaks or comments;
- no `url(`, `image(`, `image-set(` or `element(`;
- parentheses balanced, at most 512 characters;
- colours: hex, `rgb()`/`hsl()`/`hwb()`/`lab()`/`lch()`/`oklab()`/`oklch()`/`color()` without nested parentheses, `var(--name)` without a fallback, or a single word. The word is not checked against the CSS colour names: a misspelt one leaves the property unset in the browser. `color-mix()`, `light-dark()` and relative colours are refused;
- enumerated tokens (`radius`, `density`, `shadows`): only the values above.

A refused value is left out: the rest of the theme still applies, and development builds warn in the console (`[xitekit] theme.<token> is not used`) each time the theme is turned into CSS. Unknown colour keys are ignored with a warning too.

## Contrast

The stock colours are Nuxt UI's, and the accessibility checks (axe in e2e) cover them in light and dark mode. An app that changes colours owns their contrast: text on `background` and on `backgroundElevated` needs at least 4.5:1 (WCAG AA), and `primaryForeground` on the gradient needs the same.
