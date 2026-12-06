import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    vue(),
    ui({
      router: 'inertia',
    }),
    dts({
      // The spec types are vendored; include them so the bundled
      // dist/index.d.ts inlines them instead of pointing into vendor/.
      include: ['src', 'vendor/xitekit-spec/types'],
      bundleTypes: true,
    }),
  ],
  resolve: {
    alias: {
      '@xitedev/xitekit': fileURLToPath(new URL('./src/index.ts', import.meta.url)),
    },
  },
  // Keep `import.meta.env.DEV` in dist: the host's bundler decides whether
  // development-only warnings (D18 layout mismatch) are kept. Library mode
  // would otherwise replace it with `false` at our build time. Build only:
  // Vitest evaluates defines at runtime and sets `DEV` itself.
  define: process.env.VITEST ? {} : { 'import.meta.env.DEV': 'import.meta.env.DEV' },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      name: 'Xitekit',
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      // Peer dependencies stay external, including deep imports such as
      // `@nuxt/ui/components/Button.vue`: the host compiles Nuxt UI with its
      // own `ui()` Vite plugin and theme. `libphonenumber-js`, `uqr` and `echarts` (dependencies)
      // stay external too, so the host keeps one copy of each.
      external: (id) => /^(vue|@inertiajs\/(core|vue3)|@nuxt\/ui|reka-ui|@iconify\/vue|tailwindcss|libphonenumber-js|uqr|echarts|zrender)(\/|$)/.test(id),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
