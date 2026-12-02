import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'

// X-App-Version (бриф api-gateway-clients, п. 2): короткий хеш коміту й дата збірки.
// На Vercel хеш — з VERCEL_GIT_COMMIT_SHA, локально — з git.
const хеш = (() => {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'nogit'
  }
})()
const версія = `${хеш}-${new Date().toISOString().slice(0, 10)}`

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(версія) },
})
