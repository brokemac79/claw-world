// This entry point is a file, never a loopback client. No OpenClaw or
// OpenShell results can be produced from this path.
import {clockRisk} from './local-clock.mjs'
import {importBusy} from './read-day.js'
import {fit} from './week.mjs'
import {calendar} from './plan.mjs'
import {preferences,approvalTime} from './day-check.mjs'
import {estimate,handover} from './change-set.mjs'
import {saveReview} from './work-review.mjs'
import {compareWalks} from './walk-view.js'

const {settings,counts}=DRAFT_INPUT
const budget=estimate(counts)
const urls=[]
let pending
function clear(){
  pending=undefined
  for(const url of urls)URL.revokeObjectURL(url)
  urls.length=0
}
addEventListener('pagehide',clear)
function download(label,name,body,type){
  const href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
  urls.push(href)
  return {label,download:name,href}
}
window.dayDesk=Object.freeze({
  saveReview:sheet=>saveReview(WORK_REVIEW,sheet),
  offline:true,importBusy,clear,compareWalks,
  open:()=>({...preferences(settings),summary:budget.summary,minutes:budget.minutes,check:budget.check}),
  plan(input){
    clear()
    const {length,meetings,imported,...prefs}=input
    const {date,deadline}=preferences(prefs)
    const {error,home,work}=fit({...prefs,length,meetings,imported})
    if(error)return {status:'blocked',reason:error}
    const reason=clockRisk(date,home,work)
    if(reason)return {status:'blocked',reason}
    pending={date,home,work,length}
    return {status:'review',home,work,minutes:length,moved:work.end!==deadline,
      summary:budget.summary,items:budget.items,check:budget.check}
  },
  decide(yes){
    if(!pending||typeof yes!=='boolean')throw Error('Make a fresh plan first.')
    const {date,home,work,length}=pending
    clear()
    if(!yes)return {status:'declined'}
    const reason=clockRisk(date,home,work)
    if(reason)return {status:'blocked',reason}
    const stamp=approvalTime(new Date().toISOString())
    const day=date.replaceAll('-','')
    return {status:'approved',sheet:{date,work,counts},files:[
      download('Home calendar','home.ics',calendar(day,home,'home',stamp),'text/calendar'),
      download('Work calendar','work.ics',calendar(day,work,'work',stamp),'text/calendar'),
      download('Work checklist','release-review.md',handover(counts,date,work,length),'text/markdown')
    ]}
  }
})
