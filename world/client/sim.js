import {clamp,seed} from './atlas.js'
// Local demo only: no identifiers, task text, account or location lookup.
export const colours=['#ff724d','#55ecd5','#ffca50','#e88dff','#66baff']
export const jobs=['Nightly research','Build the release','Cut a short film','Sort the mail']
export const hats=['Captain','Hard hat','Headphones']
export const towers=['Foundry','Spire','Studio']
export const events=['Local season','Clear skies','New release','20k monument','Christmas','Halloween','New Year']
export const layers=['All activity','Code','Research','Creative','Automation','Models','Skills']
export const shortcuts=['Brief builder','Palette picker','Release notes']
export const profile={name:'Pip',color:colours[0],hat:0,tower:0,state:1,job:0,sky:0,event:0,open:false,skills:[]}
const key='claw-world:local-v2'
try{
 const p=JSON.parse(localStorage.getItem(key))
 if(p){
  if(typeof p.name==='string'&&/^[\p{L}\d _-]{1,16}$/u.test(p.name))profile.name=p.name
  if(colours.includes(p.color))profile.color=p.color
  for(const [k,n] of Object.entries({hat:3,tower:3,state:3,job:jobs.length,sky:4,event:events.length}))if(Number.isInteger(p[k])&&p[k]>=0&&p[k]<n)profile[k]=p[k]
  profile.open=p.open===true
  if(Array.isArray(p.skills))profile.skills=shortcuts.filter(s=>p.skills.includes(s))
 }
}catch{}
export function save(){try{localStorage.setItem(key,JSON.stringify(profile));return true}catch{return false}}
export function season(time=Date.now()){
 if(profile.event)return profile.event
 const d=new Date(time),m=d.getUTCMonth(),a=d.getUTCDate()
 return m===11&&a>=10&&a<31?4:m===9&&a>23?5:m===11&&a===31||m===0&&a===1?6:1
}
export function weather(){return profile.sky===3?0:profile.sky|| (season()===4?2:0)}
export function sun(time){
 const date=new Date(time),d=(time-Date.UTC(date.getUTCFullYear(),0,1))/86400000
 return [180-360*((time/86400000)%1),-23.44*Math.cos(2*Math.PI*(d+10)/365.242)]
}
export function lightAt(loc,time=Date.now()){
 const [x,y]=sun(time),r=Math.PI/180,b=loc[1]*r
 return clamp(.5+Math.sin(y*r)*Math.sin(b)*2+Math.cos(y*r)*Math.cos(b)*Math.cos((x-loc[0])*r)*2)
}
export function stats(p,time,layer){
 const r=seed(p.key*57711+117),hour=(time/3600000+p.loc[0]/15+24)%24
 const active=.24+.61*(.5+.5*Math.cos((hour-14)*Math.PI/12))
 const vals=[r()+.14,r()+.14,r()+.14,r()+.14],sum=vals.reduce((a,b)=>a+b)
 const model=['GPT','Claude','Gemini','Local'][Math.floor(r()*4)]
 const skill=shortcuts[Math.floor(r()*3)]
 const rate=layer>=1&&layer<=4?vals[layer-1]/sum:layer>4?.32+.39*r():1
 const count=Math.round(p.count*active*rate)
 return {count,tag:layer===5?model:layer===6?skill:layers[layer],hour:Math.floor(hour)}
}
