import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: { build: { rollupOptions: { external: [/^node:/] } } },
  preload: { build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } } },
  renderer: {
    plugins: [
      react(),
      {
        // Server dev butuh script inline dan websocket; hasil build tidak.
        name: 'strict-csp',
        apply: 'build',
        transformIndexHtml: (html) =>
          html.replace("script-src 'self' 'unsafe-inline'", "script-src 'self'").replace(' ws://localhost:*', '')
      }
    ]
  }
})
