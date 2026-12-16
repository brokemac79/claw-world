import {profile,shortcuts,save} from './sim.js'
import {stops} from './city.js'
const gh='https://github.com/openclaw/',repo=gh+'openclaw',chat='https://openclaw.ai/discord'
const link=(url,txt)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+txt+' ↗</a>'
const evidence=link(repo+'/issues/221750','Issue #221750')+link(repo+'/pull/221766','Merged PR #221766')
const moments=['17:39 UTC · Reported','17:57 UTC · PR opened','20:41 UTC · Merged','20:41 UTC · Issue closed']
export function community(ui,walk,ship,replay){
 const {show,btn,para,html}=ui
 let fix=0,passed=false,review=false
 function tryFix(){
  show('PR Workshop','Clawtibutor  /  Toy regression')
  para('A child session should honour its own fast-mode setting on the very first turn, falling back to its parent only when unset. Choose the fix.')
  const choices=['return parent','return child || parent','return child ?? parent']
  const implementations=[(child,parent)=>parent,(child,parent)=>child||parent,(child,parent)=>child??parent]
  const panel=document.createElement('pre')
  choices.forEach((v,i)=>btn(v,()=>{fix=i;passed=review=false;tryFix()},fix===i?'selected':''))
  const tests=[[true,false,true],[false,true,false],[undefined,true,true]]
  const run=()=>{
   const rows=tests.map(([a,b,want])=>[implementations[fix](a,b)===want,String(a??'unset')+' / '+b+' → '+want])
   panel.textContent='Child / parent → expected\n'+rows.map(([ok,str])=>(ok?'✓  ':'×  ')+str).join('\n')
   passed=rows.every(([ok])=>ok);panel.className=passed?'pass':'fail'
   next.disabled=!passed
  }
  document.getElementById('content').append(panel)
  btn('Run 3 checks',run,'primary')
  const next=btn('Send to review →',()=>walk(3));next.disabled=!passed
  if(passed)run()
  para('A simplified exercise, not the production patch. No code is submitted.')
 }
 function venue(id){
  show(stops[id].name,'Community district   /   '+(id+1)+' of 9')
  if(id===0){
   para('Fictional Discord thread  ·  #help')
   html('<blockquote><b>Rowan</b>   My child session starts slowly even with fast mode on.</blockquote><blockquote><b>Lumen · Clawtibutor</b>   Reproduced on the first turn. I’ll take it to the workshop.</blockquote><blockquote><b>Harbour · Maintainer</b>   Check that an explicit “off” still wins, too.</blockquote>')
   btn('Trace the fix →',()=>walk(1),'primary')
   btn('Watch a fix',replay)
   html(link(chat,'Join the real Discord'))
  }else if(id===1){
   para('Public GitHub snapshot  ·  13 Dec 2026')
   html('<strong>Visible child sessions ignore an explicit fast mode setting</strong><pre>'+moments.join('\n')+'</pre>'+evidence)
   btn('Try the fix →',()=>walk(2),'primary')
   btn('Raise a different issue',()=>issue('openclaw'))
  }else if(id===2)tryFix()
  else if(id===3){
   if(!passed){para('A maintainer needs a passing regression check before this demo can ship.');btn('Open the workshop',()=>walk(2),'primary')}
   else{
    para('You’re reviewing the demo patch. Explicit false must override inherited true. What does the new code return?')
    html('<pre>child = false\nparent = true\nreturn child ?? parent</pre>')
    const result=para('Three checks passed. Review pending.')
    btn('True',()=>{review=false;result.textContent='Not quite. Only null or undefined falls back.';release.disabled=true})
    btn('False',()=>{review=true;result.textContent='Correct. Approved for the demo release.';release.disabled=false},'primary')
    const release=btn('Merge & light the tower →',()=>{if(review){review=passed=false;ship()}})
    release.disabled=!review
   }
   html(link(repo+'/pulls','Real pull requests'))
  }else if(id===4){
   para('In the real repository, #221766 changed three files (+45 / −1). It merged one second before #221750 closed. Merge is not proof of a release.')
   html(evidence+link(repo+'/releases','Published releases'))
   btn('Launch fireworks',ship,'primary')
  }else if(id===5){
   para('Try a neighbour’s skill. Adding it changes only this local demo, never your OpenClaw installation.')
   shortcuts.forEach((s,i)=>btn(s+(profile.skills.includes(s)?'  ✓':''),()=>skill(i)))
   html(link('https://clawhub.ai/','Browse ClawHub'))
  }else if(id===6){
   para('Demo honours  ·  Fictional residents')
   html('<blockquote>✦  Rowan · First reproduction</blockquote><blockquote>✦  Lumen · Regression test</blockquote><blockquote>✦  Harbour · Careful review</blockquote>')
   html(link(repo+'/graphs/contributors','Real contributors'))
  }else if(id===7){
   para('A few public milestones · dates in UTC')
   html(link(repo,'24 Nov 2025 · Repository created')+link(gh+'clawhub','3 Jan 2026 · ClawHub repository created')+link(repo+'/releases/tag/v2026.12.10','12 Dec 2026 · v2026.12.10 published'))
   btn('Replay the December fix',()=>walk(1),'primary')
  }else{
   para('Independent concept, not an official Foundation space. Choose a route through the city.')
   btn('Community → workshop',()=>walk(0),'primary')
   btn('Skills → showcase',()=>walk(5))
   btn('Find an issue to tackle',()=>issue('openclaw'))
   html(link(repo+'/milestones','Project milestones')+link(repo+'/blob/main/CONTRIBUTING.md','Contribution guide'))
  }
 }
 function issue(name){
  const url=gh+name
  show('Issue desk','GitHub  /  openclaw/'+name)
  for(const r of ['openclaw','clawhub'])btn(r,()=>issue(r),name===r?'selected':'')
  para('Check for duplicates first. Use a minimal reproduction, expected vs actual behaviour and the version. Remove secrets and private logs.')
  html(link(url+'/issues','Search issues')+link(url+'/issues/new/choose','Choose a GitHub issue template')+link(url+'/pulls','Browse PRs')+link(url+'/compare','Compare your fix'))
  para('Write a draft here or use the official template. No draft text leaves this tab. Check the download for private details before sharing.')
  const fields=['Summary','Steps to reproduce','Expected result','Actual result','Version and platform'].map((title,i)=>{
   const area=document.createElement('textarea')
   area.placeholder=title;area.setAttribute('aria-label',title);area.rows=i===1?3:1;area.maxLength=3000
   document.getElementById('content').append(area)
   return [title,area]
  })
  const result=para('')
  btn('Download draft ↓',()=>{
   if(fields.some(([,el])=>!el.value.trim())){result.textContent='Fill in all five fields first.';return}
   const text=fields.map(([label,a])=>'## '+label+'\n'+a.value.trim()).join('\n\n')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}));a.download=name+'-issue.md'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  },'primary')
 }
 function skill(i){
  const name=shortcuts[i],installed=profile.skills.includes(name)
  show(name,'Showcase  /  local skill')
  const examples=[['Night Library','Turn three field notes into a morning briefing.'],['Beacon Studio','Extract a colour palette from the night sky.'],['Code Campus','Build release notes from a merged pull request.']]
  para(examples[i].join(' · '))
  const out=para('Ready to run on sample data.')
  btn('Run demo',()=>{
   if(i===0){
    const notes=[['Cloud cover',73],['Forecast',18],['Wind speed',45]]
    out.textContent='Brief · '+notes.sort((a,b)=>b[1]-a[1]).map(([label,v])=>label+': '+v+({Forecast:'°C','Wind speed':' km/h'}[label]||'%')).join(' · ')
   }else if(i===1){
    out.replaceChildren()
    for(const col of ['#124567','#64cbd9','#ffc277',profile.color]){
     const a=document.createElement('span');a.style.cssText='display:inline-block;border-top:24px solid '+col+';margin:7px;font:13px monospace';a.textContent=col;out.append(a)
    }
   }else out.textContent='Fix · New child sessions now honour fast mode immediately. #221766 · 3 files, 44 net lines.'
  },'primary')
  btn(installed?'Remove from demo':'Add to my demo',()=>{
   profile.skills=installed?profile.skills.filter(x=>x!==name):[...profile.skills,name];save();skill(i)
  })
 }
 return {venue,skill,issue}
}
