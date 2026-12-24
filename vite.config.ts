import { copyFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defaultClientConditions, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { hostedApps } from './build/hosted-app.ts'

// GitHub Pages serves project sites from /<repo-name>/. The deploy workflow sets
// BASE_PATH from the repository name, so renaming the repo keeps working.
const base = process.env.BASE_PATH ?? '/Life-Dashboard/'

/** GitHub Pages has no rewrites: it serves 404.html for deep links such as /habits. */
const spaFallback: Plugin = {
  name: 'spa-fallback',
  apply: 'build',
  writeBundle({ dir }) {
    if (dir) copyFileSync(`${dir}/index.html`, `${dir}/404.html`)
  },
}

const versionOf = (file: string) => (JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as { version: string }).version

export default defineConfig({
  base,
  define: { __ORBIT_VERSION__: JSON.stringify(versionOf('./package.json')), __PLATEFUL_VERSION__: JSON.stringify(versionOf('./vendor/plateful/package.json')),
    // Tempo keeps its version in js/version.js: self.APP_VERSION = '1.8'
    __TEMPO_VERSION__: JSON.stringify(/APP_VERSION = '([^']+)'/.exec(readFileSync(new URL('./vendor/tempo/js/version.js', import.meta.url), 'utf8'))![1]),
    // Tally keeps its version at the top of assets/app.js: const APP_VERSION = '1.44.1'
    __TALLY_VERSION__: JSON.stringify(/APP_VERSION = '([^']+)'/.exec(readFileSync(new URL('./vendor/tally/assets/app.js', import.meta.url), 'utf8'))![1]) },
  worker: { format: 'es' },
  resolve: {
    // Plateful's photo reader fetches its runtime from Plateful's own site instead of bundling a copy.
    conditions: ['onnxruntime-web-use-extern-wasm', ...defaultClientConditions],
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [hostedApps(), react(), spaFallback],
  // Real light-dark(): the build's stand-in for older browsers breaks when an app inherits the theme.
  // Hosting apps needs @scope, so older browsers are out anyway.
  build: { cssTarget: ['chrome123', 'safari17.5', 'firefox128'] },
  test: { environment: 'jsdom' },
})
