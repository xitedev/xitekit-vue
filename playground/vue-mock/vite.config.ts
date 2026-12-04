import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { defineConfig } from 'vite'
import { inertiaMockHost } from './inertia-mock-host.ts'

export default defineConfig({
  plugins: [
    vue(),
    ui({
      router: 'inertia',
    }),
    inertiaMockHost(),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
