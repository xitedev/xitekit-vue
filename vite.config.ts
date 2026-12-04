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
      // own `ui()` Vite plugin and theme.
      external: (id) => /^(vue|@inertiajs\/vue3|@nuxt\/ui|tailwindcss)(\/|$)/.test(id),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
