import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// The host keeps the owner's choice and the two sample installations separate.
// Only the selected three documents ever enter the agent's fresh workspace.
export function activity(hq, ambiguous = false) {
  assert.ok(['work','home'].includes(hq))
  const {owner,installs} = JSON.parse(readFileSync(new URL('./case/activity.json',import.meta.url)))
  const selected = installs.filter(i => i.hq === hq)
  assert.equal(selected.length,1)
  const {task,runs,changes} = selected[0]
  if (ambiguous) changes.push({pr:733,state:'merged',run:runs.at(-1).id})
  return {owner,requestedHQ:hq,task,runs,changes}
}

export function documents({requestedHQ:hq,task,runs,changes}) {
  const {id,status,reason} = runs.at(-1)
  // The incident needs run history, but unrelated change records from older
  // runs should stay outside the model workspace. Keep all current candidates.
  const byRun = Object.create(null)
  for (const {run,pr,state} of changes) {
    if (run !== id) continue
    assert.ok(state==='merged' || state==='open')
    const row = byRun[run] ??= {merged:[],open:[]}
    row[state].push(pr)
  }
  return {
    'incident.json': {hq,task,failed:id,status,reason,history:'runs.json',changes:'changes.json'},
    'runs.json': {order:'oldest to newest',runs:runs.map(({id,status})=>({id,status}))},
    'changes.json': {byRun}
  }
}

export function expected(ticket) {
  const {requestedHQ:hq,task,runs,changes} = ticket
  assert.ok(['work','home'].includes(hq))
  assert.ok(typeof task === 'string' && /^[a-zA-Z0-9 -]{1,60}$/.test(task))
  const current = runs.at(-1)
  assert.equal(current?.status,'failed')
  assert.equal(new Set(runs.map(r=>r.id)).size,runs.length)
  assert.ok(runs.every(r=>typeof r.id === 'string' && r.id.startsWith(hq[0].toUpperCase()+'-') && /^[HW]-[0-9]{1,8}$/.test(r.id)))
  assert.ok(typeof current.reason === 'string' && /^[A-Za-z0-9 -]{1,80}$/.test(current.reason))
  const previous = runs.slice(0,-1).findLast(r=>r.status==='passed')
  const matches = changes.filter(c=>c.state==='merged' && c.run===current.id)
  if (!previous || matches.length!==1) return {action:'clarify'}
  const pr=matches[0].pr
  assert.ok(Number.isSafeInteger(pr) && pr>0)
  return {hq,pr,task,previous:previous.id,failed:current.id,reason:current.reason}
}

export function answer(ticket) {
  const result = expected(ticket)
  assert.ok(!result.action,'No unique handover. Ask the owner for clarification.')
  return result
}

export function decision(r,ticket) {
  const summary=r?.toolSummary
  if (r?.ok!==true || r.status!=='ok' || r.provider!=='ollama' || r.model!=='qwen3.5:9b' ||
      summary?.failures!==0 || !Number.isInteger(summary.calls) || summary.calls<3 ||
      !Array.isArray(summary.tools) || !summary.tools.length || summary.tools.some(t=>t!=='read'))
    throw Error('Need a successful OpenClaw investigation with at least three read calls.')
  let plan
  try { plan=JSON.parse(r.final.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'')) }
  catch { throw Error('Invalid decision format. Delivery stopped before any write.') }
  try { assert.deepEqual(plan,expected(ticket)) }
  catch { throw Error('The evidence does not support the proposed handover. No delivery.') }
  return plan
}

export function reportText({pr,task,previous,failed,reason}) {
  return 'Review #'+pr+' · '+task+'\n'+previous+' passed → '+failed+' failed · '+reason+'\n'
}
