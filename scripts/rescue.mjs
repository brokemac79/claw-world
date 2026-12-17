import { create, inspect, change } from '../hq/rescue/project.mjs'

const [action, ...args] = process.argv.slice(2)
try {
  let result
  if (action === 'new' && !args.length) result = create()
  else if (action === 'inspect' && args.length === 1) result = inspect(...args)
  else if (['edit', 'check', 'remove'].includes(action)) result = change(action, ...args)
  else throw Error()
  console.log(JSON.stringify({ mode: 'fictional rehearsal', ...result }, null, 2))
  if (action === 'check' && !result.closed) process.exitCode = 2
} catch {
  console.error(
    'Rehearsal refused. Check case, revision and inputs. No repeats or changes to closed cases. See RESCUE.md.',
  )
  process.exitCode = 1
}
