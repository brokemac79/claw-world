import {importBusy} from './read-day.js'
import {extractNotice} from './notice.mjs'
import {saveReview} from './work-review.mjs'
// This script is bundled into the private loopback page. Keep the token in
// memory, remove it from history and never put it in a request URL.
const token=location.hash.slice(1)
history.replaceState(null,'','/')
let proposal,noticeId,noticeVersion=0,offer,revision
const links=[]
function clear(){
  proposal=undefined
  offer=undefined
  noticeVersion++
  noticeId=undefined
  for(const url of links)URL.revokeObjectURL(url)
  links.length=0
}
addEventListener('pagehide',clear)
function preview(result){
  if(result.status==='blocked'&&result.change){
    offer=result.change.id
    delete result.change.id
  }
  return result
}
async function call(message,onPhase){
  const error=new Error('Reopen the original private link on this computer. If it expired, ask OpenClaw to start again.')
  try{
    if(!/^[a-f0-9]{64}$/.test(token))throw error
    const res=await fetch('/today',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Day-Key':token},body:JSON.stringify(message)})
    if(!res.ok)throw error
    const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
    let line=''
    for(;;){
      const {value,done}=await reader.read()
      if(done)throw error
      const pieces=(line+value).split('\n')
      line=pieces.pop()
      for(const s of pieces){
        const row=JSON.parse(s)
        if(row.result)return row.result
        if(row.phase)onPhase?.(row.phase)
      }
    }
  }catch{throw error}
}
window.dayDesk=Object.freeze({
  saveReview:sheet=>saveReview(WORK_REVIEW,sheet),
  open:()=>call({op:'open'}),
  importBusy,
  extractNotice,
  async adopt(){
    if(!offer)throw Error('Check the latest changes again.')
    const id=offer
    clear()
    const {revision:next,...result}=await call({op:'adopt',id})
    if(result.status==='updated')revision=next
    return preview(result)
  },
  forgetNotice(){noticeId=undefined;noticeVersion++},
  async askHome(lines,walk,onPhase){
    clear()
    const version=noticeVersion
    const {id,...reply}=await call({op:'notice',lines,walk},onPhase)
    if(version===noticeVersion&&reply.status==='suggested')noticeId=id
    return reply
  },
  async plan(input,onPhase){
    const source=noticeId
    clear()
    const {id,...result}=await call({op:'plan',input,source,revision},onPhase)
    if(result.status==='review')proposal=id
    return preview(result)
  },
  async decide(approve,onPhase){
    if(!proposal||typeof approve!=='boolean')throw Error('Review a new plan first.')
    const id=proposal
    clear()
    const result=await call({op:'decide',approve,id},onPhase)
    if(result.status==='approved')result.files=result.files.map(({label,download,body})=>{
      const type=download.endsWith('.ics')?'text/calendar':download.endsWith('.json')?'application/json':'text/markdown'
      const href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
      links.push(href)
      return {label,download,href}
    })
    return preview(result)
  }
})
