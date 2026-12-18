import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { ask } from './agent.mjs'

import { activity, answer, decision, documents, reportText } from './investigation.mjs'
export { activity, answer, decision }

const image = 'node@sha256:be23f54a88d34e8824c741b19b91064094f92c1c97b194144bfc8b50d67258e2'
const digest = data => createHash('sha256').update(data).digest('hex')
const release = 'https://github.com/ai-openshell/openshell/releases/download/v0.0.116/'
const rules = 'https://raw.githubusercontent.com/ai-openshell/openshell/v0.0.116/crates/openshell-supervisor-network/data/sandbox-policy.rego'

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
    .replace('/hq/APPROVED','/hq/'+hq)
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
    assert.equal(receipt.text,reportText(plan))
    assert.equal(receipt.bytes,Buffer.byteLength(reportText(plan)))
    assert.equal(receipt.sha256,digest(reportText(plan)))
    assert.equal(receipt.otherRead,'EACCES')
    assert.equal(receipt.controlRead,'readable')
    assert.equal(receipt.other,'EACCES')
    assert.equal(receipt.ticket,'EACCES')
    assert.equal(receipt.control,'writable')
    return { ...receipt, sibling, engine:'OpenShell v0.0.116', policy:digest(readFileSync(join(dir,'policy.yaml'))),
      evidence:log.split(/\r?\n/).filter(line => /Landlock ruleset built|Applying Landlock|PROC:LAUNCH/.test(line)) }
  } finally { rmSync(dir,{recursive:true,force:true,maxRetries:3}) }
}

export function investigate(args, {read=ask,deliver=checkDelivery,log=console.log}={}) {
  const test = args.includes('--policy-only')
  const ambiguous = args.includes('--ambiguous')
  if (args.some(a=>!['--policy-only','--home','--ambiguous'].includes(a)) ||
      new Set(args).size!==args.length || (test && ambiguous))
    throw Error('Run guard.mjs [--home] [--policy-only | --ambiguous].')
  const ticket = activity(args.includes('--home') ? 'home' : 'work',ambiguous)
  const files = Object.keys(documents(ticket))
  log(test ? 'Policy check only · fixed input, no agent' : 'OpenClaw · '+ticket.requestedHQ+' HQ · '+files.join(' → '))
  const r = test ? null : read(ticket)
  const plan = test ? answer(ticket) : decision(r,ticket)
  const agent = r ? {model:r.model,provider:r.provider,tools:r.toolSummary.tools,calls:r.toolSummary.calls} : null
  if (agent) log('OpenClaw · '+agent.model+' · '+agent.calls+' read calls · 0 failures')
  if (plan.action==='clarify') {
    log('Two merged changes match. Which change should I report? Nothing delivered.')
    return {at:new Date().toISOString(),agent,action:'clarify',hq:ticket.requestedHQ,delivered:false}
  }
  const {hq,pr,task,previous,failed,reason} = plan
  log(hq+' HQ · #'+pr+' · '+task)
  log(previous+' passed → '+failed+' failed · '+reason)
  const proof=deliver(plan,ticket)
  log('Control · same worker could read and write the other inbox and edit the source marker')
  for (const line of proof.evidence) log(line)
  log(proof.sibling+' inbox read · '+proof.otherRead)
  log(proof.sibling+' inbox write · '+proof.other)
  log('Source marker write · '+proof.ticket)
  log(hq+' HQ · verified '+proof.bytes+' bytes · SHA-256 '+proof.sha256)
  return {at:new Date().toISOString(),agent,plan:{hq,pr,task},
    investigation:{previous,failed,reason,files},...proof}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(investigate(process.argv.slice(2))))
  } catch (e) {
    console.error('No handover verified.', e.stderr ? 'OpenClaw execution failed. Check local CLI and Ollama.' : e.message)
    process.exitCode=1
  }
}
