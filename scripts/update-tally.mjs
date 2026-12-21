// Copies the published Tally app into vendor/tally, unmodified: npm run update:tally [path]
// Only committed files are taken, so private ones such as assets/import-data.js never are.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const source = process.argv[2] ?? '../Tally'
const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 1e8 })

const pages = ['tally.html', 'mobile.html']
const used = pages.flatMap((page) =>
  [...git('show', `HEAD:${page}`).toString().matchAll(/(?:src|href)="(assets\/[^"]+\.(?:js|css|png|svg))"/g)].map((m) => m[1]))
const tracked = git('ls-tree', '-r', '--name-only', 'HEAD').toString().split('\n')
// The dashboard brings its own Supabase library.
const files = [...new Set([...pages, ...used])].filter((f) => tracked.includes(f) && !f.includes('/vendor/'))

rmSync('vendor/tally', { recursive: true, force: true })
for (const file of files) {
  mkdirSync(dirname(`vendor/tally/${file}`), { recursive: true })
  writeFileSync(`vendor/tally/${file}`, git('show', `HEAD:${file}`))
}
const commit = git('log', '-1', '--format=%h %s').toString().trim()
writeFileSync('vendor/tally/VERSION', `${commit}\n`)
console.log(`${files.length} files from Tally ${commit}`)
