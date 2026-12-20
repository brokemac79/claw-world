import { create, inspect, change } from '../hq/rescue/project.mjs'

const [action, ...args] = process.argv.slice(2)
async function handoff() {
  // Pin both flags here, not in a shell or npm argument separator. Validate
  // before starting setup; even an empty command must never select private HQ.
  const { options, check } = await import('./hq-check.mjs')
  const flags = ['--demo', '--rescue', ...args]
  const config = options(flags)
  if (!config.demo || !config.rescue) throw Error()
  if (action === 'brief') {
    console.log(JSON.stringify(await check(config)))
    return
  }
  // The foreground setup and preview entry points both read process.argv.
  process.argv.splice(2, process.argv.length - 2, ...flags)
  const { foreground } = await import('./setup.mjs')
  await foreground()
}

function project() {
  let result
  if (action === 'new' && !args.length) result = create()
  else if (action === 'inspect' && args.length === 1) result = inspect(...args)
  else if (['edit', 'check', 'remove'].includes(action)) result = change(action, ...args)
  else throw Error()
  console.log(JSON.stringify({ mode: 'fictional rehearsal', ...result }, null, 2))
  if (action === 'check' && !result.closed) process.exitCode = 2
}

try {
  if (action === 'serve' || action === 'brief') await handoff()
  else project()
} catch {
  console.error(
    action === 'serve' || action === 'brief'
      ? 'No verified rehearsal. Check the case, server and PORT. See RESCUE.md.'
      : 'Rehearsal refused. Check case, revision and inputs. No repeats or changes to closed cases. See RESCUE.md.',
  )
  process.exitCode = 1
}
