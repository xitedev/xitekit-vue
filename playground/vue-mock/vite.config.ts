import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { defineConfig } from 'vite'
import { inertiaMockHost } from './inertia-mock-host'

export default defineConfig({
  plugins: [
    vue(),
    ui({
      router: 'inertia',
    }),
    inertiaMockHost(),
  ],
  resolve: {
    alias: {
      '@xitedev/xitekit': fileURLToPath(new URL('../../src/index.ts', import.meta.url)),
    },
  },
  build: {
    // One chunk with Vue, Inertia and Nuxt UI is fine for a local mock host.
    chunkSizeWarningLimit: 1500,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
})
