import {clamp,mix,seed,circle,halo,buffer} from './atlas.js'
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const rnd=seed(8723)
const clouds=Array.from({length:60},()=>[rnd()-.5,rnd()-.5,.12+rnd()*.34,rnd()])
const puff=buffer(380,210)
puff.scale(1,.55)
for(let i=0;i<65;i++)halo(puff,75+rnd()*230,95+rnd()*172,30+rnd()*49,i<20?'#92b1d4':'#e5f5ff',.45)
export function flight(c,w,h,t,u,globe,city,p,day){
 if(u<.37){
  const a=ease(u/.23),b=ease((u-.1)/.27)
  globe.draw(w,h,t,mix(-44,-.12,a),mix(19,51.51,a),0,b*1.47,null,w<740,true)
 }
 if(u>.27){
  c.save();c.globalAlpha=ease((u-.27)/.10)
  city.draw(c,w,h,(u-.27)/.73,t,p,day)
  c.restore()
 }
 if(u>.20&&u<.47){
  const pct=(u-.20)/.27
  c.save();c.globalAlpha=Math.sin(pct*Math.PI)**1.7
  for(const [x,y,r,v] of clouds){
   const s=Math.exp((pct-.43)*(2+v)),a=w/2+(x+.018*Math.sin(t*.48+v))*w*s,b=h/2+y*h*s
   c.drawImage(puff.canvas,a-w*r*s,b-w*r*s*.28,2*w*r*s,w*r*s*.63)
  }
  c.restore()
 }
}
export function atmosphere(c,w,h,t,type,amt=1){
 if(type===0||amt===0)return
 c.save();c.globalAlpha*=amt
 const snow=type===2
 for(let i=1;i<145;i++){
  const speed=1+(i%11)*.12
  let x=((i*327.63-t*(snow?17:160)*speed+(snow?Math.sin(t+i)*15:0))%w+w)%w,y=(i*79.92+t*speed*(snow?39:320))%h
  if(snow)circle(c,x,y,speed*.92,'#e3faffbb')
  else{c.strokeStyle='#b6eaff63';c.lineWidth=.7;c.beginPath();c.moveTo(x,y);c.lineTo(x+3*speed,y-6*speed);c.stroke()}
 }
 c.restore()
}
// Rockets rise from the scene, then open into two staggered rings of sparks.
export function fireworks(c,w,h,t,alpha=1,anchors=null){
 const colors=['#ff815e','#64ffdb','#ffd56e','#dfadff','#ff97af','#8cdfff']
 const dim=Math.min(w,h)
 c.save();c.globalAlpha*=alpha;c.globalCompositeOperation='lighter'
 for(let i=0;i<7;i++){
  const age=t/2.85+i*.387,loop=Math.floor(age),u=age-loop
  const anchor=anchors?.[i%anchors.length]
  const x=anchor?anchor.x:w*(.11+.78*((i*.618+loop*.17)%1))
  const y=anchor?anchor.y:h*(.19+.26*((i*.39+.2*loop)%1))
  const col=colors[(i+loop)%6],d=anchor?dim*(anchor.radius??.104):dim*(.17+.065*(i%3)/2)
  if(u<.23){
   const k=u/.23,base=anchor?y+d:h*.78
   const yy=mix(base,y,1-(1-k)**2),xx=x+d*(1-k)*.34
   c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+3,yy+26*(1-k));c.stroke()
   halo(c,xx,yy,15,col);circle(c,xx,yy,1.9,'#fff4d5')
   continue
  }
  const k=(u-.23)/.77,r=d*(1-(1-k)**3)
  halo(c,x,y,d*(.48+k),col,.72*(1-k)**3)
  c.save();c.globalAlpha*=(1-k)**1.12
  for(let j=0;j<78;j++){
   const angle=j*2.39996+loop*.47,rad=r*(j%3?.90+.11*Math.sin(j*77):.45+.11*Math.sin(j))
   const dx=Math.cos(angle)*rad,dy=Math.sin(angle)*rad
   const fall=d*k*k*.62
   c.strokeStyle=j%3?col:'#fff4aa';c.lineWidth=clamp(dim/378,1.1,2.6)
   c.beginPath();c.moveTo(x+dx*.78,y+dy*.78+fall*.74);c.lineTo(x+dx,y+dy+fall);c.stroke()
   if(j%3||Math.sin(t*23+j)>0)circle(c,x+dx,y+dy+fall,clamp(dim/420,1.1,2.2),'#fffcec')
  }
  c.restore()
 }
 c.restore()
}
