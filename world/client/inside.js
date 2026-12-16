import {sample,skins,settings,applyRooms} from './loft/sample.js'
import {annex} from './loft/wings.js'
import {night} from './loft/night.js'
import {samples} from './loft/show.js'
import {createCampus} from './loft/campus.js'
import {createRoom} from './loft/room.js'
import {rooms,current,evidence} from './loft/rooms.js'
const $=x=>document.getElementById(x)
if(parent!==window&&parent.document.body.classList.contains("tour"))document.documentElement.className="flying"
night($('hills'))
const flying=document.documentElement.className==='flying',prefs=flying?{}:settings()
const crew=skins.includes(prefs.crew)?prefs.crew:'Claw'
applyRooms([...rooms,...annex],prefs)
const data=flying?samples():sample,canvas=$('scene')
const tell=msg=>parent!==window&&parent.postMessage(msg,location.origin)
try{
 if(!current){
  document.body.className='campus'
  const tiles=rooms.map(c=>{
   const a=document.createElement('button');a.className='bay'
   a.innerHTML='<span><b></b><em></em></span><div class="quip"></div><div class="guide"></div>'
   a.querySelector('b').textContent=c.name;$('map').append(a);return a
  })
  if(!flying&&parent!==window&&parent.document.body.classList.contains('replaying'))$('map').hidden=false
  const model=await createCampus(canvas,tiles)
  model.update('delivered',crew,false,false,false,null,null,data,false)
  if(!flying&&parent!==window&&parent.document.body.classList.contains('replaying')){
   window.playRun=r=>model.update(r.result==='error'?'error':r.delivery,crew,true,true,true,null,r,data,false)
   for(const b of tiles)b.tabIndex=-1
  }else{
  if(!flying&&['overview','roof','upper','basement'].includes(prefs.floor))window.dispatchEvent(new CustomEvent('hq:floor',{detail:prefs.floor}))
  else window.dispatchEvent(new Event('hq:building'))
  const stack=$('cutaway')
  await new Promise(resolve=>{
   const ready=()=>stack.hidden?requestAnimationFrame(ready):resolve()
   ready()
  })
  new MutationObserver(()=>{if(stack.hidden)tell('back')}).observe(stack,{attributes:true,attributeFilter:['hidden']})
  }
 }else{
  const model=await createRoom(canvas,()=>{},current)
  const act=()=>model.update('delivered',crew,true,true,false,evidence(current,data),data.runs[0])
  act();setInterval(act,6900)
  for(const b of document.querySelectorAll('[data-cam]'))b.onclick=()=>model.focus(b.dataset.cam)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')tell('back')})
 }
 $('insideLoading').hidden=true
 // Wait for a sized WebGL draw, not just scene construction.
 await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
 document.body.dataset.ready='yes';tell('ready')
}catch(e){$('insideLoading').textContent='This view needs WebGL 2. Use the map to return.';console.error(e)}
