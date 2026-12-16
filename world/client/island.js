// Historical filename for deployed asset compatibility. All stops are city lots now.
import {stops,routePoint} from './city.js'
import {clamp,mix,halo,circle,pill} from './atlas.js'
import {stories,timeline} from './stories.js'
import {ease,fireworks} from './sky.js'
import {geoInterpolate} from './geo.js'
export function ticketAt(s,index){
 const cuts=[0,4,12,17,21,26]
 const k=clamp(cuts.findLastIndex(n=>n<=s),0,4)
 const f=clamp((s-cuts[k])/(cuts[k+1]-cuts[k]))
 const [,phase,cap]=timeline(index,(k+.5)/5),story=stories[index]
 const tag=[f<.35?'Leaving HQ':f<.68?'#help · Anyone else?':'I can reproduce it!', 'Issue #'+story.issue, 'PR #'+story.pr, '✓  Reviewed','Ready to ship'][k]
 const [x,y]=routePoint(k,f)
 const a=clamp((s-23)/3)
 const view={x,y:y-62,k:mix(1.88,1.11,ease(a))}
 return {k,f,tag,view,phase,caption:k?cap:['“Fast mode’s on. Why is the first turn slow?”','“Is the history test stuck?”','“Why is this plugin missing on mobile?”'][index]}
}
export function mapEvent(c,w,h,t,geo,event){
 const {proj,visible,places,focus,amount}=geo
 const points=amount>.74?places[focus].towns:places.flatMap(p=>p.towns)
 if(event.release){
  const anchors=[]
  for(const p of points){
   if(!visible(p.loc,1.48))continue
   const [x,y]=proj(p.loc)
   if(x<0||x>w||y<8||y>h)continue
   if(anchors.some(a=>Math.hypot(x-a.x,y-a.y)<Math.min(w,h)*.085)&&amount<.74)continue
   const col=['#ffba59','#81ffed','#ff9271'][p.key%3]
   const f=(t*.74+p.key*.381)%1
   halo(c,x,y,13,col,.74)
   c.save();c.globalAlpha=.82*(1-f);circle(c,x,y,3+f*19,col,1.6);c.restore()
   anchors.push({x,y:y-Math.min(w,h)*(amount>.74?.099:.052)})
  }
  if(anchors.length){
   const offset=Math.floor(t/2.85)%anchors.length
   fireworks(c,w,h,t,1,anchors.slice(offset).concat(anchors.slice(0,offset)))
  }
 }
 if(event.film&&amount>.95)for(const p of places[focus].towns){
  const [x,y]=proj(p.loc)
  pill(c,x+(p.key===1?-1:1)*Math.min(w*.19,87),y+12,p.name,'dark',w<740?11:15)
 }
 if(!event.link||amount>.6)return
 const [from,to]=event.link,arc=geoInterpolate(from.loc,to.loc)
 const path=u=>{const loc=arc(u);if(!visible(loc,1.562))return null
  const [x,y]=proj(loc);return [x,y-Math.sin(u*Math.PI)*Math.min(w,h)*.055]}
 c.save();c.beginPath()
 let start=true
 for(let i=0;i<=100;i++){
  const a=path(i/100);if(!a){start=true;continue}
  if(start)c.moveTo(...a);else c.lineTo(...a)
  start=false
 }
 c.strokeStyle='#0a3037';c.lineWidth=5;c.stroke();c.strokeStyle='#6ffff3';c.lineWidth=2.5;c.stroke()
 for(const [j,p] of [from,to].entries()){
  const a=path(j)
  if(a){halo(c,...a,27,'#69ffe8');pill(c,a[0],a[1]+29,p.name,'hot',13)}
 }
 const a=path(t/3%1)
 if(a){halo(c,...a,26,'#ff9231');circle(c,...a,5,'#fffcbe')}
 c.restore()
}
