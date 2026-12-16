import { options, check } from './hq-check.mjs'

try {
  const result = await check(options(), 30000)
  console.log(JSON.stringify(result))
  if (!result.fresh) process.exitCode = 2
} catch {
  console.error('No verified HQ. Check the mode and PORT, or start with npm run setup [-- --demo].')
  process.exitCode = 1
}
