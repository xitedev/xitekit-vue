import './assets/css/main.css'
import type { DefineComponent } from 'vue'
import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createXitekit, defineRegistry } from '@xitedev/xitekit'
import PriceSparkline from './blocks/PriceSparkline.vue'
import ColorPicker from './fields/ColorPicker.vue'
import { createApp, h } from 'vue'

const pages = import.meta.glob<DefineComponent>('./pages/**/*.vue')

const xitekit = createXitekit({
  registry: defineRegistry({ fieldComponents: { ColorPicker }, blockComponents: { PriceSparkline } }),
  onClientEvent: (name) => console.info(`[playground] client event: ${name}`),
  theme: {
    primaryGradient: 'linear-gradient(135deg, #7c3aed 0%, #a21caf 55%, #db2777 100%)',
    primary: '#7c3aed',
    primaryDark: '#a78bfa',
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
