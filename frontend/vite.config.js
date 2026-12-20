import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
}
const proxy = { '/api': { target: 'http://127.0.0.1:8080', changeOrigin: true } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true, proxy, headers
  },
  // Use the same API proxy/port in the compiled demo, not Vite's default 4173.
  // Dev hot-reload requires different script rules; CSP is for preview only.
  preview: {
    host: '127.0.0.1', port: 5173, strictPort: true, proxy,
    headers: {
      ...headers,
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    }
  }
})
