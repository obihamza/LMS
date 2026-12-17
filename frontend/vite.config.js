import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, import.meta.dirname, ['API_URL', 'VITE_API_URL'])
  const target = env.API_URL
  const prefix = (env.VITE_API_URL || '/api').replace(/\/+$/, '')
  if (!/^\/[\w-]+(?:\/[\w-]+)*$/.test(prefix)) {
    throw new Error('VITE_API_URL must be a same-origin path. Set the Laravel origin in API_URL.')
  }
  if (command === 'serve' && !target) throw new Error('Set API_URL in frontend/.env (see .env.example).')
  const proxy = {
    [prefix]: { target, rewrite: path => '/api' + path.slice(prefix.length) },
    '/sanctum': { target },
  }
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    build: {
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'charts', test: /node_modules[\\/](recharts|d3-|victory)/ }] } },
      },
    },
  }
})
