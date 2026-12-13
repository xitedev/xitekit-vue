# Theme tokens

The theme is client-side: the app passes it to `createXitekit({ theme })`. The server never sends one, and the spec does not define one. Every token is optional, and an unset token keeps the stock Nuxt UI look, with one exception: light-mode status colours use darker shades for WCAG AA contrast (`statusShades`). `themeCss({ statusShades: 'stock' })` is `''`.

```ts
createXitekit({
  theme: {
    primaryStops: ['#7c3aed', '#a855f7', '#ec4899'],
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

`createXitekit` writes the style sheet into `<style data-xk-theme>` in the document head, and reuses one a server-rendered page already has. `createXitekit({ cspNonce })` puts the document's CSP nonce on that element only (read the nonce from an element's `nonce` property, for example `document.querySelector('meta[property="csp-nonce"]')?.nonce`, never from a `content` attribute). It does not make a nonce-only `style-src` work on its own: Nuxt UI injects its own colour `<style>` and components set `style` attributes, so such a policy still needs `'unsafe-inline'` for styles (or `style-src-attr` plus a nonce for Nuxt UI's sheet). For server rendering, or a CSP without `'unsafe-inline'` and without nonces, put `themeCss(theme)` into the host's own CSS file instead and leave `theme` out of `createXitekit`.

The playground shows the token API with `?theme=tokens` on any page (for example `/mock/form-all?theme=tokens`).

## Tokens

| Token | Values | Stock | CSS |
|---|---|---|---|
| `primary` | a colour | the readable middle stop, else Nuxt UI's primary | `--ui-primary` (light and dark) |
| `primaryDark` | a colour | `primary` | `--ui-primary` in `.dark` |
| `primaryStops` | 2 to 5 hex colours | none | the gradient (135deg), `--ui-primary` from the middle stop, the shade and accent gradient (see "Gradient primary") |
| `primaryStopsDark` | 2 to 5 hex colours | `primaryStops` | the same in `.dark` |
| `primaryGradient` | a CSS gradient | from `primaryStops` | `--xk-primary-gradient` on solid primary surfaces |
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

## Gradient primary

```ts
createXitekit({ theme: { primaryStops: ['#7c3aed', '#a855f7', '#ec4899'] } })
```

| Where | Paint |
|---|---|
| Fills: primary buttons, badges, active nav and tab bars, selected states, progress bars, switches, checked boxes, calendar days, the auth brand panel, anything with `bg-primary` | the gradient, under a shade layer |
| Accent headings (`xk-accent-text`, large text only: 24px, or 18.66px bold) | the accent gradient as text (`background-clip: text`) |
| Accent borders (`xk-accent-border`) | the accent gradient in a masked `::before`, so rounded corners stay rounded (`border-image` would square them); width `--xk-accent-border-width`, default 1px |
| Small text, links, form borders, focus rings, chart lines, icons, tints | the solid `--ui-primary` |

What keeps it readable, per mode (all of it derived from `primaryStops` / `primaryStopsDark` only):

- `--ui-primary` is the middle stop (the mean of the two middle ones for an even count), moved toward black or white, whichever needs less, until it reaches 4.5:1 on `background` and `backgroundElevated` and on Nuxt UI's 10 % primary tints over them (soft badges and buttons, the active nav pill). The surfaces are the theme's hex values (one set alone stands for both), else the lightest and darkest common Nuxt UI neutrals. An explicit `primary` wins and covers dark mode too, as before.
- `--xk-primary-shade`: a see-through black layer (white for a dark `primaryForeground`) laid over the gradient on fills, just strong enough for `primaryForeground` to reach 4.5:1 on every colour of the gradient (the stops and points between them) and under the hover brightening. `transparent` when the stops already pass. It needs a `#rgb` / `#rrggbb` `primaryForeground` (default `#fff`); another syntax gets no shade, with a development warning.
- `--xk-accent-gradient`: the gradient's colours moved to 3:1 on the page (WCAG 1.4.3 large text, 1.4.11 non-text), drawn left to right with evenly spaced stops, for accent headings and borders. With `fontSizeBase` below 16px / 100 % the headings are no longer large text, so it is held to 4.5:1.

A theme with only `primaryGradient` keeps its old meaning: nothing is derived, and its contrast is the app's. With both, the explicit gradient paints the fills (so no shade is computed for it), and the stops still give `--ui-primary` and the accent gradient.

Accent text: `xk-accent-text` makes the text transparent over the gradient, so keep it on large headings (the auth page title uses it, with `w-fit` so the gradient spans the text, not the row). Under forced colours it falls back to `CanvasText`, and in print to the text colour.

