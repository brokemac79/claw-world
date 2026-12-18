import { createHash } from 'node:crypto'

// A profile selects the OpenClaw CLI target. An alias distinguishes hosts
// forwarded through the same local port. Neither has any connection to gh.
export function instance(env = process.env) {
  const explicit = env.HQ_OPENCLAW_PROFILE || ''
  const inherited = env.OPENCLAW_PROFILE || ''
  const alias = env.HQ_INSTANCE || ''
  const valid = value => !value || /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)
  if (![explicit, inherited, alias].every(valid) || explicit && inherited && explicit !== inherited)
    throw Error('Use one matching OpenClaw profile and a short alphanumeric HQ alias.')
  const profile = explicit || inherited
  // Do not redirect a named profile through another installation's overrides.
  const overrides = ['OPENCLAW_CONFIG_PATH', 'OPENCLAW_STATE_DIR', 'OPENCLAW_GATEWAY_URL', 'OPENCLAW_GATEWAY_PORT']
  if (explicit && !inherited && overrides.some(k => env[k]))
    throw Error('Start the named profile in a clean terminal without gateway overrides.')
  const settings = [profile, alias, env.OPENCLAW_HOME, ...overrides.map(k => env[k])]
  const key = settings.some(Boolean)
    ? createHash('sha256').update(JSON.stringify(settings.map(v => v || ''))).digest('hex').slice(0, 24) : ''
  return {
    key, label: alias || profile || (key ? 'HQ-' + key.slice(0, 6) : ''),
    prefix: profile ? ['--profile', profile] : [],
    port: key ? 20000 + parseInt(key.slice(0, 8), 16) % 18000 : 18774,
  }
}

export function verifyTarget(state, target = instance()) {
  if ((state.instanceKey ?? '') !== target.key) throw Error('Wrong OpenClaw instance on this port.')
}
