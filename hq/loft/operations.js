import {T,small,V,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,rand,choose,group,mesh,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,texture,sign,glow,shade,bulb,bake} from './kit.js'
import {stageMinute,stageDisplay,desk,mug,terminal,cog,readout,cabinet,dais,cyan,amber,violet} from './fittings.js'
import {plant,lamp,parcel,pendant} from './props.js'
import {clock} from './rooms.js'
const tau=2*pi
export function gateway(g,stage){
 const d=desk(g,-3.34,-.495)
 terminal(d,.987,1,.036).rotation.y=.29
 mug(d,-.069,1,.193);lamp(d,-1.448,1,-.06)
 for(let i=0;i<2;i++)cabinet(g,-4.56+i*1.26,-2.544,1.18,3.38,mint)
 const radar=group(g,.217,2.191,-2.987)
 box(radar,0,0,0,3.84,3.14,.246,ink,.105)
 cyl(radar,0,0,.132,1.39,.142,0x07302e,'z')
 for(const r of [.416,.849,1.282])ring(radar,0,0,.212,r,.013,mint)
 for(let j=0;j<36;j++){
  const a=j*tau/36
  box(radar,1.186*Math.sin(a),1.186*Math.cos(a),.221,.026,j%3?.058:.133,.028,mint).rotation.z=-a
 }
 for(let i=0;i<4;i++)box(radar,0,0,.221,.013,2.452,.021,teal).rotation.z=i*pi/4
 const sweep=group(stage,.217,2.191,-2.735)
 box(sweep,0,.637,0,.048,1.27,.036,mint)
 glow(sweep,0,.861,.08,.931,0x36ffc5,.49)
 for(let i=0;i<3;i++){
  const a=group(sweep);a.rotation.z=.143+i*.143
  box(a,0,.588,0,.021,1.169,.024,0x0c8a66)
 }
 bulb(g,.33,2.064,-2.27,0x4dfec6,3.158,3.5)
 const hub=dais(g,3.214,.467,1.551,.659,mint)
 cyl(hub,0,1.22,0,.314,1.11,ink)
 for(const s of [-1,1]){
  bar(hub,[s*.91,.654,0],[s*.256,1.756,0],.122,gold)
  cyl(hub,s*.382,1.691,0,.353,.189,steel,'x')
 }
 const rot=group(stage,3.214,1.937,.467)
 const dish=group(rot);dish.rotation.x=.77
 const profile=[]
 for(let j=0;j<=12;j++){
  const r=j*.14;profile.push(new T.Vector2(r,.292*r*r))
 }
 const mat=new T.MeshStandardMaterial({color:0xb6cfd4,metalness:.39,roughness:.373,side:T.DoubleSide})
 mesh(dish,new T.LatheGeometry(profile,small?24:64),mat,0,0,0)
 ring(dish,0,.82,0,1.68,.072,gold,'y')
 for(let j=0;j<8;j++){
  const a=group(dish);a.rotation.y=j*pi/4
  cord(a,[[0,0,0],[.46,.073,0],[.98,.307,0],[1.68,.838,0]],.024,ink,10)
  if(!(j%2))bar(a,[1.58,.79,0],[0,1.445,0],.037,ink)
 }
 cyl(dish,0,1.416,0,.21,.269,gold)
 const status=light(0x82ffd6);status.userData.dynamic=true
 oval(dish,0,1.569,0,.268,.25,.266,status)
 const aura=glow(dish,0,1.743,0,1.712,0x41ffd4,.69)
 bake(rot)
 const radio=desk(g,.018,-1.406,1.981,iron,.761)
 box(radio,0,1.093,0,1.657,.652,.721,ink,.072)
 const info=readout(radio,0,1.104,.387,1.106,.326)
 for(const x of [-.712,.712])cyl(radio,x,1.096,.388,.077,.123,gold,'z')
 for(let i=0;i<2;i++){
  const a=group(g,3.863+i*1.004,0,-2.681)
  cyl(a,0,1.418,0,.082,2.821,steel)
  for(let j=0;j<6;j++)cyl(a,0,2+j*.314,0,.102,.084,gold)
  cyl(a,0,3.19,0,.039,1.596,steel)
  oval(a,0,4.033,0,.148,.158,.148,amber)
 }
 return ({data,t,dt})=>{
  const up=!data.offline&&data.ok
  const c=data.offline?0x92a7ba:up?0x55ffbb:0xff5027
  status.color.set(c);aura.material.color.set(c)
  sweep.visible=up
  if(up){sweep.rotation.z-=dt*.85;rot.rotation.y=.477*Math.sin(t*.553)+.227}
  info(data.postcard?'CHEERS':data.offline?'NO FEED':up?'ONLINE':'CHECK')
 }
}
export function scheduler(g,stage){
 const a=group(g,2.833,2.534,-2.63)
 box(a,0,-.338,-.251,4.223,4.238,.321,0x492522,.08)
 cyl(a,0,0,0,1.862,.516,ink,'z',1.862,64)
 cyl(a,0,0,.275,1.71,.094,0xffd78b,'z',1.71,64)
 ring(a,0,0,.365,1.779,.081,gold)
 ring(a,0,0,.366,1.321,.016,oak)
 for(let j=0;j<60;j++){
  const r=group(a);r.rotation.z=-tau*j/60
  box(r,0,1.506,.347,j%5?.022:.063,j%5?.085:.221,.046,ink)
 }
 for(let j=1;j<=12;j++)sign(a,1.094*Math.sin(j*pi/6),1.094*Math.cos(j*pi/6),.357,.361,.341,String(j),'#332524')
 const hands=[.701,1.014,1.266].map((l,i)=>{
  const p=group(stage,2.833,2.534,-2.223+.038*i)
  box(p,0,l/2-.072,0,i===2?.032:.093,l+.233,.043,i===2?red:ink,.013)
  return p
 })
 cyl(a,0,0,.57,.116,.058,gold,'z')
 const gears=[[-.285,2.83,.859],[-1.297,1.565,.731],[-.024,.863,.622],[4.947,.973,.711]].map(([x,y,r])=>cog(stage,x,y,-2.305,r))
 // Brass winding station and a stack of numbered tickets.
 const unit=desk(g,-.212,-1.329,1.664,0x623524,.724)
 for(let j=0;j<3;j++){
  box(unit,.33,.802+j*.096,.016,.583,.095,.558,j%2?cream:oak,.019)
 }
 const bell=group(unit,-.377,.754,.022)
 cyl(bell,0,.08,0,.32,.157,ink)
 oval(bell,0,.189,0,.56,.409,.56,gold)
 cyl(bell,0,.406,0,.049,.124,iron)
 cyl(bell,0,.483,0,.12,.061,gold)
 const d=desk(g,-3.374,-.377,3.51,0x873629,.894)
 mug(d,-.392,.915,.241,teal)
 lamp(d,-1.346,.926,-.172)
 const punch=group(d,1.023,.929,.08)
 box(punch,0,.276,0,.822,.578,.616,0x274442,.06)
 box(punch,0,.407,.32,.678,.091,.027,black)
 for(let j=0;j<3;j++)cyl(punch,-.155+j*.166,.151,.336,.042,.032,j?steel:amber,'z')
 box(punch,0,.779,0,.427,.49,.043,cream).rotation.x=-.19
 for(let j=0;j<4;j++)box(punch,0,.684+.088*j,.075-.017*j,.266,.017,.02,iron)
 box(g,-3.51,2.764,-2.983,4.076,1.977,.232,oak,.046)
 const board=readout(g,-3.51,2.663,-2.811,3.771,1.398,'#ffbb59')
 sign(g,-3.51,3.566,-2.84,2.782,.268,'NEXT   DEPARTURES','#ffd7a3','',true)
 // Brass rails lead to the dispatcher. The trolley rolls only for an observed run or replay.
 for(let i=0;i<16;i++)box(g,-.644+i*.36,.083,1.546,.234,.153,1.175,oak,.014)
 for(const z of [1.162,1.927])box(g,2.047,.19,z,5.767,.091,.09,steel)
 const wagon=group(stage,0,0,1.547)
 for(const x of [-.531,.531])for(const z of [-.401,.401]){
  cyl(wagon,x,.431,z,.201,.121,ink,'z')
  cyl(wagon,x,.431,z+.077,.106,.049,gold,'z')
 }
 box(wagon,0,.582,0,1.693,.167,1.019,0xa9321f,.029)
 for(const s of [-1,1]){
  bar(wagon,[s*.773,.616,-.42],[s*.773,1.374,-.42],.051,gold)
  bar(wagon,[s*.773,.616,.42],[s*.773,1.374,.42],.051,gold)
  bar(wagon,[s*.773,1.374,-.42],[s*.773,1.374,.42],.052,gold)
 }
 parcel(wagon,-.265,.671,0,.942);parcel(wagon,.371,.671,.06,.591)
 bake(wagon)
 const signal=group(g,4.92,0,.32)
 cyl(signal,0,.99,0,.082,2.006,ink)
 box(signal,0,1.96,0,.557,1.368,.46,ink,.084)
 for(let k=0;k<3;k++)cyl(signal,0,1.55+k*.407,.246,.145,.123,k===1?amber:iron,'z')
 plant(g,5.137,-1.298,1.86)
 let shown
 return ({t,p,busy,data,dt,event})=>{
  const now=data.postcard?new Date(2000,11,25,9,0):new Date(event?.at??Date.now())
  const seconds=now.getSeconds(),minutes=now.getMinutes()+seconds/60
  // In the film exercise, turn the same physical hands to the chosen start.
  const aim=data[stageMinute]
  if(aim===undefined||shown===undefined||!dt)shown=aim
  else shown+=(aim-shown)*(1-Math.exp(-9*dt))
  const turns=shown===undefined?[now.getHours()/12+minutes/720,minutes/60,seconds/60]:[shown/720,shown/60,0]
  turns.forEach((f,i)=>hands[i].rotation.z=-tau*f)
  gears.forEach((r,i)=>r.rotation.z+=dt*(i%2?-.259:.259))
  wagon.position.x=3.76-(busy?3.56*(.5-.5*Math.cos(t*2)):p<5.6?3.56*Math.sin(pi*p/5.6)**2:0)
  const first=data.jobs.filter(j=>j.next).sort((a,b)=>a.next-b.next).slice(0,3)
  if(data[stageDisplay])return board(...data[stageDisplay])
  board(...(data.postcard?['25 DEC','09:00']:event?['REPLAY',clock(event.at)]:data.offline?['NO FEED']:first.length?first.map((j,i)=>'0'+(i+1)+'    '+clock(j.next)):['NO QUEUE']))
 }
}
export function agents(g,stage){
 for(const x of [-4.25,-1.12,1.986]){
  const d=desk(g,x,-.519,2.918,iron)
  for(const i of [-1,1])terminal(d,i*.83,1,-.05,i===1?cyan:mint).rotation.y=-i*.217
  mug(d,.029,1.031,.322,teal)
 }
 cabinet(g,-4.814,-2.513,1.294,3.57,cyan)
 cabinet(g,4.332,-2.601,1.359,3.56,violet)
 // Read the number of active scheduled jobs, not a guessed process count.
 const w=group(g,-.495,2.887,-2.907)
 box(w,0,0,0,6.469,1.889,.242,ink,.068)
 const display=readout(w,-1.794,0,.133,2.4,1.373,'#81efff')
 for(let j=0;j<3;j++){
  box(w,1.315,(j-1)*.392,.152,3.316,.31,.062,black)
  for(let k=0;k<5;k++)box(w,.022+k*.63,(j-1)*.392,.205,.476,.067,.04,iron)
 }
 const cells=Array.from({length:15},(_,i)=>box(stage,-.468+(i%5)*.63,2.887+(Math.floor(i/5)-1)*.392,-2.673,.471,.084,.044,cyan))
 // A brushed brass dispatch microphone and a bank of tally switches.
 for(const x of [-4.25,-1.12,1.986]){
  cyl(g,x+.171,1.074,-.148,.103,.064,ink)
  cord(g,[[x+.171,1.094,-.148],[x+.217,1.315,-.221],[x+.218,1.41,-.491]],.023,gold,8)
  oval(g,x+.218,1.422,-.493,.116,.124,.156,ink)
  for(let k=0;k<5;k++)box(g,x-.317+k*.148,.826,.065,.08,.058,.024,k===4?amber:steel)
 }
 const core=dais(g,3.667,1.417,1.209,.789,cyan)
 const holo=group(stage,3.667,1.966,1.417)
 for(let j=0;j<3;j++){
  const a=ring(holo,0,0,0,.857+j*.031,.026,j===0?mint:cyan)
  a.rotation.set(.412,j*pi/3,pi/4)
 }
 mesh(holo,new T.IcosahedronGeometry(.436,0),new T.MeshStandardMaterial({color:0x007aa6,metalness:.34,flatShading:true}),0,0,0)
 mesh(holo,new T.IcosahedronGeometry(.446,0),new T.MeshBasicMaterial({color:0x8affff,wireframe:true}),0,0,0)
 glow(holo,0,0,.348,2.636,0x20dcff,.55)
 bulb(core,0,1.743,0,0x27daff,3.197,3.89)
 for(const x of [-4.25,-1.113,1.991]){
  cyl(g,x,.391,-1.59,.166,.78,ink)
  cyl(g,x,.163,-1.59,.479,.092,iron)
  cyl(g,x,.707,-1.59,.479,.156,teal)
 }
 return ({data,t,dt,busy,event,p})=>{
  const unknown=!data.activity&&!data.active
  display(data.postcard?'POSTCARD':event?'REPLAY':data.offline?'NO FEED':unknown?'CHECKING':'RUNNING',event?String(event.result).toUpperCase():data.offline||unknown?'--':String(data.active).padStart(2,'0'))
  cells.forEach((c,i)=>c.visible=!data.offline&&i<(event?1:data.active))
  if(busy||p<5.6)holo.rotation.y+=dt*1.067
  holo.position.y=1.966+(busy||p<5.6?.119*Math.sin(t*3.72):0)
 }
}
