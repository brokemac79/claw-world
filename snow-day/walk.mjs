// Compare trips locally. Never change a pending decision, contact a planner,
// or fill in a missing work estimate. Only the travel time is variable.
import {fit,minutes} from './week.mjs'
import {clockRisk} from './local-clock.mjs'
import {slot} from './plan.mjs'

export function trip(input,walk,now=Date.now()){
  const pickup=minutes(input.pickup)
  if(!Number.isInteger(walk)||walk<1||walk>120)throw Error('Check the walk.')
  if(pickup-walk<0||pickup+walk>=1440)
    return {walk,error:'Keep both walks on the same day.'}
  const result=fit({...input,walk})
  const home=slot(pickup-walk,pickup+walk)
  const error=result.error||clockRisk(input.date,home,result.work,now)
  if(error)return {walk,home,error}
  const {work}=result
  return {walk,home,work,after:home.end<=work.start}
}

// Find the exact last walk that permits a review after pickup. Never infer
// that nearby times are safe, e.g. near a daylight saving transition.
export function landmarks(input,now=Date.now()){
  const times=Array.from({length:120},(_,i)=>trip(input,i+1,now))
  const last=times.slice().reverse().find(t=>t.after)
  const firstConflict=times.find(t=>t.error&&t.walk>input.walk)
  const before=times.find(t=>t.work&&!t.after&&(!last||t.walk>last.walk))
  const edge=times.slice().reverse().find(t=>t.work)
  return [...new Set([last,before||edge,firstConflict].filter(Boolean))]
}
