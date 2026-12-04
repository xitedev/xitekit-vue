import './assets/css/main.css'
import type { DefineComponent } from 'vue'
import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createApp, h } from 'vue'

const pages = import.meta.glob<DefineComponent>('./pages/**/*.vue')

createInertiaApp({
  title: (title) => (title ? `${title} · xitekit` : 'xitekit playground'),
  resolve: (name) => {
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
      .mount(el)
  },
})
