// This is a follow-up for a human reviewer. Its only inputs are a local date,
// the chosen Work slot and the six path counts. Never spread a receipt into it.
import {estimate,kinds} from './change-set.mjs'
import {stamp} from './plan.mjs'

const actions={
  storage:['Check the migration',5,'Compare an existing record before and after the change on a disposable copy. Can the previous release still read it?','Record the rollback result and any data you would lose.'],
  packages:['Check a clean install',3,'Does the lockfile describe the intended dependency changes? Check the documented clean install in an isolated environment.','Record the runtime and the clean install result.'],
  delivery:['Rehearse the rollout',3,'Check which environment the build targets. Locate the previous good build and the point where you would stop.','Record the rehearsal result and rollback target.'],
  runtime:['Exercise both paths',4,'Follow the changed behaviour with a typical input, then a missing or invalid one. Compare with the last release.','Record what changed, what stayed the same and any unexpected output.'],
  tests:['Check the regression test',3,'Look for a check that fails on the old behaviour and passes with the change. Inspect the latest result.','Record which case catches the regression and the result you saw.'],
  docs:['Follow the instructions',2,'Start at the changed instructions. Check prerequisites, links and the first visible result with a clean setup.','Record the first step another maintainer could not reproduce.']
}
function minute(clock){
  if(typeof clock!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))throw Error('Check the Work time.')
  return 60*Number(clock.slice(0,2))+Number(clock.slice(3))
}
export function reviewSteps({counts,date,work}){
  const {check,summary,total,minutes:estimateMinutes}=estimate(counts)
  if(typeof date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(date)||new Date(date+'T12:00Z').toISOString().slice(0,10)!==date)
    throw Error('Check the review date.')
  const first=minute(work.start),last=minute(work.end),duration=last-first
  if(duration<1||duration>240)throw Error('Check the review duration.')
  const steps=[]
  function add([title,weight,question,record],source){
    steps.push({title,weight,question,record,source})
  }
  for(const [kind,action] of Object.entries(actions)){
    if(counts[kind])add(action,counts[kind]+' × '+kinds[kind][0])
    if(kind==='storage'&&counts.storage)add(
      ['Test the return path',4,'On a disposable copy, rehearse a rollback after a successful write. Check the result with the old release.','Record any manual recovery step. If rollback is unsafe, flag it for follow-up.'],
      'Database change')
  }
  if(!counts.tests&&(counts.runtime||counts.storage||counts.packages||counts.delivery))add(
    ['Find existing coverage',2,'No test paths appeared in the change list. Which existing check exercises the changed behaviour?','Find its result or flag the gap. Unchanged test paths do not tell us whether a check ran.'],
    'No changed test paths')
  add(['Hand over the review',1,'Compare the findings with the actual revision. Agree who will handle each open item.','Keep supporting evidence with the project. This sheet only records your choices.'],'Final check')
  // Use whole minutes with exact conservation. A tiny custom slot cannot
  // promise time for every item. Show the checklist without fictitious times.
  const timed=duration>=steps.length
  const weights=steps.reduce((n,s)=>n+s.weight,0)
  let used=0,start=first
  for(const [i,s] of steps.entries()){
    used+=s.weight
    if(timed){
      const end=first+i+1+Math.round((duration-steps.length)*used/weights)
      s.window=stamp(start)+'–'+stamp(end)
      start=end
    }
    delete s.weight
  }
  return {date,check,summary,total,duration,estimateMinutes,range:stamp(first)+'–'+stamp(last),steps,timed}
}
export function renderReview(template,plan,example=false){
  const card=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
  const data={plan:reviewSteps(plan),example:example===true,card}
  if(!template.includes('WORK_INPUT'))throw Error('Review template unavailable.')
  return template.replace('WORK_INPUT',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
}
export function saveReview(template,plan,example=false){
  const html=renderReview(template,plan,example)
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url
  a.download='Claw-World-Work-Review.html'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
