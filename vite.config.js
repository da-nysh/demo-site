import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const downloaderApi = process.env.JOYREACTOR_API_ORIGIN || 'http://localhost:8787'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    proxy: {
      '/api/scan': downloaderApi,
      '/api/download': downloaderApi,
      '/api/preview': downloaderApi,
      '/api/import': downloaderApi,
    },
  },
})
