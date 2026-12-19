import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  root: 'game',
  server: {
    fs: { deny: ['**/archive/**', '**/.git/**', '**/.env*', '**/*.{crt,pem}'] },
    watch: { ignored: ['**/archive/**'] },
  },
  build: { outDir: resolve('dist'), emptyOutDir: true },
})
