import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // en dev : /api est relayé vers l'API locale (même origine, pas de CORS)
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
