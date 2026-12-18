// Additional floors share the original shell, lighting, camera controls and crew.
import {T,group,pi,cord,box,oval,bar,cyl,ring,sign,light,glow,steel,ink,iron,oak,mint,gold,brass,teal,cream,red,lantern,black} from './kit.js'
import {desk,terminal,mug,dais,readout,cabinet,cyan,violet,amber,cog} from './fittings.js'
export const lifts=[['roof','R','Rooftop'],['upper','1','First floor'],['overview','G','Headquarters'],['basement','B','Basement']]
const plans=[
 ['upper','research','Research','The spectrometer','Sample rack','Spectrometer',0x64e8df,/research|radar|knowledge/i],
 ['upper','studio','Studio','The screening room','Edit desk','Movie camera',0xff87a4,/image|video|media|creative/i],
 ['upper','comms','Comms','The exchange','Radio desk','Switchboard',0xf6bc44,/brief|digest|telegram|notification/i],
 ['basement','infrastructure','Network','The switchyard','Patch bay','Data rings',0x68baff],
 ['basement','power','Power','The generator','Meters','Dynamo',0xffaf41],
 ['basement','storage','Storage','The vault','Archive','Vault wheel',0xcdb5ff],
 ['basement','maintenance','Repairs','The repair shop','Parts bin','Service bench',0xff8356],
 ['roof','satellite','Satellite','The uplink','Receiver','Tracking dish',0x63e3c9],
 ['roof','weather','Weather','The observatory','Barometer','Anemometer',0x6dcfff]
]
export const annex=plans.map(([floor,id,name,title,left,right,accent,match],n)=>({floor,id,name,title,left,right,accent,match,i:8+n,number:String(9+n).padStart(2,'0'),seat:[-3.5,.59,-1.85],hero:[2.69,1.92,.06]}))
export function reading(c,s){
 const f=s?.signals||{},h=f.hardware,w=f.weather
 const runs=s?.runs||[],jobs=s?.jobs||[]
 const now=s?.serverTime||Date.now()
 const recent=runs.filter(r=>now-r.end<86400000)
 const failed=recent.filter((r,i)=>r.result==='error'&&recent.findIndex(x=>x.job===r.job)===i&&jobs.some(j=>j.id===r.job))
 const count=jobs.filter(j=>c.match?.test(j.name)).length
 return ({
  research:[f.books?f.books.count+' sources':'No shelf','Mirrored sources · '+count+' related schedules'],
  studio:[window.showcaseBusy?'Recording':count+' jobs','View a sample shift'],
  comms:[recent.filter(r=>r.delivery==='delivered').length+' sent','Receipts in the last day · up to 100 runs'],
  infrastructure:[s?.ok?'Online':'Check','Gateway health · '+(s?.activity?.queued??'—')+' queued'],
  power:[h?.watts!=null?h.watts+' W':'Load '+(s?.host?.load??'—'),h?.watts!=null?'Power sensor':'One-minute CPU load · no wattmeter'],
  storage:[h?h.free+' GiB free':'No sample',h?'Root disk · '+h.disk+'% used':'Waiting for storage'],
  maintenance:s?.jobsPartial||s?.runsPartial
   ? [failed.length?failed.length+' observed':'Unknown','Partial reading · past day']
   : [failed.length+' faults','Latest per scheduled job · past day, up to 100 runs'],
  satellite:[s?.activity?s.activity.sessions+' active':'No sample','Active sessions · not a satellite measurement'],
  weather:[w?Math.round(w.temp)+'°C':'No weather',w?skyName(w.code)+' · Open-Meteo':'Weather station unavailable']
 })[c.id]
}
export function skyName(n){return n===0?'Clear':n<4?'Clouds':n<49?'Mist':n>=95?'Storm':(n>=71&&n<=77)||n===85||n===86?'Snow':'Rain'}
export function construct(g,stage,c){
 const d=desk(g,-3.39,-.72,3.64,teal)
 terminal(d,0,1,0);mug(d,1.13,1,.13)
 const tone=light(c.accent)
 const gauge=readout(g,-.81,2.92,-2.803,3.32,1.05)
 const led=readout(g,3.24,3.27,-2.744,3.56,.64,'#ffcb86')
 const pedestal=dais(g,2.67,.21,1.68,.52,gold)
 const rot=group(stage,2.67,.64,.21),motions=[]
 const spin=(o,axis='y',v=1)=>motions.push((t,k)=>o.rotation[axis]=k*v)
 for(let j=0;j<5;j++){
  box(g,-5.1+j*.476,2.91,-2.91,.397,1.09,.46,[iron,ink,teal][j%3])
  for(let l=0;l<3;l++)box(g,-5.1+j*.476,3.24-l*.24,-2.664,.26,.071,.04,l===j%3?tone:brass)
 }
 if(c.id==='research'){
  for(let j=0;j<5;j++){
   const x=-1.87+j*.44
   cyl(g,x,1.09,-1.98,.127,1.54,steel)
   cyl(g,x,1.22,-1.98,.14,.93,j%2?violet:cyan)
  }
  oval(rot,0,1.58,0,.87,.87,.87,tone);glow(rot,0,1.58,0,2.2,c.accent)
  for(let i=0;i<3;i++){
   const orbit=group(rot,0,1.58,0);orbit.rotation.z=i*pi/3
   ring(orbit,0,0,0,1.38,.046,gold,'x')
   oval(orbit,0,1.38,0,.31,.31,.31,lantern)
  }
  spin(rot)
 }else if(c.id==='studio'){
  cyl(rot,0,.63,0,.14,1.31,steel)
  box(rot,0,1.41,0,1.74,1.11,1,ink,.082)
  for(let j of [-1,1]){
   const wheel=group(rot,j*.57,2.34,.09)
   cyl(wheel,0,0,0,.56,.45,gold,'z')
   for(let i=0;i<6;i++)cyl(wheel,Math.cos(i*pi/3)*.33,Math.sin(i*pi/3)*.33,.23,.126,.038,black,'z')
   spin(wheel,'z',-1.2)
  }
  cyl(rot,0,1.49,.81,.32,.65,steel,'z',.58)
  cyl(rot,0,1.49,1.15,.45,.04,tone,'z')
  glow(rot,0,1.49,1.24,2,c.accent)
  motions.push(t=>rot.rotation.y=.76*Math.sin(t*.54))
 }else if(c.id==='infrastructure'){
  for(let x of [-1.15,1.15])box(rot,x,1.4,0,.13,2.85,.95,steel)
  for(let j=0;j<6;j++){
   const y=.29+j*.44
   box(rot,0,y,0,2.26,.385,1.15,j%2?ink:iron,.041)
   for(let i=0;i<7;i++){
    const x=-.91+i*.295
    box(rot,x,y,.592,.205,.125,.052,black)
    const lamp=box(rot,x,y+.115,.601,.094,.036,.05,i===6?amber:mint)
    motions.push(t=>lamp.visible=Math.sin(i*17+j*13+t*(2+i))>-.62)
   }
   const x=-.91+(j%3)*.295
   cord(rot,[[x,y,.614],[x,y-.16,1.09],[.63,y-.1,1.12],[.86,y,.63]],.044,[teal,red,brass][j%3])
  }
  for(let j=0;j<3;j++)cabinet(g,1.13+j*1.49,-2.12,1.33,2.62,j%2?cyan:violet)
 }else if(c.id==='comms'){
  for(let j=0;j<3;j++)cabinet(g,1+j*1.46,-2.12,1.29,2.77,j%2?amber:cyan)
  cyl(rot,0,1.22,0,.32,2.43,steel)
  for(let j=0;j<5;j++){
   const m=group(rot,0,.52+j*.44,0)
   ring(m,0,0,0,1.08,.046,j%2?gold:tone,'y')
   oval(m,0,0,1.08,.24,.24,.24,lantern);spin(m,'y',.74+j*.36)
   if(c.id==='comms')m.rotation.z=.31
  }
 }else if(c.id==='storage'){
  for(let i=0;i<4;i++)box(g,-.64, .33+i*.59,-1.95,1.52,.54,1.31,oak)
  box(rot,0,1.41,0,2.78,2.8,1.47,iron,.21)
  cyl(rot,0,1.42,.827,1.21,.26,steel,'z')
  const wheel=group(rot,0,1.42,1.09)
  ring(wheel,0,0,0,.88,.09,gold)
  for(let i=0;i<4;i++)bar(wheel,[0,0,0],[.89*Math.cos(i*pi/2),.89*Math.sin(i*pi/2),0],.061,gold)
  cyl(wheel,0,0,0,.23,.3,tone,'z');motions.push(t=>wheel.rotation.z=Math.sin(t*.44)*.65)
 }else if(c.id==='maintenance'){
  // A brass bench vice, toolbox and oscillating inspection lens.
  box(rot,0,.32,0,2.66,.65,1.54,red,.06)
  for(let j=0;j<2;j++){
   box(rot,0,.18+j*.29,.79,2.49,.243,.07,0x962e20)
   box(rot,0,.18+j*.29,.85,.95,.052,.08,steel)
  }
  box(rot,0,.74,0,2.96,.19,1.8,oak)
  box(rot,-.42,1,0,1.44,.33,.85,iron)
  for(const x of [-.89,.05])box(rot,x,1.29,0,.263,.48,.85,steel)
  cyl(rot,-.18,1.08,0,.109,2.02,gold,'x')
  const lamp=group(rot,1,.85,-.52)
  bar(lamp,[0,0,0],[0,1.53,0],.09,gold)
  const head=group(lamp,0,1.53,0)
  bar(head,[0,0,0],[-1.38,.23,0],.074,steel)
  ring(head,-1.38,.23,0,.51,.087,ink,'y')
  cyl(head,-1.38,.2,0,.44,.086,mint)
  glow(head,-1.38,0,0,1.47,0x8fffe2)
  motions.push(t=>head.rotation.y=.28+.7*Math.sin(t*1.53))
  for(let i=0;i<3;i++){box(g,0,.28+i*.54,-2,1.87,.46,1.2,red);box(g,0,.28+i*.54,-1.38,.52,.09,.12,gold)}
 }else if(c.id==='power'){
  for(let j=-1;j<=1;j++){
   const h=j===0?1.82:.97
   cyl(rot,j*1.05,h*.5,0,.16,h,steel)
   const a=group(rot,j*1.05,h,0)
   const count=j===0?12:8,r=j===0?.88:.546
   cyl(a,0,0,0,r*.85,.49,j?teal:gold,'z')
   for(let i=0;i<count;i++)box(a,r*.88*Math.cos(i*2*pi/count),r*.88*Math.sin(i*2*pi/count),0,.29,.21,.4,j?brass:steel).rotation.z=i*2*pi/count
   ring(a,0,0,.27,r*.61,.066,tone);cyl(a,0,0,.32,.19,.19,ink,'z')
   spin(a,'z',j?1.5:-1)
  }
  for(let i=0;i<7;i++)box(g,-1+i*.32,1,-2.1,.16,1.73,.16,i%2?amber:mint)

 }else if(c.id==='satellite'){
  cyl(rot,0,1,0,.17,2,gold)
  const a=group(rot,0,1.76,0);a.rotation.x=-.75
  for(let i=0;i<10;i++)ring(a,0,0,i*i*.006,.14+i*.151,.082,i%3?steel:tone)
  for(let i=0;i<3;i++)bar(a,[1.3*Math.cos(i*2.094),1.3*Math.sin(i*2.094),.5],[0,0,1.26],.043,gold)
  oval(a,0,0,1.26,.29,.29,.29,mint)
  motions.push(t=>rot.rotation.y=.87*Math.sin(t*.37))
 }else{
  cyl(rot,0,1.46,0,.113,2.92,steel)
  for(let i=0;i<4;i++){
   const arm=group(rot,0,2.45,0);arm.rotation.y=i*pi/2
   cyl(arm,.67,0,0,.054,1.36,gold,'x')
   oval(arm,1.31,0,0,.57,.57,.51,i%2?cream:tone)
  }
  spin(rot,'y',1.59)
  for(let i=0;i<3;i++)oval(g,-.9+i*.71,1.89+.37*(i%2),-1.94,1.23,.85,.72,steel)
 }
 let k=0
 return ({data,t,dt})=>{
  k+=dt*(c.id==='power'?Math.min(5,.25+Number(data.host?.load||0)):1)
  motions.forEach(m=>m(t,k));led(c.title.toUpperCase())
  gauge(c.name.toUpperCase(),data.postcard?'CHEERS':data.offline?'NO FEED':data.label.toUpperCase())
 }
}
