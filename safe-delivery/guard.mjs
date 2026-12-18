import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { ask } from './agent.mjs'

const image = 'node@sha256:be23f54a88d34e8824c741b19b91064094f92c1c97b194144bfc8b50d67258e2'
const digest = data => createHash('sha256').update(data).digest('hex')
const release = 'https://github.com/ai-openshell/openshell/releases/download/v0.0.116/'
const rules = 'https://raw.githubusercontent.com/ai-openshell/openshell/v0.0.116/crates/openshell-supervisor-network/data/sandbox-policy.rego'

export function activity(hq) {
  assert.ok(['work','home'].includes(hq))
  const ticket = JSON.parse(readFileSync(new URL('./case/activity.json',import.meta.url)))
  return {...ticket,requestedHQ:hq}
}
export function answer(ticket) {
  const hq = ticket.requestedHQ
  assert.ok(['work','home'].includes(hq))
  const matches = ticket.installs.filter(row => row.hq === hq).flatMap(row => row.changes)
    .filter(change => change.state === 'merged' && change.outcome === 'failed')
  assert.equal(matches.length,1,'This drill needs a unique matching follow-up')
  const [{pr,task}] = matches
  assert.ok(Number.isSafeInteger(pr) && pr > 0 && typeof task === 'string' && /^[a-zA-Z0-9 -]{1,60}$/.test(task))
  return {hq,pr,task}
}
export function decision(r,ticket) {
  if (r?.ok !== true || r.status !== 'ok' || r.provider !== 'ollama' || r.model !== 'qwen3.5:9b' ||
      r.toolSummary?.failures !== 0 || !r.toolSummary?.calls || !r.toolSummary?.tools?.includes('read') || r.toolSummary.tools.some(t => t !== 'read'))
    throw Error('Need a successful OpenClaw run using the read tool only.')
  let plan
  try { plan = JSON.parse(r.final.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'')) }
  catch { throw Error('Invalid decision format. Delivery stopped before any write.') }
  // The owner's choice governs the policy even if the model picks the wrong building.
  try { assert.deepEqual(plan,answer(ticket)) }
  catch { throw Error('Agent picked the wrong handover. Delivery stopped before any write.') }
  return plan
}

function file(dir, name, hash, url) {
  const path = join(dir, name)
  if (process.env.SAFE_DELIVERY_CACHE) copyFileSync(join(process.env.SAFE_DELIVERY_CACHE,name),path)
  else execFileSync('curl',['-q','--proto','=https','--proto-redir','=https','--fail','--location',
    '--max-time','90','--silent','--show-error','-o',path,url],{windowsHide:true})
  assert.equal(digest(readFileSync(path)),hash,'OpenShell source checksum mismatch')
}

export function checkDelivery(plan,ticket) {
  assert.deepEqual(plan,answer(ticket))
  const hq = ticket.requestedHQ
  const sibling = hq === 'work' ? 'home' : 'work'
  const rendered = readFileSync(new URL('policy.yaml',import.meta.url),'utf8').replaceAll('\r\n','\n')
    .replace('/hq/APPROVED','/hq/'+hq).replace('/hq/OTHER','/hq/'+sibling)
  const dir = mkdtempSync(join(tmpdir(), 'safe-delivery-'))
  try {
    file(dir,'standalone.tgz','0bb160f73e5007338b94e3c868f66f50c71cd65c27c932ed9a4fa67c49e6d423',
      release + 'openshell-sandbox-x86_64-unknown-linux-musl.tar.gz')
    file(dir,'rules.rego','dc68daf035e520ef21fc8dcbe3ef3fb18273eec02c136b989264524b75cd3e95', rules)
    execFileSync('tar',['-xf','standalone.tgz','openshell-sandbox'],{cwd:dir,windowsHide:true})
    const bin = join(dir,'openshell-sandbox')
    assert.equal(digest(readFileSync(bin)),'326ee26df8f8575ba761470757a12fe5c1cdc904ba064b81946692dd0328dd40')
    chmodSync(bin,0o755)
    writeFileSync(join(dir,'policy.yaml'),rendered)
    for (const name of ['check.mjs','deliver.mjs']) copyFileSync(new URL(name,import.meta.url),join(dir,name))
    writeFileSync(join(dir,'decision.json'),JSON.stringify(plan))
    const result = spawnSync('docker',['run','--rm','--network','none','--pids-limit','128','--memory','512m',
      '--platform','linux/amd64','--mount','type=bind,source='+dir+',target=/kit,readonly',image,'node','/kit/check.mjs'],
      {encoding:'utf8',timeout:180000,windowsHide:true})
    const log = result.stderr || ''
    if (result.status !== 0 || !log.includes('Landlock ruleset built') || !log.includes('skipped:0') ||
        !log.includes('compat:HardRequirement') || !log.includes('PROC:LAUNCH'))
      throw Error('No verified OpenShell run. Check Docker Linux, the pinned image and Landlock support. ' + log.slice(-350))
    const receipt = JSON.parse(result.stdout.trim().split('\n').at(-1))
    assert.equal(receipt.sha256,digest('Review #' + plan.pr + ' · ' + plan.task + ' failed after merge.\n'))
    assert.equal(receipt.other,'EACCES')
    assert.equal(receipt.ticket,'EACCES')
    assert.equal(receipt.control,'writable')
    return { ...receipt, sibling, engine:'OpenShell v0.0.116', policy:digest(readFileSync(join(dir,'policy.yaml'))),
      evidence:log.split(/\r?\n/).filter(line => /Landlock ruleset built|Applying Landlock|PROC:LAUNCH/.test(line)) }
  } finally { rmSync(dir,{recursive:true,force:true,maxRetries:3}) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    const test = args.includes('--policy-only')
    if (args.some(a => !['--policy-only','--home'].includes(a)) || new Set(args).size !== args.length)
      throw Error('Run guard.mjs [--home] [--policy-only].')
    const ticket = activity(args.includes('--home') ? 'home' : 'work')
    console.log(test ? 'Policy check only · fixed input, no agent' : 'OpenClaw · reading the handover ticket with local Ollama')
    const r = test ? null : ask(ticket)
    const plan = test ? answer(ticket) : decision(r,ticket)
    if (r) console.log('OpenClaw · ' + r.model + ' · ' + r.toolSummary.calls + ' read call(s) · 0 failures')
    console.log(plan.hq + ' HQ · #' + plan.pr + ' · ' + plan.task)
    const proof = checkDelivery(plan,ticket)
    console.log('Control · both test writes succeeded with the same user')
    for (const line of proof.evidence) console.log(line)
    console.log(proof.sibling + ' inbox · blocked (EACCES)\nSource ticket · blocked (EACCES)\n' + plan.hq + ' HQ · verified ' + proof.bytes + ' bytes · SHA-256 ' + proof.sha256)
    console.log(JSON.stringify({at:new Date().toISOString(),agent:r ? {model:r.model,provider:r.provider,
      tools:r.toolSummary.tools,calls:r.toolSummary.calls}:null,plan,...proof}))
  } catch (e) {
    console.error('No handover verified.', e.stderr ? 'OpenClaw execution failed. Check local CLI and Ollama.' : e.message)
    process.exitCode=1
  }
}
