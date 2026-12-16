// Draw only numeric aggregates on a separately recorded, audited Showcase loop.
// This file never takes a snapshot of the surrounding page.
export function showReel(parent,stats,{add,button}){
 const {days,completed,minutes,delivered,start,partial,measured}=stats
 const dates=days.map((_,i)=>new Date(start+i*86400000))
 const when=(n,opts={month:'short',day:'numeric'})=>dates[n].toLocaleDateString('en-GB',{...opts,timeZone:'UTC'})
 const peak=Math.max(...days),winner=days.indexOf(peak)
 const date=when(0)+' – '+when(6)+' · UTC'
 const label='Sample-Claw-Wrapped-'+dates[0].toISOString().slice(0,10)
 const span=minutes>59?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes+' min'
 const labels=stats.skills||stats.projects?[stats.skills?stats.skills+' skill labels':'',stats.projects?stats.projects+' project labels':''].filter(Boolean).join(' · '):''
 const scenes=[
  ['My week','in Claw HQ',date],
  [String(completed),'successful runs','Scheduled work · 7 UTC dates'],
  [measured?span:'—','of run time',measured+' measured runs · may overlap'],
  [String(delivered),'delivery receipts','Reported as delivered · not read receipts'],
  [when(winner,{weekday:'long'}),'peak day',peak+' successful runs'+(days.filter(x=>x===peak).length>1?' · tied':'' )],
  ['Claw HQ','That’s my week.',labels||date]
 ]
 if(!completed){
  add(parent,'p','No successful scheduled runs in this period. Try the other week.');return ()=>{}
 }
 const summary=date+' · '+completed+' successful scheduled runs · '+(measured?span+' total recorded time':'runtime unavailable')+' · '+delivered+' delivery receipts · '+when(winner)+' peak.'
 add(parent,'p',summary)
 if(labels)add(parent,'p',labels+' · counts from your own tags on retained successful jobs, included in the film. Names stay here.')
 const screen=add(parent,'canvas');screen.width=1280;screen.height=720
 screen.setAttribute('aria-label',summary)
 const g=screen.getContext('2d'),movie=document.createElement('video')
 movie.muted=true;movie.playsInline=true;movie.loop=true;movie.preload='auto'
 const buttons=add(parent,'div','','sQuick'),status=add(parent,'p','Loading local footage…')
 let disposed=false,active=false,raf,recording,stream,url,download,started
 function end(){
  active=false;cancelAnimationFrame(raf);movie.pause()
  if(recording?.state==='recording')recording.stop()
  else stream?.getTracks().forEach(t=>t.stop())
  preview.disabled=record.disabled=false;stop.hidden=true
 }
 function draw(time){
  const idx=Math.min(5,Math.floor(time/5)),p=(time%5)/5,scene=scenes[idx]
  const ink='#081522',mint='#87f3d3',gold='#ffd392',coral='#ff8a62'
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function text(str,x,y,s,color='#faf7ed',font='Space',w=550){g.font='bold '+s+'px '+font;g.fillStyle=color;g.fillText(str,x,y,w)}
  rect(0,0,1280,720,ink)
  if(movie.readyState>=2){
   const zoom=(idx===0||idx===5)?1:1.17
   const w=660/zoom,h=516/zoom
   const x=(idx%2?0:1152-w)+(idx%2?1:-1)*p*35
   g.drawImage(movie,x,93+(516-h)*.45,w,h,585,75,695,582)
   const shade=g.createLinearGradient(580,0,830,0)
   shade.addColorStop(0,ink);shade.addColorStop(1,'#08152200');rect(580,74,252,586,shade)
  }
  text('CLAW  /  WRAPPED     +     SAMPLE WEEK',54,56,24,mint,'DM')
  text('0'+(idx+1)+'   /   06',1100,55,21,'#b5c8db','DM')
  rect(54,80,1172,2,'#29435b')
  g.save();g.translate(0,23*(1-Math.min(1,p*6))**3)
  text(scene[0],50,236,idx===4?78:96,idx>0&&idx<5?gold:'#faf7ed','Space',575)
  text(scene[1],54,306,48,idx===0?coral:'#faf7ed')
  text(scene[2],55,355,25,'#b6c9dc','DM',547)
  g.restore()
  for(let i=0;i<7;i++){
   const h=Math.max(3,days[i]/peak*145)*(0.65+0.35*Math.min(1,p*6))
   const x=59+69*i
   rect(x,557-h,43,h,days[i]===peak?coral:mint)
   text(when(i,{weekday:'short'}),x,588,18,'#c0d1de','DM')
   text(String(days[i]),x,547-h,18,'#fff','DM')
  }
  rect(54,648,1172,3,'#25415a');rect(54,648,1172*time/30,3,mint)
  text((partial?'PARTIAL   /   ':'')+'SAMPLE RUNS    •    ILLUSTRATIVE CREW',55,691,18,'#a0bad0','DM',740)
  text('CLAW HQ',1115,691,22,coral)
 }
 function frame(){
  if(disposed||!active)return
  const t=(performance.now()-started)/1000
  draw(Math.min(t,29.99));status.textContent=(recording?.state==='recording'?'Recording':'Preview')+' · '+Math.floor(t)+' / 30s · keep this tab visible'
  if(t>=30){
   // Let the capture track consume the last draw before stopping the muxer.
   const last=started
   setTimeout(()=>{if(!disposed&&active&&last===started){end();status.textContent='Playback complete.'}},125)
   return
  }
  raf=requestAnimationFrame(frame)
 }
 async function play(save){
  if(active)return
  active=true;preview.disabled=record.disabled=true;stop.hidden=false
  try{
   movie.currentTime=0;await movie.play();if(disposed||!active){movie.pause();return}
   if(save){
    download?.remove();if(url)URL.revokeObjectURL(url)
    const data=[]
    stream=screen.captureStream(24)
    const tracks=stream
    recording=new MediaRecorder(stream,{mimeType:codec,videoBitsPerSecond:4100000})
    recording.ondataavailable=e=>{if(e.data.size)data.push(e.data)}
    recording.onstop=()=>{
     tracks.getTracks().forEach(t=>t.stop())
     if(!disposed&&data.length&&performance.now()-started>=29950){
      url=URL.createObjectURL(new Blob(data,{type:codec}))
      download=add(buttons,'a','Download film ↓','sPrimary')
      download.href=url;download.download=label+(codec.includes('mp4')?'.mp4':'.webm')
      status.textContent='Ready. Review the file before sharing.'
     }
    }
    recording.start();draw(0);stream.getVideoTracks()[0]?.requestFrame?.()
   }
   started=performance.now();frame()
  }catch{end();status.textContent='Video unavailable in this browser. Save a still instead.'}
 }
 const codec=window.MediaRecorder&&screen.captureStream&&['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 const preview=button(buttons,'Preview 30s',()=>play(false),'sPrimary')
 const record=button(buttons,'Create film',()=>play(true))
 record.hidden=!codec
 const stop=button(buttons,'Stop',()=>{end();status.textContent='Stopped.'})
 preview.disabled=record.disabled=true;stop.hidden=true
 button(buttons,'Save card',()=>{
   if(!active)draw(6.5)
   const a=document.createElement('a');a.download=label+'.png';a.href=screen.toDataURL();a.click()
 })
 add(parent,'p','The clip shares only the figures and dates above plus daily counts, over demo footage of HQ. No job names, message text, account details or spend. Nothing is uploaded.')
 function hide(){if(document.hidden&&active){end();status.textContent='Stopped when hidden. Keep this tab open while recording.'}}
 document.addEventListener('visibilitychange',hide)
 screen.previewTime=t=>{if(!disposed)draw(t)}
 movie.onloadeddata=()=>{if(!disposed){draw(1);preview.disabled=record.disabled=false;status.textContent=codec?'Ready · local rendering · '+(codec.includes('mp4')?'MP4':'WebM'):'Preview only · this browser has no supported video encoder.'}}
 movie.onerror=()=>{status.textContent='No video decoder. You can still save a card.'}
 let source
 fetch('/loft/floor.mp4',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(blob=>{
  if(!disposed)movie.src=source=URL.createObjectURL(new Blob([blob],{type:'video/mp4'}))
 }).catch(()=>{if(!disposed)movie.onerror()})
 draw(1)
 return ()=>{disposed=true;end();if(source)URL.revokeObjectURL(source);document.removeEventListener('visibilitychange',hide);movie.onerror=null;movie.removeAttribute('src');movie.load();if(url)URL.revokeObjectURL(url)}
}
