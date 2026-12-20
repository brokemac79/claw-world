import {accessBits,accessMap} from './access-map.js'
import {inspectDay,commitment} from './day-check.mjs'
import {saveReview} from './work-review.mjs'

const names=['private-day.json','home.ics','work.ics','release-review.md']
const titles=['Private receipt','Home calendar','Work calendar','Work checklist']
const encoder=new TextEncoder()
const equal=(b,s)=>{
  const expected=encoder.encode(s)
  return b.length===expected.length&&expected.every((v,i)=>b[i]===v)
}
async function receipt(source,rules){
  if(!globalThis.crypto?.subtle)throw Error('No local digest')
  const data=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(source))
  const files=inspectDay(data,rules)
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(commitment(data)))
  const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  if(hex!==data.approval)throw Error('Approval mismatch')
  return {files,bits:accessBits(data.rooms),privateWork:data.version===3}
}
// No owner content or chosen filename is displayed, logged, persisted, copied,
// or sent to another frame. Forget references on every navigation.
export function installFileCheck({captured,rules,template},show,identify){
  const originals=captured.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
  const example=JSON.parse(new TextDecoder().decode(originals[0]))
  const el=id=>document.getElementById(id)
  const input=el('file-pick'),box=el('file-inspect')
  // Only the fixed demonstration can produce a sheet in this view. The
  // private file picker continues to discard the owner's four inputs.
  const sheet=document.createElement('button')
  sheet.className='under'
  sheet.hidden=true
  sheet.textContent='Save the example’s interactive Work review ↓'
  sheet.onclick=()=>saveReview(template,{counts:example.counts,date:example.settings.date,work:example.work},true)
  const security=el('file-security')
  security.after(sheet)
  // Only these four fixed, fictional downloads can ever appear here.
  const archive=el('sample-files')
  const links=archive.querySelector('div')
  names.forEach((name,i)=>{
    const a=document.createElement('a')
    a.href='data:application/octet-stream;base64,'+captured[i]
    a.download=a.textContent=name
    links.append(a)
  })
  let seq=0,back='week'
  const rows=names.map((name,i)=>{
    const card=document.createElement('li')
    const inner=document.createElement('div'),title=document.createElement('strong'),small=document.createElement('small')
    title.textContent=titles[i]
    small.textContent=name
    inner.append(title,small)
    const label=document.createElement('span')
    card.append(inner,label)
    el('file-list').append(card)
    return (state,text)=>{card.dataset.check=state;label.textContent=text}
  })
  function result(state,heading,body){
    box.dataset.result=state
    el('file-status').textContent=heading
    el('file-note').textContent=body
    if(state!=='pending')el('file-status').parentNode.scrollIntoView({block:'nearest'})
  }
  function clear(){
    seq++
    security.replaceChildren()
    sheet.hidden=true
    archive.hidden=true
    archive.open=false
    el('file-heading').textContent='Still the plan you approved?'
    identify(false)
    input.value=''
    for(const row of rows)row('pending','Waiting')
    result('pending','Choose four files','Or try the controls below with a recorded release.')
    el('file-kind').textContent='On this device'
    for(const b of box.querySelectorAll('[data-alter]'))b.setAttribute('aria-pressed','false')
  }
  async function check(buffers,request,recorded=false){
    if(request!==seq)return
    if(!globalThis.crypto?.subtle){
      result('bad','Open a local copy','This browser needs a local file or a secure origin to check receipts.')
      return
    }
    let checked
    try{checked=await receipt(buffers[0],rules)}
    catch{
      if(request!==seq)return
      rows[0]('bad','Rejected')
      for(const row of rows.slice(1))row('pending','Unchecked')
      result('bad','Stop here','The receipt did not pass the checks. Review its format, timing, approval and OpenShell evidence before using any file.')
      return
    }
    if(request!==seq)return
    rows[0]('ok','Consistent')
    const failed=[]
    checked.files.forEach((text,i)=>{
      const ok=equal(buffers[i+1],text)
      rows[i+1](ok?'ok':'bad',ok?'Matches':'Changed')
      if(!ok)failed.push(titles[i+1])
    })
    if(failed.length){
      result('bad','Check before importing',failed.join(', ')+' · The file differs from the approved version. Get a clean copy from the same run.')
    }else{
      security.append(accessMap(checked.bits,recorded,checked.privateWork))
      result('ok','All four agree',recorded?
        'The calendars and checklist match the filmed receipt. Work read two files and never got the pickup times. The check can’t prove who made the files.':
        'Both calendars and the checklist match the receipt. It records 36 baseline and 36 enforced checks. A match cannot prove who made them.')
    }
  }
  async function demo(kind){
    clear()
    const n=seq
    el('file-kind').textContent=kind==='clean'?'Recorded · 17 min each way':'Edited only in this tab'
    el('file-heading').textContent='Pickup at '+example.settings.pickup
    identify(true)
    box.querySelector('[data-alter='+kind+']').setAttribute('aria-pressed','true')
    const files=originals.slice()
    if(kind==='time')files[2]=encoder.encode(new TextDecoder().decode(files[2])
      .replace('DTSTART:20261223T131300','DTSTART:20261223T131400'))
    if(kind==='access'){
      const copy=structuredClone(example)
      copy.rooms[1].checks.homeRead='allowed'
      files[0]=encoder.encode(JSON.stringify(copy))
    }
    await check(files,n,true)
    if(n!==seq)return
    sheet.hidden=kind!=='clean'||box.dataset.result!=='ok'
    archive.hidden=sheet.hidden
    if(kind==='time'&&box.dataset.result==='bad')el('file-note').textContent='Work’s calendar starts at 13:14. The approved start was 13:13. The check would lose a minute.'
    if(kind==='access'&&box.dataset.result==='bad')el('file-note').textContent='The edited receipt says Work could read the Home notice. The policy requires that read to be denied. The original run is untouched.'
  }
  for(const b of box.querySelectorAll('[data-alter]'))b.onclick=()=>demo(b.dataset.alter)
  const pick=el('file-choose')
  const local=location.protocol==='file:'||['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  pick.hidden=!local
  if(!local)el('file-where').textContent='To check your own files, open a trusted offline copy on your computer.'
  pick.onclick=()=>{clear();input.click()}
  input.addEventListener('cancel',clear)
  input.onchange=async()=>{
    const files=[...input.files]
    clear()
    if(!files.length||!local)return
    el('file-kind').textContent='Your files · private check'
    const n=seq
    try{
      // Browser downloads may be suffixed with " (1)".
      const sorted=names.map(name=>files.filter(f=>f.name.replace(/ \(\d+\)(?=\.[^.]+$)/,'')===name))
      if(files.length!==4||sorted.some((list,i)=>list.length!==1||list[0].size>(i?8192:262144)))throw Error()
      const buffers=await Promise.all(sorted.map(async([f])=>new Uint8Array(await f.arrayBuffer())))
      await check(buffers,n)
    }catch{
      if(n===seq)result('bad','Select one complete set','Use the four original My day files from one run, with the names shown. Choose all four at once.')
    }
  }
  el('file-clear').onclick=clear
  for(const b of document.querySelectorAll('[data-files]')){
    b.onclick=()=>{
      back=b.dataset.files
      clear()
      show('files')
      el('file-heading').focus({preventScroll:true})
      el('file-back').textContent=back==='week'?'← Back to planner':'← Back to evidence'
    }
  }
  el('file-back').onclick=()=>{
    clear()
    show(back)
    document.querySelector('[data-files='+back+']').focus()
  }
  el('casebook').addEventListener('cancel',()=>{
    if(el('run-index').hidden)clear()
  })
  el('casebook').addEventListener('close',clear)
  return clear
}
