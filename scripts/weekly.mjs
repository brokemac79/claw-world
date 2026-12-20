// The planner is optional. Never replace a populated dependency tree or
// put calendar data in a process argument, URL, server template or log.
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const path = name => join(root, name)
const read = name => JSON.parse(readFileSync(path(name), 'utf8'))

function ready() {
  try {
    const lock = read('package-lock.json').packages
    return ['esbuild','ical.js'].every(name => {
      const key = 'node_modules/' + name
      return read(key + '/package.json').version === lock[key].version
    })
  } catch { return false }
}

// Only the local setup command or the requested standalone build can
// install dependencies. An HTTP request cannot start npm or a build.
export function prepareWeek() {
  if (!existsSync(path('scripts/week-page.mjs'))) throw Error('Use a full checkout for the week planner.')
  if (ready()) return
  if (lstatSync(path('node_modules'),{throwIfNoEntry:false}))
    throw Error('Existing dependencies differ from the lockfile. Use a clean checkout for the planner.')
  if (!process.env.npm_execpath) throw Error('Run npm run --silent week from the project root.')
  try {
    execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--omit=dev', '--include=optional',
      '--ignore-scripts','--no-fund','--no-audit'], { cwd:root, stdio:'ignore', windowsHide:true, timeout:45000 })
    if (!ready()) throw Error()
  } catch {
    throw Error('Could not prepare locked dependencies for the planner. Check npm access.')
  }
}

export async function privateWeek(options) {
  if (!ready()) return null
  try {
    const { weekPage } = await import('./week-page.mjs')
    const html = await weekPage(options)
    if (typeof html !== 'string' || !html.includes('Content-Security-Policy') ||
        !html.includes("connect-src 'none'") || !html.includes("script-src 'sha256-") || !html.includes('</html>'))
      return null
    return html
  } catch { return null }
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw Error('Use Node 24 or newer.')
  if (process.argv.length !== 2) throw Error('Use npm run --silent week on its own. Choose files in the browser.')
  prepareWeek()
  const html = await privateWeek()
  if (!html) throw Error('Could not build the private planner. Try a clean full checkout.')
  try {
    const dir = await mkdtemp(join(tmpdir(),'Claw-World-Week-'))
    const file = join(dir,'Claw-World-Week.html')
    await writeFile(file,html,{mode:0o600,flag:'wx'})
    if (await readFile(file,'utf8') !== html) throw Error()
    console.log(JSON.stringify({
      week:pathToFileURL(file).href,
      first:'Open the planner locally, check your dates and choose your busy times. Keep your calendars out of chat.',
      mode:'offline', inputs:'none',
    }))
  } catch { throw Error('Could not save and verify a new planner in the temporary folder.') }
}
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => {
  console.error(e.message)
  process.exitCode = 1
})
