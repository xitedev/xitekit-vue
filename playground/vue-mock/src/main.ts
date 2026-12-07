import './assets/css/main.css'
import type { DefineComponent } from 'vue'
import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createXitekit, defineRegistry, type XitekitTheme } from '@xitedev/xitekit'
import PriceSparkline from './blocks/PriceSparkline.vue'
import ColorPicker from './fields/ColorPicker.vue'
import { createApp, h } from 'vue'

const pages = import.meta.glob<DefineComponent>('./pages/**/*.vue')

// `?theme=tokens` shows the token API (docs/theme.md); the default keeps the stock look plus the gradient.
const TOKEN_THEME: XitekitTheme = {
  radius: 'lg',
  density: 'compact',
  fontSans: 'system-ui, sans-serif',
  shadows: 'none',
  colors: { success: '#15803d', danger: '#b91c1c', background: '#fafaf9', border: '#e7e5e4' },
  colorsDark: { success: '#4ade80', danger: '#f87171', background: '#0c0a09', border: '#292524' },
}
const tokens = new URLSearchParams(window.location.search).get('theme') === 'tokens' ? TOKEN_THEME : {}

const xitekit = createXitekit({
  registry: defineRegistry({ fieldComponents: { ColorPicker }, blockComponents: { PriceSparkline } }),
  onClientEvent: (name) => console.info(`[playground] client event: ${name}`),
  theme: {
    // The gradient, a readable solid primary and every contrast adjustment follow from the stops.
    primaryStops: ['#7c3aed', '#a855f7', '#ec4899'],
    ...tokens,
  },
  userMenu: [
    { label: 'auth.profile.title', href: '/auth/profile-edit', icon: 'i-lucide-user' },
    { label: 'auth.profile.password', href: '/auth/profile-password', icon: 'i-lucide-key-round' },
  ],
  auth: {
    logo: '/brand/demo-logo.svg',
    panelLogo: '/brand/demo-logo-white.svg',
    tagline: 'Every price, one place.',
    description: 'Synthetic data only: this playground runs against a mock Inertia host.',
  },
})

createInertiaApp({
  title: (title) => (title ? `${title} · xitekit` : 'xitekit playground'),
  resolve: (name) => {
    const page = xitekit.resolve(name)
    if (page) {
      return page
    }
    const loader = pages[`./pages/${name}.vue`]
    if (!loader) {
      throw new Error(`Unknown Inertia page: ${name}`)
    }
    return loader()
  },
  setup({ el, App, props, plugin }) {
    createApp({ render: () => h(App, props) })
      .use(plugin)
      .use(ui)
      .use(xitekit)
      .mount(el)
  },
})
