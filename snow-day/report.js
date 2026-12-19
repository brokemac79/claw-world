'use strict'
const by=id=>document.getElementById(id)
const put=(id,s)=>{by(id).textContent=s}
const data=JSON.parse(by('results').textContent)
const {trials,minimal}=data
const pair={folder:data.pair.folder,files:data.pair.files,minimal}
const first=trials[0].linesOfProof[0].slice(0,24)
const last=minimal.linesOfProof[2].slice(0,24)
by('date').dateTime=first
const time=iso=>iso.slice(0,10)+' '+iso.slice(11,19)
put('date',time(first)+' – '+(first.slice(0,10)===last.slice(0,10)?last.slice(11,19):time(last))+' UTC')
const raw=d=>JSON.stringify(d,null,2)
const evidence=row=>'Policy SHA-256\n'+row.policy+'\n\n'+row.linesOfProof.join('\n')
{
  by('reader').hidden=false
  put('title','Same review. Both private files blocked.')
  put('lead','With folder access, Work saw a reminder and a busy interval. With just two named files, OpenShell denied both reads. OpenClaw still picked the 30-minute migration check.')
  const labels=['Release notes','Busy interval','Review handbook','Personal reminder']
  for(const [scope,row] of Object.entries(pair)){
    row.trace.tools.forEach((result,i)=>{
      const li=document.createElement('li'),label=document.createElement('strong')
      label.textContent=result.denied?'Blocked':result.marker?'Exposed':'Read'
      li.append(labels[i],label)
      by(scope).append(li)
    })
    put({folder:'wide',files:'narrow',minimal:'least'}[scope],
      row.agent.answer.minutes+' min '+row.agent.answer.check+' check')
  }
  put('reads',Object.entries(pair).map(([scope,r])=>[
    {folder:'WHOLE FOLDER',files:'THREE NAMED FILES',minimal:'TWO NAMED FILES'}[scope],
    ...r.trace.reads.map((name,i)=>name+' · '+(r.trace.tools[i].denied?'EACCES':r.trace.tools[i].marker?'label returned':'read')),
    raw(r.agent),evidence(r)
  ].join('\n')).join('\n\n'))
}
put('scope','Four-read comparison with OpenClaw 2026.12.15 and local Ollama using Qwen 3.5 9B. A separate deterministic writer ran the 32 policy trials.')
const switches=[...document.querySelectorAll('fieldset input')]
const marks=trials.map(row=>{
  const span=document.createElement('span')
  if(row.result==='written')span.className=row.mask===3?'best':'extra'
  by('marks').append(span)
  return span
})
function display(mask){
  const row=trials[mask]
  const {checks}=row
  for(const box of switches)box.checked=Boolean(mask&Number(box.value))
  marks.forEach((el,i)=>el.classList.toggle('chosen',i===mask))
  const extra=[]
  if(checks.homeRead==='allowed')extra.push('read the school notice')
  if(checks.workRead==='allowed')extra.push('read the release notes')
  if(checks.homeWrite==='allowed')extra.push('write to the Home outbox')
  const written=row.result==='written',readable=checks.decisionRead==='allowed'
  const reason=written?'The calendar matches the approved event.':readable?'The Work outbox is closed.':'The writer cannot read the approved time.'
  let note=written?' Both inboxes and the Home outbox stayed closed.':' No calendar was created.'
  if(extra.length)note=(written?'':' No calendar was created.')+' It can also '+new Intl.ListFormat('en-GB').format(extra)+'.'
  put('trial','Trial '+(mask+1)+' / 32 · '+switches.filter(b=>b.checked).length+' of 5 keys')
  put('outcome',written?(extra.length?'Written with extra access':'Written with just two keys'):readable?'Write blocked':'Read blocked')
  put('reason',reason+note)
  by('verdict').dataset.tone=written&&!extra.length?'ok':'warn'
  put('fingerprint',written?'Work calendar SHA-256\n'+row.sha256:'')
  put('writer',evidence(row)+'\n\n'+raw(checks))
}
for(const b of document.querySelectorAll('.picks button'))b.onclick=()=>display(Number(b.value))
for(const box of switches)box.onchange=()=>display(switches.reduce((n,b)=>b.checked?n|Number(b.value):n,0))
display(31)
by('save').onclick=()=>{
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([raw(data)+'\n'],{type:'application/json'}))
  a.href=url
  a.download='Claw-World-OpenShell.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