Accent border: `xk-accent-border` draws the ring in the element's `::before`, just outside its padding box, masked to the border width. Give the element `border border-primary` (the solid fallback) of the same width as `--xk-accent-border-width` (default 1px), no `overflow-hidden`, and keep its `::before` free.

Not adjusted on purpose: dark-mode fills without text (a switch track, a progress bar) stay as dark as the shade makes them; their state also shows by the knob position or the value text. Pass lighter `primaryStopsDark` for brighter dark-mode fills.

## Values the theme refuses

A theme value lands in a style sheet, so the same filter guards every token:

- no `;`, `{`, `}`, `<`, `>`, `\`, quotes, `@`, `!`, line breaks or comments;
- no `url(`, `image(`, `image-set(` or `element(`;
- parentheses balanced, at most 512 characters;
- colours: hex, `rgb()`/`hsl()`/`hwb()`/`lab()`/`lch()`/`oklab()`/`oklch()`/`color()` without nested parentheses, `var(--name)` without a fallback, or a single word. The word is not checked against the CSS colour names: a misspelt one leaves the property unset in the browser. `color-mix()`, `light-dark()` and relative colours are refused;
- enumerated tokens (`radius`, `density`, `shadows`): only the values above;
- `primaryStops`, `primaryStopsDark`: 2 to 5 `#rgb` or `#rrggbb` strings, else the whole list is left out.

A refused value is left out: the rest of the theme still applies, and development builds warn in the console (`[xitekit] theme.<token> is not used`) each time the theme is turned into CSS. Unknown colour keys are ignored with a warning too.

## Contrast

The stock colours are Nuxt UI's, and the accessibility checks (axe in e2e) cover them in light and dark mode. With `primaryStops`, the primary colours are computed to pass (see "Gradient primary"). Everything else an app changes is its own to check: text on `background` and on `backgroundElevated` needs at least 4.5:1 (WCAG AA), and an explicit `primary`, `primaryGradient` or `primaryForeground` needs the same.

## Explicit gradient (`primaryGradient`)

`theme` also takes an explicit CSS gradient, which makes the primary colour a gradient for the whole app (the host's own Nuxt UI components included):

```ts
const xitekit = createXitekit({
  theme: {
    primaryGradient: 'linear-gradient(135deg, #7c3aed, #c026d3)',
    // Optional solid fallback (sets `--ui-primary`, light and dark).
    primary: '#7c3aed',
  },
})
```

The gradient (`--xk-primary-gradient`) paints the solid primary surfaces Nuxt UI draws with `bg-primary`: solid buttons, badges and alerts, progress bars, checked checkboxes and switches, selected calendar days, the highlight bar of a navigation menu (`highlight`; the default active pill keeps `text-primary`), and stepper and timeline indicators. Text on it uses `primaryForeground` (white by default); a hover brightens it. Everything a gradient cannot paint keeps the solid `--ui-primary`: text, links, borders, focus rings and tints (`bg-primary/10`, soft and subtle variants). `primaryGradientDark` and `primaryDark` set dark mode; each defaults to its light value. Set `primary` to a colour inside the gradient so text and rings match it; it changes `--ui-primary` only, not the `primary-50…950` shades.

Only CSS gradients (`linear-`, `radial-`, `conic-`, `repeating-`) and plain colours are taken, with no `url()`, quotes or anything that could end the style sheet; a refused value is skipped (a development build warns). The rules sit in `@layer components`, so a utility on the element (`bg-none`) still wins, and expect Tailwind without a class `prefix`. The style element (`<style data-xk-theme>`) is added to `<head>` on install in the browser; a server-rendered app puts `themeCss(theme)` in such an element itself, which install then reuses.

## Motion

Short CSS enter animations, with no animation library:
- Rows that a reload adds to the page rise in (by record key). Nothing animates on first render, on a page, sort or filter change that keeps no row, or when rows only move.
- The rows dim while a table reload takes longer than a moment.
- A changed stat value rises in.
- Field errors and form alerts rise in.
- The auth form rises in, and the theme switch knob springs.
- The command palette opens with a scale-in, and its highlighted item slides a hair to the side.

They use Nuxt UI's own keyframes and Tailwind's `motion-safe:` / `motion-reduce:` variants, so `prefers-reduced-motion` turns them off. `createXitekit({ motion: false })` turns these off for everyone. Modals, slideovers, toasts and menus keep Nuxt UI's own transitions, which this option does not change.
