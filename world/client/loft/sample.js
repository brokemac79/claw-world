// Static training shift. All times in this fictional office are UTC.
const at=Date.UTC(2026,11,13,8,12),min=60000,day=86400000
const jobs=['Research digest','Release build','Home energy forecast','Knowledge index','Weather brief','Build status'].map((name,i)=>({id:'desk'+i,name,next:at+(i+1)*19*min}))
jobs[0].active=at-33*min
const runs=[]
for(let d=0;d<14;d++){
 const midnight=Date.UTC(2026,11,13-d)
 const times=[24,126,202,252,330,392,444,469,562,680,803,950,1096,1230,1337,1360,1398,1430]
 for(const [j,t] of times.entries()){
  if((d+j)%7===2&&d>0||t>500&&t<1330&&j%4===d%4||midnight+t*min>at)continue
  const {name,id}=jobs[(j+2*d)%6],end=midnight+t*min,duration=1000*(48+((j+3)*(d+9)*71)%291)
  const fail=d===0&&t===469
  runs.push({id:'r'+end,job:id,name,end,at:end-duration,duration,result:fail?'error':'ok',delivery:fail?'not-delivered':j%4===3?'not-requested':'delivered'})
 }
}
runs.sort((a,b)=>b.end-a.end)
const staff=[{role:'Editor',id:'LAMP',model:'Compose',since:at-12*min,updated:at-2*min},{role:'Helper',id:'DUSK',model:'Research',since:at-7*min,updated:at-min}]
export const sample={time:at,ok:true,serverTime:at,theme:'Claw',jobs,runs:runs.slice(0,100),activity:{time:at,sessions:1,helpers:1,staff,queued:2},host:{cores:4,load:'1.24',ram:36,uptime:24},signals:{books:{count:12,latest:[]},hardware:{disk:42,free:62},pulls:[],vacuum:{label:'Docked',cleaning:false}}}
const daily=[37,42,34,58,67,46,26].map((n,i)=>({date:new Date(at-(6-i)*day).toISOString().slice(0,10),input:2600*n,output:900*n,cache:1500*n,tokens:5000*n,usd:.084*n,missing:0}))
export const ledger={history:{at,complete:true,runs},usage:{at,daily,status:'example'},quota:{at,windows:[{provider:'Compose',label:'5 hours',used:71,reset:at+99*min},{provider:'Research',label:'Week',used:39,reset:at+2*day}]}}
export const defaultLabels={desk0:{project:'Atlas',skill:'Research'},desk1:{project:'Beacon',skill:'Build'},desk2:{project:'Lighthouse',skill:'Forecast'}}
export const skins=['Claw','Robot','Ant','Minimal']
export function settings(){
 try{return JSON.parse(localStorage.getItem('atlas.hq.v4'))||{}}catch{return {}}
}
export function applyRooms(rooms,prefs){
 for(const c of rooms){
  const pref=prefs.rooms?.[c.id]
  if(typeof pref?.name==='string'&&pref.name.trim())c.name=pref.name.trim().slice(0,18)
  if(skins.includes(pref?.skin))c.skin=pref.skin
 }
}
