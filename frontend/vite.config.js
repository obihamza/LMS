import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { API_URL = 'http://127.0.0.1:8000' } = loadEnv(mode, import.meta.dirname, 'API_URL')
  const proxy = { '/api': { target: API_URL } }

  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
