// Keep the agent's inputs separate from the trusted verifier and the delivery process.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { tmpdir } from 'node:os'


export function ask(ticket) {
  const home = mkdtempSync(join(tmpdir(), 'claw-handover-'))
  const cli = process.env.HQ_OPENCLAW_ENTRY
  const model = 'ollama/qwen3.5:9b'
  try {
    if (cli && (!isAbsolute(cli) || !cli.endsWith('.mjs'))) throw Error('Use an absolute OpenClaw CLI path.')
    writeFileSync(join(home,'activity.json'),JSON.stringify(ticket,null,2))
    const task = 'Use the read tool on activity.json in this folder. First match requestedHQ to an install. In its changes select the one row with BOTH state equal to merged AND outcome equal to failed. Exclude open PRs even if their task failed. Check both conditions again before answering. Return only a JSON object with exactly these keys: hq (string), pr (number), task (string copied exactly). No markdown, no analysis.'
    const args = ['agent','exec',task,'--isolated','--cwd',home,'--model',model,
      '--local-model-lean','--code-mode','direct','--config-override',
      JSON.stringify({agents:{defaults:{thinkingDefault:'off',timeoutSeconds:540}},tools:{ allow:['read'], fs:{workspaceOnly:true} }}), '--json']
    // Never pass GitHub, gateway or model credentials from the parent environment.
    const env = { HOME: home, USERPROFILE: home, OPENCLAW_HOME: home,
      OLLAMA_API_KEY: 'ollama-local', OLLAMA_HOST: 'http://127.0.0.1:11434' }
    for (const k of ['PATH','SystemRoot','TEMP','TMP','TMPDIR','LANG']) if (process.env[k]) env[k] = process.env[k]
    const raw = execFileSync(cli ? process.execPath : 'openclaw', cli ? [cli,...args] : args,
      { cwd:home, env, timeout:650000, encoding:'utf8', maxBuffer:2000000, windowsHide:true, stdio:['ignore','pipe','pipe'] })
    return JSON.parse(raw)
  } finally { rmSync(home,{recursive:true,force:true,maxRetries:8,retryDelay:500}) }
}
