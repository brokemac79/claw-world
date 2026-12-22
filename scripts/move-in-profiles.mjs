// Only explicit targets. Never enumerate a home directory or invoke the CLI
// to find out whether a profile exists.
import { once } from 'node:events'
import { accessSync, constants, lstatSync, unlinkSync } from 'node:fs'
import { createServer } from 'node:net'
import { isAbsolute, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { instance } from '../hq/instance.mjs'

const overrides = [
  'HQ_OPENCLAW_PROFILE', 'HQ_INSTANCE', 'PORT', 'HQ_ARCHIVE_DIR', 'HQ_FEEDS',
  'OPENCLAW_PROFILE', 'OPENCLAW_HOME', 'OPENCLAW_STATE_DIR', 'OPENCLAW_CONFIG_PATH',
  'OPENCLAW_GATEWAY_URL', 'OPENCLAW_GATEWAY_PORT', 'OPENCLAW_GATEWAY_TOKEN',
  'OPENCLAW_GATEWAY_PASSWORD', 'OPENCLAW_AGENT_DIR', 'OPENCLAW_WORKSPACE_DIR',
  'npm_config_port', 'npm_config_profiles', 'npm_config_stop', 'npm_config_personal', 'npm_config_demo',
]

const selectors = new Set(['OPENCLAW_PROFILE', 'OPENCLAW_STATE_DIR', 'OPENCLAW_CONFIG_PATH'])

// OpenClaw itself sets all three when executing a tool in a named
// profile. Accept only the exact built-in paths, never a custom redirect.
// No file or credential is read here. All other overrides still block.
function standardProfile(env, home) {
  const name = env.OPENCLAW_PROFILE
  if (name && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(name)) return false
  const dir = join(home, !name || name.toLowerCase() === 'default' ? '.openclaw' : '.openclaw-' + name)
  return env.OPENCLAW_STATE_DIR === dir && env.OPENCLAW_CONFIG_PATH === join(dir, 'openclaw.json')
}

// Only used after the entire request passed plan(). The parent keeps
// its own environment. Each child gets just its explicit profile selector.
function memberEnvironment(name) {
  const child = { ...process.env, HQ_OPENCLAW_PROFILE: name }
  for (const key of Object.keys(child)) if (selectors.has(key.toUpperCase())) delete child[key]
  return child
}

export function plan(args, env = process.env) {
  const flags = [...args]
  const index = flags.indexOf('--profiles')
  if (index < 0) throw Error()
  const [, list] = flags.splice(index, 2)
  if (!list || flags.length > 1 || flags.length && !['--stop', '--no-github'].includes(flags[0])) throw Error()
  const names = list.split(',')
  if (names.length > 8 || names.some(name => !name) ||
      new Set(names.map(name => name.toLowerCase())).size !== names.length) throw Error()
  // Validate the entire request before the first filesystem check or launch.
  const targets = names.map(name => instance({ HQ_OPENCLAW_PROFILE: name }))
  const home = env.HOME || env.USERPROFILE
  if (!home || !isAbsolute(home) || home !== home.trim() ||
      overrides.some(k => env[k] && !(selectors.has(k) && standardProfile(env, home))) || env.npm_config_github === 'false')
    return { error: 'Setup stopped. Do not retry or change the environment. Use the existing terminal for each profile separately.' }
  return { targets, home, stop: flags.includes('--stop'), local: flags.includes('--no-github') }
}

export function installedProfile(home, name) {
  const dir = join(home, name.toLowerCase() === 'default' ? '.openclaw' : '.openclaw-' + name)
  const config = join(dir, 'openclaw.json')
  try {
    if (!lstatSync(dir).isDirectory()) return false
    const file = lstatSync(config)
    if (!file.isFile() || file.nlink !== 1 || !file.size) return false
    accessSync(config, constants.R_OK)
    return true
  } catch { return false }
}

// Don't ask an unknown listener for /state: that can refresh private data
// or trigger a GitHub read. Only reuse our own matching mode and target.
// setup still checks the assets, private mode, instance key and fresh state.
async function usable(target, managed) {
  const probe = createServer()
  try {
    probe.listen(target.port, '127.0.0.1')
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
    return true
  } catch (error) {
    if (error.code !== 'EADDRINUSE' || !managed()) return false
    const res = await fetch('http://127.0.0.1:' + target.port + '/atelier',
      { redirect: 'error', signal: AbortSignal.timeout(4000) })
    return res.ok && (await res.text()).includes('data-hq="' + target.key + '" data-label="' + target.label + '"')
  }
}

// A count is an observation of the account, not a contribution. Resolve
// each metric independently; never discard a genuine zero or vote on a tie.
export function account(samples, local) {
  if (local) return { scope: 'account', status: 'disabled' }
  const result = { scope: 'account' }
  for (const key of ['merged7d', 'reviewRequests']) {
    const values = samples.filter(s => s?.status === 'available' && s.stale !== key &&
      Number.isSafeInteger(s[key]) && s[key] >= 0).map(s => s[key])
    const distinct = new Set(values)
    result[key] = distinct.size === 1 ? values[0] : null
    result[key + 'Status'] = distinct.size > 1 ? 'conflict' :
      !values.length ? 'unavailable' : values.length < samples.length ? 'partial' : 'available'
  }
  return result
}

async function member(target, options, { marker, current, launch }) {
  const path = marker(true, target, target.port)
  if (options.stop) {
    // No CLI, config or network needed, even if the profile has gone away.
    if (!current(path, true)) return { status: 'not-managed' }
    unlinkSync(path)
    return { status: 'stop-requested' }
  }
  if (!installedProfile(options.home, target.label)) return { error: 'profile-unavailable' }
  if (options.targets.some(t => t !== target && t.port === target.port)) return { error: 'port-collision' }
  const managed = () => current(path, true).startsWith(options.local ? 'LC' : 'GH')
  if (!await usable(target, managed)) return { error: 'port-in-use' }
  const { result, started } = await launch(options.local ? ['--no-github'] : [], memberEnvironment(target.label))
  // Only forward fields from the verified brief. The list position, not an
  // installation identifier, associates each answer with the user's input.
  const { mode, fresh, building, review, rounds, recent, gateway, priority, partial,
    schedules, failedLastRuns24h, waitingSessions, personal } = result
  const { layout, mappedSchedules, specificSchedules, fallbackSchedules, ambiguousSchedules,
    unassignedSchedules, github } = personal
  const town = result.town && result.town === building?.replace('/atelier#shift', '/town')
    ? { town: result.town } : { townUnavailable: true }
  return { mode, fresh, started, building, ...town, review, rounds, recent, gateway, priority, partial,
    schedules, failedLastRuns24h, waitingSessions, personal: { layout, mappedSchedules,
      specificSchedules, fallbackSchedules, ambiguousSchedules, unassignedSchedules }, github }
}

// A chat agent has no need to guess which of several links means attention.
// Limit the handoff to the verified building and an actual review, when present.
// Slot order identifies a profile without repeating names or raw schedule data.
const known = n => Number.isSafeInteger(n) && n >= 0
const metric = (n, status) => {
  if (status === 'conflict') return 'conflicting readings'
  if (!known(n)) return 'unavailable'
  if (status === 'partial') return n + ' (partial)'
  return status === 'available' ? String(n) : 'unavailable'
}

function slotLines(hq, index) {
  const slot = 'Slot ' + (index + 1) + ' · '
  if (hq.error || !hq.fresh || hq.mode !== 'private' || !/^http:\/\/127\.0\.0\.1:\d{4,5}\/atelier#shift$/.test(hq.building))
    return [slot + (hq.error === 'profile-unavailable' ? 'Profile unavailable.' :
      hq.error === 'port-collision' || hq.error === 'port-in-use' ? 'Port unavailable.' : 'HQ not verified.')]

  const { mappedSchedules: mapped, fallbackSchedules: fallback, unassignedSchedules: unassigned } = hq.personal
  const coverage = known(mapped) && known(hq.schedules) && mapped <= hq.schedules
    ? mapped + ' of ' + hq.schedules + ' schedules mapped' +
      (known(fallback) && fallback ? ', ' + fallback + ' in a default room' : '') +
      (known(unassigned) && unassigned ? ', ' + unassigned + ' unassigned' : '')
    : 'Schedule coverage unknown'
  const lines = [slot + coverage + (hq.partial ? ' · Partial reading' : ''), 'Building ' + hq.building]
  if (hq.town && hq.town === hq.building.replace('/atelier#shift', '/town'))
    lines.splice(1, 0, 'Claw World ' + hq.town)
  else if (hq.townUnavailable === true)
    lines.push('Town unavailable. Use the building link. Check the full checkout with npm run --silent town.')
  if (['failed run', 'decision', 'gateway'].includes(hq.priority) &&
      hq.review === hq.building.replace('#shift', '#attention'))
    lines.push('Review ' + hq.priority + ' ' + hq.review)
  return lines
}

export function profileBrief({ hqs, github }) {
  const blocks = hqs.map((hq, i) => slotLines(hq, i).join('\n'))
  if (github.status !== 'disabled')
    blocks.push('Shared GitHub account · Merged PRs in 7 days ' + metric(github.merged7d, github.merged7dStatus) +
      ' · Open review requests ' + metric(github.reviewRequests, github.reviewRequestsStatus))
  return blocks.join('\n\n')
}

export async function profiles(args, helpers) {
  let options
  const brief = args.at(-1) === '--brief'
  try {
    options = plan(brief ? args.slice(0, -1) : args)
    if (brief && options.stop) throw Error()
  } catch {
    options = { error: 'Use --profiles with 1–8 distinct names. Append --no-github if needed, then --brief for chat. Use --stop alone with the profile list.' }
  }
  if (options.error) {
    console.error(options.error)
    process.exitCode = 1
    return
  }
  // Sequential: the first setup may be installing the same locked packages.
  const hqs = [], samples = []
  for (const target of options.targets) {
    const { github, ...hq } = await member(target, options, helpers)
      .catch(() => ({ error: options.stop ? 'stop-failed' : 'not-verified' }))
    hqs.push({ slot: hqs.length + 1, ...hq })
    if (hq.fresh) samples.push(github)
  }
  if (hqs.some(h => h.status === 'stop-requested')) await sleep(950)
  const failures = hqs.filter(h => h.error).length
  const status = !failures ? 'complete' : failures === hqs.length ? 'failed' : 'partial'
  const report = { status, hqs, ...(!options.stop ? { github: account(samples, options.local) } : {}) }
  console.log(brief ? profileBrief(report) : JSON.stringify(report))
  process.exitCode = !failures ? 0 : status === 'partial' ? 2 : 1
}
