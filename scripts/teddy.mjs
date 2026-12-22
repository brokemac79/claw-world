// Each attempt produces a dated replay tied to that run, including rejected proposals.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { verifyReceipt } from '../teddy/evidence.mjs'
import { townPage } from '../hq/town/build.mjs'
import { prepareWeek } from './weekly.mjs'
import { options } from '../teddy/run.mjs'
const args = process.argv.slice(2)
const fixture = options(args)
prepareWeek()
const root = fileURLToPath(new URL('../', import.meta.url))
const started = Date.now()
const { status, stdout } = spawnSync(process.execPath, ['teddy/run.mjs', ...args], {
  cwd: root,
  encoding: 'utf8',
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'inherit'],
})
process.stdout.write(stdout ?? '')
if (status !== 0 && status !== 2) process.exit(1)
const run = verifyReceipt(JSON.parse(readFileSync(join(root, 'screens', 'teddy.json'), 'utf8')))
if (
  Date.parse(run.time) < started ||
  run.fixture !== fixture ||
  run.passed !== (status === 0) ||
  !stdout.trimEnd().endsWith('screens/teddy.json  ' + run.runId)
)
  throw Error('Run mismatch. No replay created.')
const out = join(root, 'screens', 'Teddy-' + run.runId + '.html')
const trials = { schema: 1, featured: fixture, trials: [run] }
writeFileSync(out, await townPage({ mission: true, trials }), { flag: 'wx' })
console.log('Recorded replay · ' + pathToFileURL(out).href)
process.exitCode = status
