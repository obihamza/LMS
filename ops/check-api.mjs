import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../frontend/', import.meta.url))
const resolve = createRequire(new URL('../frontend/package.json', import.meta.url)).resolve
const { createServer } = await import(pathToFileURL(resolve('vite')))
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false },
  cacheDir: 'node_modules/.vite-api-check',
  optimizeDeps: { noDiscovery: true, include: [] },
})

try {
  await server.listen()
  const origin = server.resolvedUrls.local[0]
  const prefix = (server.config.env.VITE_API_URL || '/api').replace(/\/+$/, '')
  for (const path of [prefix + '/home', prefix + '/catalog', '/sanctum/csrf-cookie']) {
    const response = await fetch(new URL(path, origin), {
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    })
    if (path === '/sanctum/csrf-cookie') {
      assert.equal(response.status, 204, path)
      assert.match(response.headers.get('set-cookie') || '', /XSRF-TOKEN=/)
    } else {
      assert.equal(response.status, 200, path)
      await response.json()
    }
    console.log(path, response.status)
  }
} finally {
  await server.close()
}
