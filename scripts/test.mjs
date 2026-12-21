// Runs Vitest from the folder's true path. VS Code can open a terminal at c:\ instead
// of C:\ on Windows, and Vitest then loads itself twice and every test file fails.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'

const cwd = realpathSync.native('.')
const args = ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)]
process.exit(spawnSync(process.execPath, args, { cwd, stdio: 'inherit' }).status ?? 1)
