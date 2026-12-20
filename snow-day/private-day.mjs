import {randomBytes} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {clockRisk} from './local-clock.mjs'
import {estimate} from './change-set.mjs'
import {request,preferences,privateDesk,inspectPlan,binding} from './day-plan.mjs'
import {verifyPrivateDay,verifyPrivateRole} from './evidence.mjs'
import {room,withKit} from './run-room.mjs'
import {revision} from './release.mjs'
import {updateDesk,proposedTime} from './notice.mjs'

export const key=()=>randomBytes(32).toString('hex')
const blocked=reason=>({status:'blocked',reason})
const changed='The selected Git revision is unavailable. Check the checkout and try again.'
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
export function session({dir,base,initial,settings,pull=false,read=()=>revision(dir,base),run=live,now=Date.now}){
  const source=next=>pull?{pull:next.draft?'draft':'open',total:next.total}:{}
  const defaults={...preferences(settings),summary:estimate(initial.counts).summary,...source(initial)}
  let pending,suggestion,offer,selection,busy=false,closed=false
  const outline=({counts})=>{
    const {summary,check,minutes}=estimate(counts)
    return {summary,check,minutes}
  }
  const readable=async()=>{
    let next
    try{
      next=await read()
      outline(next)
    }catch{throw new Stop(pull?'Could not recheck this open pull request. Confirm GitHub access and try again. No files released.':changed)}
    if(closed)throw new Stop('Disconnected. Restart your review.')
    return next
  }
  const offerChange=(snapshot,next)=>{
    // The browser receives only categories and a one-use choice. Never
    // accept a path, commit, estimate or ref name from a browser.
    const error=new Stop('Git revision changed. No files released.')
    const id=key()
    offer={id,next,at:now(),before:snapshot}
    error.change={id,before:outline(snapshot),after:outline(next),range:pull?'pull':base?'base':'last'}
    throw error
  }
  const fresh=async(snapshot,cancelled)=>{
    const next=await readable()
    if(cancelled())throw new Stop('Disconnected. Restart your review.')
    if(!isDeepStrictEqual(next,snapshot))offerChange(snapshot,next)
  }
  const upcoming=({settings,home,work})=>{
    const reason=clockRisk(settings.date,home,work,now())
    if(reason)throw new Stop(reason)
  }
  const discard=()=>{
    clearTimeout(pending?.timer)
    pending=undefined
  }
  const forgetSuggestion=()=>{
    clearTimeout(suggestion?.timer)
    suggestion=undefined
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
      if(a.op==='adopt'){
        const current=offer
        if(!current||a.id!==current.id)return blocked('Check for changes again. Another review has replaced this choice.')
        offer=undefined
        if(now()<current.at||now()-current.at>=300000)return blocked('Git preview expired. Check for changes again.')
        report('Checking the selected Git revision…')
        // If HEAD has moved again, compare the new value with what the
        // user started from, even if it has returned to the original commit.
        const next=await readable()
        if(cancelled()||now()<current.at||now()-current.at>=300000)return blocked('Git preview expired. Check for changes again.')
        if(!isDeepStrictEqual(next,current.next)){
          if(isDeepStrictEqual(next,current.before))return blocked('Git returned to the original revision. Find a new slot.')
          return offerChange(current.before,next)
        }
        selection={id:key(),snapshot:next}
        return {status:'updated',revision:selection.id,...outline(next),...source(next)}
      }
      if(a.op==='notice'){
        // A different source invalidates any older review. Retain only the
        // verified time and role evidence, never the timing lines.
        discard()
        offer=undefined
        forgetSuggestion()
        const {lines,walk}=a
        let input
        try{input=updateDesk(lines,walk)}catch{return blocked('Check the timing words and walk, or enter pickup by hand.')}
        report('Home is reading the timing extract…')
        const data=await run(execute=>execute('home','investigate',input,undefined,'',null,report))
        if(closed||cancelled())throw new Stop('Disconnected. Ask Home again.')
        verifyPrivateRole('home',data)
        let pickup
        try{pickup=proposedTime(lines,walk,data.agent.answer)}
        catch{return blocked('Home could not confirm one pickup time. Check with the school and enter it by hand.')}
        const id=key()
        suggestion={id,at:now(),data,timer:setTimeout(forgetSuggestion,300000).unref()}
        return {status:'suggested',id,pickup,proof:proof([data])}
      }
      if(a.op==='plan'){
        // One proposal at a time, including across multiple tabs. A new
        // plan invalidates the previous approval handle before any work.
        discard()
        offer=undefined
        const snapshot=a.revision===undefined?initial:a.revision===selection?.id?selection.snapshot:null
        if(!snapshot)return blocked('Another tab changed the Git selection. Reopen the private link.')
        const {counts,head}=snapshot
        const {summary,minutes,items,check}=estimate(counts)
        let fit
        try{fit=request(a.input,counts)}catch(e){return blocked(e.message)}
        if(fit.reason)return blocked(fit.reason)
        report('Checking the selected Git revision…')
        await fresh(snapshot,cancelled)
        const plan={version:3,head,base:pull?snapshot.base:(base??null),counts,...fit,rooms:[],attempts:[]}
        const expected=inspectPlan(plan)
        upcoming(plan)
        const selected=suggestion
        forgetSuggestion()
        if(a.source!==undefined){
          if(!selected||a.source!==selected.id||now()<selected.at||now()-selected.at>=300000||
            !isDeepStrictEqual(selected.data.agent.answer,expected.home))
            return blocked('The Home suggestion changed or expired. Ask Home again or enter the time yourself.')
          plan.rooms.push(selected.data)
          plan.attempts.push(1)
        }
        await run(async execute=>{
          for(const role of plan.rooms.length?['work']:['home','work']){
            const home=role==='home'
            for(let attempt=1;attempt<=2;attempt++){
              report(attempt===2?'Checking the proposal again…':home?'Home is checking pickup and both walks…':'Work is choosing a check from the changed categories…')
              const note=attempt===1?'':home?'Check the confirmed pickup and the walk for ONE leg.':'Follow the category priorities and exact durations in the handbook.'
              const data=await execute(role,'investigate',privateDesk(plan),undefined,note,null,report)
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
        await fresh(snapshot,cancelled)
        upcoming(plan)
        plan.reviewed=iso()
        const id=key()
        pending={id,plan,snapshot,timer:setTimeout(discard,300000).unref()}
        return {status:'review',id,proof:proof(plan.rooms),home:plan.home,work:plan.work,check,minutes,summary,items,moved:plan.work.end!==plan.settings.deadline}
      }
      if(a.op!=='decide'||typeof a.approve!=='boolean'||!pending||a.id!==pending.id)return blocked(expired)
      const {plan,snapshot}=pending
      discard()
      if(!a.approve)return {status:'declined'}
      report('Confirming the Git revision and approval…')
      await fresh(snapshot,cancelled)
      plan.approved=iso()
      const elapsed=Date.parse(plan.approved)-Date.parse(plan.reviewed)
      if(elapsed<0||elapsed>=300000)return blocked(expired)
      upcoming(plan)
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
      await fresh(snapshot,cancelled)
      upcoming(plan)
      const file=(label,download,body)=>({label,download,body})
      const sheet={date:plan.settings.date,work:plan.work,counts:plan.counts}
      return {status:'approved',proof:proof(plan.rooms),sheet,files:[
        file('Home calendar','home.ics',plan.rooms[2].event),
        file('Work calendar','work.ics',plan.rooms[3].event),
        file('Work checklist','release-review.md',inspectPlan(plan).brief),
        file('Private receipt','private-day.json',JSON.stringify(plan,null,2)+'\n')
      ]}
    }catch(e){
      if(e instanceof Stop)return e.change?{...blocked(e.message),change:e.change}:blocked(e.message)
      // Never let CLI stderr, model content, paths or unexpected input values escape.
      return blocked('Could not verify the local run. Check Docker, OpenShell and Ollama with qwen3.5:9b, then try again. No files released.')
    }finally{busy=false}
  }
  return {action,close(){closed=true;forgetSuggestion();discard()}}
}
