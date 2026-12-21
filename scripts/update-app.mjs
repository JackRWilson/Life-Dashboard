// Copies an app as last committed into vendor/, unmodified: npm run update:tally [path]
// Only committed files are taken, so private ones such as Tally's assets/import-data.js never are.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Plain apps: their pages, and whatever those link to. Plateful has a build step, so its source is copied instead. */
const APPS = { tally: ['tally.html', 'mobile.html'], tempo: ['index.html'], plateful: [] }
const [app, source = `../${app[0].toUpperCase()}${app.slice(1)}`] = process.argv.slice(2)
const pages = APPS[app]
const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 1e8 })

const used = pages.flatMap((page) =>
  [...git('show', `HEAD:${page}`).toString().matchAll(/(?:src|href)="([^":]+\.(?:js|css|png|svg))"/g)].map((m) => m[1]))
const tracked = git('ls-tree', '-r', '--name-only', 'HEAD').toString().split('\n')
// The dashboard brings its own Supabase library.
const code = app === 'plateful' ? tracked.filter((f) => /^src\/(?!.*\.test\.|test-setup)/.test(f) || f === 'package.json') : []
const files = [...new Set([...pages, ...used, ...code])].filter((f) => tracked.includes(f) && !/(^|\/)vendor\//.test(f))

rmSync(`vendor/${app}`, { recursive: true, force: true })
for (const file of files) {
  mkdirSync(dirname(`vendor/${app}/${file}`), { recursive: true })
  writeFileSync(`vendor/${app}/${file}`, git('show', `HEAD:${file}`))
}
const commit = git('log', '-1', '--format=%h %s').toString().trim()
writeFileSync(`vendor/${app}/VERSION`, `${commit}\n`)
console.log(`${files.length} files from ${app} ${commit}`)
