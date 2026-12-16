import {clamp,mix,halo,circle,pill,seed} from './atlas.js'
import {claw,slab,tree,lamp,line,ellipse,poly} from './city.js'
import {profile,jobs,lightAt} from './sim.js'
import {ease} from './sky.js'
import {geoInterpolate,geoOrthographic} from './geo.js'
const london=[-.12,51.51],ny=[-74,40.71],flight=geoInterpolate(london,ny)
const route=[[-316,68],[-135,-86],[125,-86],[316,68],[0,147],[-316,68]]
const legs=['Depart HQ','Collect sources','Run the analysis','Send to New York','Sort the results','Delivered']
export function taskTitle(u){
 return u>=.40&&u<.65?'Transatlantic hand-off':legs[Math.min(5,Math.floor((u>.65?u-.25:u)/.143))]
}
export function dispatch(c,w,h,t,u,globe){
 const d=clamp((u-(u>.4?Math.min(u-.4,.25):0))/.75*5.27,0,5)
 const labels=['Claw HQ',['Night Library','Git archive','Studio','Post office'][profile.job],'Data centre','Air terminal','Sorting office']
 const k=Math.min(4,Math.floor(d)),a=route[k],b=route[k+1],f=ease(d-k)
 const px=mix(a[0],b[0],f),py=mix(a[1],b[1],f)
 const z=Math.min(h/590,w<710?w/474:w/984,1.55)
 if(u<.425||u>.625){
  const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#040e20');grad.addColorStop(.57,'#133654');grad.addColorStop(1,'#060d1c')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  c.save();c.translate(w/2-(w<710?px*z:0),h*.49);c.scale(z,z)
  for(let i=-23;i<=23;i++)for(const s of [-1,1])line(c,'#7bafcd25',1,i*55-1000,s*-490,i*55+1000,s*490)
  for(let j=0;j<5;j++){
   const [x,y]=route[j],[xx,yy]=route[j+1]
   line(c,'#020d1a',24,x,y+24,xx,yy+24);line(c,'#385269',17,x,y+22,xx,yy+22)
   c.setLineDash([10,8]);c.lineDashOffset=-t*26
   line(c,j<=k?profile.color:'#7ab3d2',2,x,y+22,xx,yy+22)
   c.setLineDash([]);c.lineDashOffset=0
  }
  for(let j=0;j<5;j++){
   const [x,y]=route[j],col=['#ff8d62','#ffbe70','#64ffdd','#94caff','#e194ff'][j]
   slab(c,x,y,97,13,'#21425a','#19324b','#396376')
   tree(c,x-62,y-1,32);tree(c,x-49,y-12,40);lamp(c,x+54,y+10)
   for(let l=0;l<(j===0?4:j===2?5:2);l++){
    const Y=y-20-17*l
    slab(c,x,Y,45,17,'#685365','#153252',col)
    for(let i=-4;i<=4;i++)line(c,(i+l)%4?col:'#2e4258',5,x+i*9,Y+5+20-4.4*Math.abs(i),x+i*9,Y+13+20-4.4*Math.abs(i))
   }
   if(j===1)poly(c,col,x-48,y-34,x,y-70,x+48,y-34)
   if(j===3){line(c,col,2,x,y-33,x,y-86);halo(c,x,y-86,20,col)}
   pill(c,x,y-((j===2||!j||j===3)?124:95),labels[j],k===j?'home':'dark',16)
  }
  for(let i=0;i<3;i++){
   const s=clamp(d-i*.14,0,5),j=Math.min(4,Math.floor(s)),p=route[j],q=route[j+1],v=ease(s-j)
   const x=mix(p[0],q[0],v),y=mix(p[1],q[1],v)+27+i*6
   if(i>0&&(s<=0||d===5))continue
   halo(c,x,y,38,profile.color,.42)
   claw(c,x,y,t*2.3,i?1.13:1.8,i?'#ffce64':profile.color,i?1:profile.hat)
   if(!i&&d>3)slab(c,x+15,y-11,9,9,'#db6a28','#bb4734','#ffdf8f')
  }
  c.restore()
 }
 if(u>=.38&&u<=.67){
  const v=clamp((u-.40)/.25),q=.5-.5*Math.cos(v*2*Math.PI)
  const alpha=Math.min(ease((u-.38)/.045),ease((.67-u)/.045))
  const wide=w>740,r=Math.min(w*.415,h*(wide?.429:.334))
  globe.draw(w,h,t,-37,41,0,0,null,!wide,true)
  const project=geoOrthographic().rotate([37,-41]).translate([w/2,h/2]).scale(r)
  const path=s=>{const [x,y]=project(flight(s));return [x,y-68*Math.sin(Math.PI*s)]}
  c.beginPath();for(let i=0;i<=80;i++)c.lineTo(...path(i/80))
  c.strokeStyle='#ffa554';c.lineWidth=2;c.stroke()
  for(const n of [0,1]){const [x,y]=path(n);pill(c,x,y+25,n?'New York':'London','dark')}
  const [x,y]=path(q);halo(c,x,y,36,'#ff9b43')
  c.save();c.translate(x,y);c.scale(v<.5?-1:1,1);poly(c,'#fff4c5',-15,-11,16,0,-15,10,-8,0);c.restore()
  c.fillStyle='rgba(255,215,158,'+(.28*(1-alpha))+')';c.fillRect(0,0,w,h)
 }
}
// A synthetic week that rolls each Monday. The same records drive the headline totals.
export function week(){
 const epoch=Date.now(),monday=Math.floor((epoch-4*86400000)/604800000)
 const rand=seed(monday)
 const counts=Array.from({length:7},()=>Array.from({length:4},()=>Math.floor(rand()*22+4)))
 const sums=[0,1,2,3].map(i=>counts.reduce((a,b)=>a+b[i],0))
 return {counts,sums,all:sums.reduce((a,b)=>a+b),start:new Date(monday*604800000-3*86400000).toISOString().slice(0,10)}
}
export function recap(c,w,h,t,u,city,weekly){
 const {all,sums,counts,start}=weekly
 const size=Math.min(w/900,h/680),v=ease(u)
 city.draw(c,w,h,t,{x:80-165*v,y:-110+140*v,k:1+v*1.25},null,null,w<700,{clean:true})
 c.fillStyle='#041022b8';c.fillRect(0,0,w,h)
 const j=Math.min(3,Math.floor(u*4)),f=clamp(u*4-j)
 const best=sums.indexOf(Math.max(...sums))
 const lines=[['Seven days with',profile.name],['Tasks completed',Math.round(all*ease(f*2.1)).toString()],['Your top assignment',jobs[best]],['Deliveries',String(sums[3])+' sent']]
 c.save();c.translate(w/2,h*.445);c.scale(size,size)
 c.globalAlpha=.7+.3*ease(f*6)
 claw(c,0,-103,t,4,profile.color,profile.hat)
 c.textAlign='center';c.fillStyle='#8af4da';c.font='bold 23px DM'
 c.fillText(lines[j][0].toUpperCase(),0,-47)
 c.font='bold 86px Space';c.fillStyle='#fff4d8';c.fillText(lines[j][1],0,42,820)
 for(let i=0;i<7;i++){
  const q=counts[i].reduce((a,b)=>a+b),x=(i-3)*51
  c.fillStyle=i===Math.floor(u*7)?'#fff4c5':profile.color
  c.fillRect(x-18,151,36,-q*1.02*ease(u*8))
  c.fillStyle='#e6eef4';c.font='bold 15px DM';c.fillText('MTWTFSS'[i],x,178)
 }
 c.font='bold 16px DM';c.fillStyle='#ffe6b7';c.fillText('CLAW WORLD    /    WEEK OF '+start+'    /    SIMULATED',0,220)
 c.restore()
}
