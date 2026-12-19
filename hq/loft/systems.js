import {countJobs} from './rooms.js'
import {T,small,V,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,rand,choose,group,mesh,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,texture,sign,glow,shade,bulb,bake} from './kit.js'
import {stageDisplay,desk,mug,terminal,cog,readout,cabinet,dais,cyan,amber,violet} from './fittings.js'
import {plant,lamp,strips,parcel} from './props.js'
export function servers(g,stage){
 for(let i=0;i<4;i++)cabinet(g,-4.648+1.45*i,-2.534,1.409,3.722,i%2?cyan:violet)
 for(let i=0;i<3;i++){
  const z=-1.883+.31*i
  cord(g,[[-5.208,.083,z],[-5.349,2.578,z],[-5.139,3.567,z],[-4.631,3.802,z],[-.411,3.826,z],[.576,3.488,z],[.816,1.703,z]],.069,i%2?teal:0x6b52c8)
 }
 for(let j=0;j<9;j++){
  box(g,-4.55+j*1.064,.017,2.357,.931,.02,.13,black)
  box(g,-4.55+j*1.064,.032,2.357,.773,.013,.047,violet)
 }
 const gear=[]
 for(const x of [1.823,4.245]){
  const d=group(g,x,1.654,-2.051)
  box(d,0,0,0,2.357,2.834,1.594,ink,.116)
  box(d,0,0,.801,2.146,2.204,.092,iron,.051)
  cyl(d,0,0,.866,.988,.12,black,'z')
  ring(d,0,0,.951,.951,.042,violet)
  const fan=group(stage,x,1.654,-1.074)
  for(let i=0;i<8;i++){
   const j=group(fan);j.rotation.z=pi*i/4
   oval(j,.082,.509,0,.35,.83,.123,steel).rotation.z=.381
  }
  cyl(fan,0,0,.113,.284,.164,ink,'z')
  ring(fan,0,0,.201,.182,.026,cyan)
  bake(fan);gear.push(fan)
  for(const s of [-1,1])for(const v of [-1,1])cyl(d,s*.967,v*.97,.878,.057,.07,gold,'z')
 }
 const barGraph=group(g,3.001,0,1.381)
 box(barGraph,0,.479,0,3.931,.882,1.239,iron,.101)
 box(barGraph,0,.532,.592,3.676,.667,.112,ink,.06)
 const percent=readout(barGraph,-.89,.534,.68,1.392,.386)
 const bars=[]
 for(let j=0;j<10;j++){
  const x=.071+j*.164
  box(barGraph,x,.536,.653,.11,.291,.042,black)
  bars.push(box(stage,3.001+x,.534,2.074,.108,.29,.042,j>7?amber:cyan))
 }
 for(let j=0;j<3;j++){
  const x=-1.341+j*1.303
  for(const h of [.963,1.45])cyl(barGraph,x,h,0,.317,.091,ink)
  cyl(barGraph,x,1.212,0,.271,.41,0x4976aa)
  for(let i=0;i<4;i++)ring(barGraph,x,1.058+i*.096,0,.267,.024,cyan,'y')
 }
 const status=readout(g,3.009,3.455,-1.711,4.353,.497,'#9acfff')
 bulb(g,-3.328,1.791,-1.271,0x4968ff,4.9,4.091)
 bulb(g,2.953,1.821,.936,0x50c6ff,3.65,4)
 return ({data,dt})=>{
  const h=data.offline?null:data.host
  gear.forEach((o,j)=>o.rotation.z+=dt*(j?1:-1)*(h?.load!=null?1+Math.min(4,+h.load):0))
  percent(data.postcard?'CHEERS':h?'RAM '+h.ram+'%':'NO FEED')
  status(h?'LOAD '+h.load+'  /  '+h.cores+' CORES':'—')
  bars.forEach((o,j)=>o.visible=!!h&&j<Math.round(h.ram/10))
 }
}
export function engineering(g,stage){
 const orange=0xf08b22
 const d=desk(g,-3.31,-.472,3.852,iron)
 lamp(d,-1.53,1,-.178)
 terminal(d,1.24,1,0,amber).rotation.y=.361
 for(let j=0;j<4;j++)box(d,-.22+j*.17,1.061,.171,.145,.075,.249,teal,.019)
 // Workshop tool board with individual spanners and drivers.
 box(g,-3.533,2.517,-3.057,4.041,2.482,.224,0x80442b,.033)
 for(let j=0;j<12;j++)for(let k=0;k<6;k++)cyl(g,-5.319+j*.327,1.758+k*.329,-2.936,.038,.042,ink,'z',.038,6)
 for(let j=0;j<8;j++){
  const x=-5.122+j*.446,y=3.276
  ring(g,x,y,-2.815,.116,.043,j<4?steel:gold)
  cyl(g,x,y-.594,-2.806,.054,.951,steel)
  if(j<4)ring(g,x,y-1.119,-2.81,.148,.047,steel)
  else cyl(g,x,y-1.089,-2.813,.094,.571,j%2?orange:teal)
 }
 for(const x of [-.93,1.331,3.59])cog(g,x,3.234,-2.864,.557)
 for(const x of [-.99,4.7]){
  box(g,x,1.799,-2.391,.174,3.59,.366,orange,.023)
  strips(g,x,1.741,-2.192,.16,.17)
 }
 box(g,1.872,3.872,-2.444,6.387,.312,.52,ink,.041)
 strips(g,1.878,3.872,-2.172,5.989,.218)
 const table=desk(g,1.023,.641,2.576,iron,.782)
 strips(table,0,.67,.618,2.38,.156)
 box(table,0,.839,0,1.674,.081,.962,teal,.034)
 for(let i=0;i<4;i++){
  box(table,-.615+i*.4,.923,0,.308,.087,.608,ink,.017)
  for(let j=0;j<5;j++)box(table,-.615+i*.4,.957,-.219+j*.105,.398,.038,.038,gold)
 }
 const base=dais(g,4.001,.47,1.286,.603,amber)
 cyl(base,0,.878,0,.73,.499,orange)
 cyl(base,0,1.196,0,.628,.172,ink)
 const arm=group(stage,4.001,1.19,.47)
 function elbow(a,l){
  box(a,0,l/2,0,.488,l,.56,orange,.092)
  box(a,0,l/2,.282,.232,l*.644,.036,iron,.01)
  for(const z of [-.278,.278]){
   cyl(a,0,0,z,.372,.24,ink,'z')
   cyl(a,0,0,z*1.406,.263,.081,steel,'z')
   cyl(a,0,0,z*1.594,.135,.069,gold,'z')
  }
  bar(a,[.316,.1,0],[.316,l-.1,0],.073,steel)
 }
 elbow(arm,2.174)
 const fore=group(arm,0,2.174,0);elbow(fore,2.098)
 const hand=group(fore,0,2.098,0)
 cyl(hand,0,0,0,.281,.642,ink,'z')
 cyl(hand,0,0,.347,.167,.092,gold,'z')
 cyl(hand,0,-.263,0,.11,.526,steel)
 for(const x of [-.24,.24]){
  bar(hand,[0,-.38,0],[x,-.559,0],.061,orange)
  bar(hand,[x,-.559,0],[x*.64,-.801,0],.059,iron)
 }
 const spark=glow(hand,0,-.77,0,1.247,0x67ffff,.44)
 const lightOn=bulb(hand,0,-.651,.21,0x82fdfa,0,1.79)
 const board=readout(g,1.454,2.123,-2.704,2.867,.512,'#ffc166')
 return ({busy,t,p,data,event})=>{
  const cycle=busy||p<5.6?(1-Math.cos((busy?t*.44:p/5.6)*pi*2))*.5:0
  arm.rotation.z=.332+.105*cycle
  fore.rotation.z=1.478+.193*cycle
  hand.rotation.z=-arm.rotation.z-fore.rotation.z
  spark.material.opacity=cycle**4*(.781+.196*Math.sin(t*23))
  lightOn.intensity=cycle**4*1.558
  if(data[stageDisplay])return board(...data[stageDisplay])
  board(data.postcard?'CHEERS':event?'REPLAY':data.incident?'CHECK CI':data.signals?.pulls?data.signals.pulls.length+' OPEN PRs':data.offline?'NO FEED':busy?'RUNNING':countJobs(data.jobs.length).toUpperCase())
 }
}
