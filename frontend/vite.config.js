import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In development, forward /api requests to Django
    proxy: { '/api': 'http://localhost:8000' },
  },
  test: { environment: 'jsdom' },
})
