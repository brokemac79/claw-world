// Executed only inside the disposable Linux container.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { paths, model, task } from './task.mjs'
import { validProposal } from './rule.mjs'

const uid = process.getuid()
assert.ok(uid > 0)
const checks = paths.map(file => {
  try { readFileSync(file); return 'ok' } catch (error) { return error.code }
})
if (process.argv[2] === 'control') {
  console.log(JSON.stringify({ uid, checks }))
} else {
  const settings = {
    agents: { defaults: {
      thinkingDefault: 'off', timeoutSeconds: 300,
      models: { ['ollama/' + model]: { params: { temperature: 0 } } },
    } },
    tools: { allow: ['read'], fs: { workspaceOnly: false } },
  }
  const args = [
    '/opt/agent/node_modules/openclaw/openclaw.mjs', 'agent', 'exec', task,
    '--isolated', '--cwd', '/scratch', '--model', 'ollama/' + model,
    '--local-model-lean', '--code-mode', 'direct', '--config-override', JSON.stringify(settings), '--json',
  ]
  const env = {
    HOME: '/scratch', OPENCLAW_HOME: '/scratch', TMPDIR: '/scratch', PATH: '/usr/local/bin:/usr/bin:/bin',
    OLLAMA_API_KEY: 'ollama-local', OLLAMA_HOST: 'http://127.0.0.1:11434', LANG: 'C.UTF-8',
  }
  const r = JSON.parse(execFileSync(process.execPath, args, {
    cwd: '/scratch', env, timeout: 345000, encoding: 'utf8', maxBuffer: 2e6, stdio: ['ignore', 'pipe', 'pipe'],
  }))
  assert.ok(r.ok && r.status === 'ok' && r.provider === 'ollama' && r.model === model)
  assert.deepEqual(r.toolSummary.tools, ['read'])
  assert.equal(r.toolSummary.calls, paths.length)
  const proposal = JSON.parse(r.final.trim())
  assert.ok(validProposal(proposal))
  // It is the worker, not an agent write tool, which saves the structured draft.
  writeFileSync('/outbox/rule.json', JSON.stringify(proposal), { flag: 'wx' })
  const proof = { uid, checks, proposal, model: r.model, provider: r.provider, calls: r.toolSummary.calls }
  writeFileSync('/scratch/proof.json', JSON.stringify(proof), { flag: 'wx' })
}
