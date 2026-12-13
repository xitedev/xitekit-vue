# Auth pages and colour mode

Sign-in, sign-up, password reset and two-factor pages use a split layout: the form on an open page on one side and, from the `lg` breakpoint up, a brand panel painted with the theme gradient (solid primary without one) on the other. Below `lg` the brand sits above the form. `auth` configures the panel:

```ts
createXitekit({
  auth: {
    logo: '/logo.svg',            // beside the brand title above the form, at every width; else layout.brand.logo
    panelLogo: '/logo-white.svg', // light variant on the gradient panel; without it the panel shows the title only
    tagline: 'Every price, one place.',
    description: 'One line under the tagline.',
    image: '/auth-preview.png', // optional picture under the text
    // aside: MyBrandPanel,     // a component of your own instead; declare its `brand` prop
    // panel: false,            // form only, no panel
  },
})
```

Pick a `logo` that reads on both light and dark backgrounds. `logo`, `panelLogo` and `image` go through the same URL check as links (a `javascript:` or `data:` URL is dropped). `tagline` and `description` are plain strings, not translated. The form rises in once on load; the theme toggle in the app header and on auth pages is a switch (`role="switch"`, checked = dark) with a sliding knob. Both use CSS transitions only and stay still under `prefers-reduced-motion`. The toggle stores the choice like Nuxt UI's colour mode (`localStorage['vueuse-color-scheme']` and the `dark` class on `<html>`), and follows changes made by the host's own Nuxt UI controls or another tab.

For an auth page of your own, register your component as the `auth` layout. It gets the page's `chrome` and `title` props, and the form in its default slot. Wrap the slot in a `<main>` landmark (the built-in layout uses Nuxt UI's `UMain`), and do not provide `LAYOUT_HEADING_KEY`, so the form keeps its `h1`.

The built-in pieces are exported for it:
- `XitekitBrand` (`brand`, `large`, `compact`). The logo is decorative (`alt=""`), so keep a title next to it.
- `XitekitControls`: the locale switcher and theme switch, honouring the server's `showLocaleSwitcher` / `showThemeToggle` and the locale count. Pass `:topbar="false"` on auth pages. Prefer it over the single pieces `XitekitThemeToggle` (`size`: `sm` or `md`) and `XitekitLocaleSwitcher`, which do not check those flags (gate them with `layoutFlags(...)` yourself).
- `useDarkMode()`: returns `{ dark, set }`. `dark` is a `Ref<boolean | undefined>`, `undefined` until mounted, and `set(dark)` stores the choice. Call it in `setup`.

Read the brand from `usePageContext().shared.value.layout.brand`. `useXitekit().options.auth` holds the built-in options only; keep app-specific values (such as your own logo files) in your layout.

```ts
import { createXitekit, defineRegistry } from '@xitedev/xitekit'
import MyAuthLayout from './MyAuthLayout.vue'

createXitekit({ registry: defineRegistry({ layouts: { auth: MyAuthLayout } }) })
```

To change only the panel, pass `auth.aside`.
