import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { excludeHosted, scopePage } from './scope-css.ts'

/**
 * Turns an existing plain HTML app into a module that runs inside this one, without changing
 * its source: `import * as app from 'virtual:hosted/<folder>/<page>'`.
 *
 * The page's scripts run in one function whose `window` and `document` are stand-ins that see only
 * the app's own element (src/core/hosted.ts). Its styles apply only inside that element.
 */
const PREFIX = 'virtual:hosted/'
/** Everything the function shadows. src/core/hosted.ts provides these. */
const SHADOWED = ['window', 'document', 'addEventListener', 'removeEventListener', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'location', 'history', 'self']
/** Apps with a build step run from source: vendor/<folder>/src/main.tsx. Imported as virtual:hosted/<folder>/app. */
const ENV = 'virtual:hosted-env/'
const PWA = 'virtual:pwa-register/react'
const MIME: Record<string, string> = { '.png': 'image/png', '.svg': 'image/svg+xml' }

/**
 * Tally's buddy runs once for all of Orbit, standing on Orbit's bottom bar: virtual:hosted/tally/buddy.
 * Its page is that bar. Inside Tally itself, the buddy's scripts are left out and TallyBuddy is
 * Orbit's buddy, so Tally still drives it (its month, celebrating, on or off).
 */
const BUDDY_SCRIPTS = /^assets\/buddy(-acts)?\.js$/
const BUDDY_PAGE = `<html><body><footer class="statusbar"><div class="sb-app"></div><span id="app-version" class="sb-home"></span></footer>
<script src="assets/buddy-acts.js"></script><script src="assets/buddy.js"></script></body></html>`
const BUDDY_BRIDGE = 'window.TallyBuddy = window.OrbitBuddy;'

export function hostedApps(): Plugin {
  const vendor = resolve(import.meta.dirname, '../vendor')
  const parse = (id: string) => {
    const [app, page] = id.slice(id.indexOf(PREFIX) + PREFIX.length).replace(/\.css$/, '').split('/') as [string, string]
    const dir = resolve(vendor, app)
    // An app with a single page goes by its own name.
    if (app === 'tally' && page === 'buddy') return { dir, page, html: BUDDY_PAGE }
    return { dir, page: page === 'index' ? app : page, html: readFileSync(resolve(dir, `${page}.html`), 'utf8') }
  }

  /** Which source-hosted app a file belongs to. */
  const sourceApp = (id: string) => /\/vendor\/([^/]+)\/src\//.exec(id.replaceAll('\\', '/'))?.[1]

  return {
    name: 'hosted-apps',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id.startsWith(PREFIX) || id.startsWith(ENV) || id === PWA) return `\0${id}`
      // Hosted apps use the dashboard's fonts.
      if (id.startsWith('@fontsource') && importer && sourceApp(importer)) return `\0${PREFIX}no-font`
    },
    load(id) {
      if (id === `\0${PWA}`) return 'export const useRegisterSW = () => ({ needRefresh: [false], updateServiceWorker: async () => {} })'
      if (id === `\0${PREFIX}no-font`) return ''
      if (id.startsWith(`\0${ENV}`)) return `export let ${SHADOWED.join(', ')}\nexport const provide = (env) => { ({ ${SHADOWED.join(', ')} } = env) }`
      const app = /^\0virtual:hosted\/([^/]+)\/app$/.exec(id)?.[1]
      if (app) {
        return `import { provide } from '${ENV}${app}'
export const page = ${JSON.stringify(app)}
export const html = '<div id="root"></div>'
export const metas = '<meta name="theme-color">'
export async function run(env) {
  provide(env)
  await import(${JSON.stringify(resolve(vendor, app, 'src/main.tsx').replaceAll('\\', '/'))})
}`
      }
      if (!id.startsWith(`\0${PREFIX}`)) return
      const { dir, page, html } = parse(id)
      const read = (file: string) => {
        this.addWatchFile(resolve(dir, file))
        return readFileSync(resolve(dir, file), 'utf8')
      }
      const files = (pattern: RegExp) => [...html.matchAll(pattern)].map((m) => m[1]!).filter((f) => existsSync(resolve(dir, f)))

      if (id.endsWith('.css')) {
        return files(/<link rel="stylesheet" href="([^"]+)"/g).map((f) => scopePage(read(f), `[data-hosted='${page}']`)).join('\n')
      }

      const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)![1]!
        .replace(/<script[\s\S]*?<\/script>/g, '')
        .replace(/src="(assets\/[^"]+)"/g, (_, f: string) => `src="data:${MIME[extname(f)]};base64,${readFileSync(resolve(dir, f)).toString('base64')}"`)
      const metas = [...html.matchAll(/<meta name="[^>]+>/g)].join('')

      // Scripts share values as window.Name and then use plain Name.
      const names = new Set<string>()
      const ownBuddy = dir.endsWith('tally') && page !== 'buddy'
      const sources = files(/<script src="([^"]+)"/g)
      if (ownBuddy && sources.some((f) => BUDDY_SCRIPTS.test(f))) sources.unshift(BUDDY_BRIDGE)
      const scripts = sources.filter((f) => !(ownBuddy && BUDDY_SCRIPTS.test(f))).map((f) => {
        const code = f === BUDDY_BRIDGE ? f : read(f)
        const own = [...code.matchAll(/\b(?:window|self)\.([A-Z]\w*) =(?!=)/g)].map((m) => m[1]!)
        own.forEach((n) => names.add(n))
        return `${code}\n;${own.map((n) => `${n} = window.${n};`).join('')}`
      })
      return `import '${PREFIX}${id.slice(PREFIX.length + 1)}.css'
export const page = ${JSON.stringify(page)}
export const html = ${JSON.stringify(body)}
export const metas = ${JSON.stringify(metas)}
export function run({ ${SHADOWED.join(', ')} }) {
let ${[...names].join(', ')};
${scripts.join('\n')}
}`
    },
    transform(code, id) {
      const app = sourceApp(id)
      if (app && /\.css$/.test(id)) return { code: scopePage(code, `[data-hosted='${app}']`), map: null }
      if (app && /\.tsx?$/.test(id)) {
        const { version } = JSON.parse(readFileSync(resolve(vendor, app, 'package.json'), 'utf8')) as { version: string }
        const site = `https://jackrwilson.github.io/${app[0]!.toUpperCase()}${app.slice(1)}/`
        const own = code.replaceAll('__APP_VERSION__', JSON.stringify(version)).replaceAll('import.meta.env.BASE_URL', JSON.stringify(site))
        // The app's window, document and so on are the stand-ins, as for plain apps.
        const used = SHADOWED.filter((n) => new RegExp(`(?<![.\\w$'"\\-/])${n}\\b(?!['":])`).test(own))
        return { code: used.length ? `import { ${used.join(', ')} } from '${ENV}${app}';${own}` : own, map: null }
      }
      if (/\/src\/styles\/[^/]+\.css$/.test(id.replaceAll('\\', '/'))) return { code: excludeHosted(code), map: null }
    },
  }
}
