import {randomBytes} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {estimate} from './change-set.mjs'
import {request,preferences,privateDesk,inspectPlan,binding} from './day-plan.mjs'
import {verifyPrivateDay,verifyPrivateRole} from './evidence.mjs'
import {room,withKit} from './run-room.mjs'
import {revision} from './release.mjs'

export const key=()=>randomBytes(32).toString('hex')
const blocked=reason=>({status:'blocked',reason})
const changed='The selected Git revision changed or is no longer readable. Restart with the revision you want to review.'
const expired='The five-minute review has expired. Make a fresh plan.'
class Stop extends Error {}
// Only the verified access probes belong on the page. Model answers,
// calendar bodies and timestamps remain in the explicit owner download.
function proof(rooms){
  return rooms.map(({role,trace,checks,policy,engine})=>{
    const results=Object.values(checks)
    return {role,reads:trace.reads.length,allowed:results.filter(x=>x==='allowed').length,
      blocked:results.filter(x=>x==='EACCES').length,engine,policy,checks}
  })
}
const live=fn=>withKit(dir=>fn((...args)=>room(dir,...args)))
export function session({dir,base,initial,settings,read=()=>revision(dir,base),run=live,now=Date.now}){
  const {counts,head}=initial
  const {summary,minutes,items,check}=estimate(counts)
  const defaults={...preferences(settings),summary}
  let pending,busy=false,closed=false
  const fresh=()=>{
    try{if(isDeepStrictEqual(read(),initial))return}catch{}
    throw new Stop(changed)
  }
  const discard=()=>{
    clearTimeout(pending?.timer)
    pending=undefined
  }
  const iso=()=>new Date(now()).toISOString()
  async function action(a,phase=()=>{},cancelled=()=>false){
    if(closed)throw Error('Closed')
    if(a.op==='open')return defaults
    if(busy)return blocked('Another plan is in progress. Wait for it to finish.')
    busy=true
    const report=message=>{
      if(cancelled()||closed)throw new Stop('Disconnected. Restart your review.')
      phase(message)
    }
    try{
      if(a.op==='plan'){
        // One proposal at a time, including across multiple tabs. A new
        // plan invalidates the previous approval handle before any work.
        discard()
        let fit
        try{fit=request(a.input,counts)}catch(e){return blocked(e.message)}
        if(fit.reason)return blocked(fit.reason)
        report('Checking the selected Git revision…')
        fresh()
        const plan={version:2,head,base:base??null,counts,...fit,rooms:[],attempts:[]}
        const expected=inspectPlan(plan)
        await run(async execute=>{
          for(const role of ['home','work']){
            const home=role==='home'
            for(let attempt=1;attempt<=2;attempt++){
              report(attempt===2?'Checking the proposal again…':home?'Home is checking pickup and both walks…':'Work is choosing a check from the changed categories…')
              const note=attempt===1?'':home?'Check the confirmed pickup and the walk for ONE leg.':'Follow the category priorities and exact durations in the handbook.'
              const data=await execute(role,'investigate',privateDesk(plan),undefined,note)
              verifyPrivateRole(role,data,plan)
              if(isDeepStrictEqual(data.agent.answer,expected[role])){
                plan.rooms.push(data)
                plan.attempts.push(attempt)
                break
              }
              if(attempt===2)throw new Stop('The agent’s proposal did not match the local checks. Nothing approved. Review the inputs and try again.')
            }
          }
        })
        report('Checking the two proposals against your available time…')
        fresh()
        plan.reviewed=iso()
        const id=key()
        pending={id,plan,timer:setTimeout(discard,300000).unref()}
        return {status:'review',id,proof:proof(plan.rooms),home:plan.home,work:plan.work,check,minutes,summary,items,moved:plan.work.end!==plan.settings.deadline}
      }
      if(a.op!=='decide'||typeof a.approve!=='boolean'||!pending||a.id!==pending.id)return blocked(expired)
      const {plan}=pending
      discard()
      if(!a.approve)return {status:'declined'}
      report('Confirming the Git revision and approval…')
      fresh()
      plan.approved=iso()
      const elapsed=Date.parse(plan.approved)-Date.parse(plan.reviewed)
      if(elapsed<0||elapsed>=300000)return blocked(expired)
      plan.approval=binding(plan)
      await run(async execute=>{
        for(const side of ['home','work']){
          report(side==='home'?'Home writer is preparing the private calendar…':'Work writer is preparing a separate calendar…')
          const role='publish-'+side
          const data=await execute(role,'publish',privateDesk(plan),{[side]:plan[side]})
          verifyPrivateRole(role,data,plan)
          plan.rooms.push(data)
        }
      })
      report('Verifying the calendars and permission checks…')
      verifyPrivateDay(plan)
      fresh()
      const file=(label,download,body)=>({label,download,body})
      return {status:'approved',proof:proof(plan.rooms),files:[
        file('Home calendar','home.ics',plan.rooms[2].event),
        file('Work calendar','work.ics',plan.rooms[3].event),
        file('Work checklist','release-review.md',inspectPlan(plan).brief),
        file('Private receipt','private-day.json',JSON.stringify(plan,null,2)+'\n')
      ]}
    }catch(e){
      if(e instanceof Stop)return blocked(e.message)
      // Never let CLI stderr, model content, paths or unexpected input values escape.
      return blocked('Could not verify the local run. Check Docker, OpenShell and Ollama with qwen3.5:9b, then try again. No files released.')
    }finally{busy=false}
  }
  return {action,close(){closed=true;discard()}}
}
