import {T,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,group,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,sign,glow,shade,bake} from './kit.js'

const white=light(0xfff8eb),onyx=paint(0x100f1a,.04,.18),berry=paint(0xf13419,.04,.27),scarlet=paint(0xbc2011,.04,.36)
// Little postal workers. Moving pivots stay separate from rigid batches.
export function worker(scene,theme,variant=0,dept=3){
 const ant=theme==='Ant',bot=theme==='Robot',mini=theme==='Minimal'
 const skin=ant?paint(0x422438,.11,.29):bot?paint(0xe0e6dc,.23,.31):berry
 const trim=ant?0x1a1322:bot?iron:scarlet
 const uniform=[0x136264,0x883831,0x314f84,0x214b65,0x523d8a,0x315a37,0x525366,0x984b2b][dept%8]
 const root=group(scene),body=group(root,0,.38,0),head=group(body,0,.76,0)
 const idle=group(body),face=group(head),feet=[],hands=[],feelers=[]
 const grip=group(body,0,.29,.78)
 if(mini){
  oval(root,0,.84,0,.44,.44,.44,mint);ring(root,0,.84,0,.34,.02,mint,'y')
  grip.position.z=.37
 }else{
  oval(idle,0,.1,0,.83,.91,.72,ink)
  oval(idle,0,.14,.04,.77,.77,.74,variant===1?teal:uniform)
  if(ant)oval(idle,0,.027,-.48,.72,.69,.82,trim)
  else if(!bot){
   for(let i=0;i<3;i++)oval(idle,0,-.09-.053*i,-.25-i*.109,.75-.096*i,.44,.53,i%2?skin:trim)
   for(const j of [-1,0,1])oval(idle,j*.17,-.17,-.75,.25,.182,.44,skin).rotation.y=-j*.38
  }
  // Crossover leather strap, little brass clasp and scarf
  box(idle,0,.114,.39,.107,.61,.037,0x7a3922,.016).rotation.z=-.76
  box(idle,.05,.16,.419,.131,.14,.043,gold,.014).rotation.z=-.76
  cyl(idle,0,.409,0,.4,.113,variant===1?0xef6731:0xffb221)
  for(const s of [-1,1]){
   for(let j=0;j<(bot?1:3);j++){
    const leg=group(root,s*(.258+(1-j)*.053),.337,(j-1)*.235)
    if(bot)leg.position.z=0
    feet.push(leg)
    bar(leg,[0,0,0],[s*.117,-.184,.01],.079,trim)
    oval(leg,s*.13,-.203,.065,.234,.22,.338,skin)
    oval(leg,s*.13,-.294,.065,.222,.081,.31,ink)
    bake(leg)
   }
   const a=group(body,s*.34,.256,0);hands.push(a)
   bar(a,[0,0,0],[s*.229,-.072,.251],.105,trim)
   bar(a,[s*.229,-.072,.251],[s*.282,-.021,.472],.112,skin)
   oval(a,s*.23,-.07,.231,.245,.258,.237,gold)
   if(ant||bot){
    oval(a,s*.276,.012,.472,.31,.33,.354,skin)
    oval(a,s*.18,.046,.611,.14,.222,.152,trim)
   }else{
    oval(a,s*.291,0,.488,.366,.416,.412,skin)
    oval(a,s*.349,.104,.606,.234,.407,.352,skin).rotation.z=s*.4
    oval(a,s*.172,-.009,.662,.145,.214,.244,skin).rotation.x=.32
   }
   bake(a)
  }
  if(bot){
   box(face,0,0,0,1.12,.86,.84,skin,.228)
   box(face,0,0,.313,.97,.67,.31,onyx,.136)
  }else{
   oval(face,0,0,0,1.11,.905,.91,skin)
   oval(face,0,-.184,.27,.712,.373,.281,ant?0x653e43:0xff6739)
  }
  for(const s of [-1,1]){
   const stick=group(head,s*.415,.206,-.087)
   feelers.push(stick)
   if(!bot){
    cord(stick,[[0,0,0],[.069*s,.237,0],[.214*s,.52,.01],[.392*s,.567,.065]],.025,trim,10)
    oval(stick,s*.392,.567,.065,.085,.093,.092,skin)
   }else cyl(stick,s*.162,-.2,.04,.148,.071,gold,'x')
   oval(face,s*.33,-.148,.356,.147,.077,.045,ant||bot?gilt:0xff9980)
  }
  cord(face,[[-.094,-.135,.438],[0,-.176,.435],[.094,-.135,.438]],.018,bot?mint:onyx,10)
  // Postmaster's peaked cap or the sorter's headphones.
  if(!variant&&[4,6].includes(dept)){
   oval(face,0,.303,-.044,1.18,.54,1.01,0xfaa523)
   oval(face,0,.269,.24,1.24,.098,.824,gilt)
   box(face,0,.501,-.028,.118,.153,.638,0xffb42e,.064)
   cyl(face,0,.432,.468,.112,.073,ink,'z')
   cyl(face,0,.432,.513,.083,.023,lantern,'z')
  }else if(!variant&&dept===5){
   for(const i of [-1,1])ring(face,i*.22,.024,.497,.196,.021,gold)
   bar(face,[-.056,.057,.499],[.056,.057,.499],.018,gold)
   box(face,0,.484,-.03,.829,.087,.83,ink,.021).rotation.y=.676
   cyl(face,0,.399,0,.36,.164,ink)
   bar(face,[.438,.488,0],[.536,.211,0],.024,gold)
   oval(face,.546,.177,0,.085,.132,.085,gilt)
  }else if(!variant&&dept===7){
   oval(face,0,.31,-.051,1,.53,.85,teal)
   cyl(face,0,.292,-.017,.527,.122,cream)
   oval(face,0,.601,-.049,.209,.208,.211,cream)
  }else if(!variant&&dept===1){
   cyl(face,0,.389,-.06,.483,.072,ink)
   cyl(face,0,.583,-.06,.348,.393,uniform,'y',.378)
   cyl(face,0,.482,-.06,.366,.062,gold)
  }else if(variant===1){
   cord(face,[[-.533,0,0],[-.446,.33,0],[0,.475,0],[.446,.33,0],[.533,0,0]],.043,ink)
   for(const i of [-1,1]){
    cyl(face,i*.535,0,.01,.201,.137,ink,'x')
    cyl(face,i*.61,0,.01,.137,.028,gold,'x')
   }
  }else{
   const hat=group(face,0,.341,-.051);hat.rotation.x=-.11;hat.rotation.z=-.143
   cyl(hat,0,.025,0,.413,.113,ink,'y',.427)
   oval(hat,0,.005,.27,.82,.094,.616,ink)
   cyl(hat,0,.102,0,.44,.048,gold)
   oval(hat,0,.167,-.023,.96,.201,.91,dept===3?0x224365:uniform)
   cyl(hat,0,.139,.439,.108,.033,gold,'z')
   box(hat,0,.141,.46,.127,.071,.017,cream,.006)
   for(const i of [-1,1])bar(hat,[i*.059,.172,.47],[0,.124,.47],.009,ink)
  }
  bake(face);bake(idle)
 }
 const eyes=group(head,0,.016,bot?.47:.411)
 for(const s of [-1,1]){
  oval(eyes,s*.222,0,0,.164,.237,.104,bot?mint:onyx)
  oval(eyes,s*.222-.019,.057,.05,.06,.062,.024,white)
  oval(eyes,s*.222+.029,-.044,.05,.022,.022,.014,white)
 }
 bake(eyes)
 const shadow=shade(root,0,0,1.94,1.63,.012,.94)
 shade(root,0,0,1.29,1.1,.013,.85)
 // In local metres. Opposite tripods take turns supporting the body. During
 // stance the foot travels back by the distance the body has travelled.
 const rest=feet.map(f=>f.position.z)
 function pose(t,{walk=0,carry=0,work=0,look=0,wave=0,distance=0,turn=0,action='',amount=0}){
  const q=t*(.94+.017*(dept%8))+variant*1.87+dept*2.23
  const phase=distance/(turn?1:root.scale.x)/.62,step=Math.sin(phase*2*pi)
  const beat=Math.sin(q*5.4),nod=action==='nod'?amount:0
  const dance=action==='groove'?amount:0,listen=action==='listen'?amount:0
  const inspect=action==='inspect'?amount:0,scan=action==='survey'?amount:0
  const reach=action==='point'?amount:0,sort=action==='sort'?amount:0
  const sway=.018*Math.sin(q*2.41)+.058*walk*step+.12*dance*beat
  body.position.y=.375+.016*Math.sin(2.41*q)+walk*.044*step*step-.073*inspect+.042*dance*beat
  body.rotation.z=sway
  body.rotation.x=.075*walk+.17*inspect+.055*sort
  head.rotation.y=look+.12*Math.sin(q*1.27)+.24*scan*Math.sin(q*2.2)-.21*listen
  head.rotation.x=.052*Math.sin(1.8*q)+work*.14+.092*carry+.29*inspect-.24*scan+
   .22*nod*Math.sin(q*7.2)+.14*dance*beat+.18*sort
  head.rotation.z=wave*.14+.23*listen-.11*inspect+.09*dance*beat
  eyes.scale.y=Math.max(.045,Math.min(1,Math.abs((q+.68)%3.96-2)*12))
  feelers.forEach((f,i)=>f.rotation.x=.09*Math.sin(q*4+i)+.14*step*walk+.13*nod*beat)
  feet.forEach((f,i)=>{
   const u=(phase+(i%2)*.5)%1,swing=Math.max(0,2*u-1)
   const lift=Math.sin(pi*swing),travel=.62*(.25-u+smooth(swing))
   f.position.y=.337+.112*lift*walk
   f.position.z=rest[i]+travel*walk*(turn?Math.sign(f.position.x)*-turn:1)
   f.rotation.x=.26*lift*walk
  })
  hands.forEach((a,i)=>{
   const s=i?1:-1
   a.rotation.x=.26+.075*Math.sin(q*2.39+i)-carry*.41+work*(.14*Math.sin(12*q+i*2)-.48)
    +s*step*walk*.21*(1-carry)-sort*(.43+s*.23*Math.sin(q*7))-.38*inspect
    -dance*(.55+.31*s*beat)-(i?1.29*wave+.89*reach+.74*scan:1.14*listen)
   a.rotation.y=s*(-.19*carry+.07*Math.cos(q*2+i)-.27*sort-.19*inspect)-(i?.35*reach:0)
   a.rotation.z=i?wave*(.32+.49*Math.cos(t*9))+.21*scan:-.37*listen
  })
  grip.position.y=.29+carry*.083
  grip.rotation.x=-.28*carry
  shadow.scale.x=1+.05*walk
 }
 return {root,pose,grip}
}

const smooth=v=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)}
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Stage marks: x, z, facing in radians (+Z is the audience), business, dwell.
// Keep the winding trolley, lift, vacuum, low book rack and belt lanes clear.
// These are decorative beats, never a source of state or a simulated repair.
const marks={
 gateway:[[-2.94,1.61,.44,'listen',3.6],[-.26,1.53,2.37,'survey',2.6],[-1.38,2.04,.76,'nod',2.3]],
 scheduler:[[-2.95,1.53,.32,'inspect',3.1],[-2.03,2.11,1.48,'point',2.4],[-2.24,1.48,2.22,'survey',2.8]],
 agents:[[-3.02,1.46,.68,'listen',3.4],[-.99,1.64,1.93,'point',2.5],[-2.48,2.19,-.35,'nod',2.2]],
 servers:[[-2.44,1.51,.56,'listen',3.2],[-1.97,-.37,2.59,'survey',2.9],[-.23,1.48,1.52,'inspect',3.7]],
 library:[[-3.01,1.51,.42,'nod',4.1],[-2.84,2.27,1.49,'inspect',4.6]],
 engineering:[[-3.08,1.61,.62,'sort',2.8],[-1.54,1.54,1.96,'inspect',3.7],[-2.26,2.21,.87,'point',2.2]],
 home:[[-3.21,.89,.5,'listen',5.2],[-1.42,.72,1.85,'survey',4.3]],
 research:[[-2.78,1.49,.33,'inspect',3.6],[-.91,1.14,2.64,'survey',3.2],[-.54,1.98,1.99,'point',2.7]],
 studio:[[-3.03,1.4,.66,'listen',3.1],[-.42,2.05,1.87,'point',3.4]],
 comms:[[-2.92,1.91,.28,'nod',2.5],[-.38,1.19,1.84,'listen',4.1]],
 infrastructure:[[-2.86,1.32,.56,'inspect',3.5],[-.58,1.29,2.28,'point',3.2]],
 power:[[-2.66,1.78,.77,'survey',2.8],[-.33,1.16,1.66,'listen',4.7]],
 storage:[[-3.09,1.42,.44,'sort',3.7],[-.97,1.25,2.36,'inspect',3.5]],
 maintenance:[[-2.87,1.37,.41,'inspect',3.8],[-.12,1.56,1.97,'point',3.1],[-1.41,2.11,.15,'nod',2.4]],
 satellite:[[-2.74,1.6,.73,'listen',3.3],[-.26,1.98,1.84,'survey',4.3]],
 weather:[[-3.1,1.4,.23,'sort',3.6],[-.81,1.29,2.16,'survey',4.5]],
 reception:[[-3.08,1.35,.42,'sort',2.5],[-1.27,2.15,.08,'wave',3.1]],
 post:[[-3.04,1.49,.55,'inspect',2.8],[-2.32,1.87,1.86,'sort',3.8]],
 project:[[-2.93,1.56,.44,'nod',2.6],[-1.26,1.31,2.08,'point',3.5]],
 board:[[-3.02,1.4,.48,'listen',3.5],[-1.8,2.09,2.05,'nod',3.1]],
 treasury:[[-3.11,1.53,.31,'sort',3.5],[-1.58,1.3,1.83,'inspect',4.1]],
 trading:[[-3.03,1.39,.42,'listen',2.7],[-1.66,2.07,1.97,'survey',2.9]],
 support:[[-2.94,1.62,.22,'listen',4.7],[-1.54,1.28,1.79,'nod',2.3]],
 sales:[[-3.03,1.51,.49,'wave',3.5],[-1.28,1.46,2.16,'point',3.8]],
 recording:[[-2.89,1.54,.16,'groove',4.5],[-1.08,1.9,1.88,'listen',3.1]],
 news:[[-3.02,1.48,.41,'sort',3.1],[-1.66,2.06,.08,'nod',3.2]],
 social:[[-2.88,1.37,.29,'groove',2.9],[-.62,1.99,.2,'wave',3.3]],
 gym:[[-3.02,1.43,.38,'groove',2.5],[-1.69,2.16,1.44,'nod',2.1]],
 classroom:[[-3.07,1.53,.33,'nod',2.8],[-1.93,1.38,1.92,'point',3.6]],
 shopping:[[-2.94,1.49,.61,'wave',3.1],[-1.54,1.94,1.99,'inspect',3.7]],
 travel:[[-3.09,1.39,.37,'sort',3.2],[-1.53,2.08,2.16,'survey',3.4]],
 archives:[[-2.98,1.4,.55,'inspect',4.4],[-.86,1.86,2.14,'sort',3.8]],
 factory:[[-3.01,1.37,.24,'listen',3.2],[-2.29,2.02,1.98,'inspect',3.6]],
 control:[[-3.1,1.67,.51,'listen',3.9],[-.37,1.37,1.97,'survey',3.4]],
 operations:[[-2.83,1.42,.25,'nod',2.7],[-.66,2.13,2.04,'point',3.6]],
 automation:[[-2.89,1.89,.58,'inspect',3.4],[-.51,1.55,2.08,'listen',3.9]],
 kitchen:[[-3.12,1.34,.47,'sort',2.9],[-1.58,1.94,1.71,'inspect',3.4]],
 garden:[[-2.91,1.36,.19,'listen',4.6],[-1.68,2.09,1.82,'survey',4.2]]
}

// A shallow quadratic arc out, a different arc home. Turn in place before
// setting off; while walking, follow the tangent rather than facing the camera.
function leg([x,z,yaw,action,hold],[endX,endZ,endYaw],pace,bow){
 const dx=endX-x,dz=endZ-z,length=Math.hypot(dx,dz)
 const bx=-dz*bow,bz=dx*bow
 const heading=u=>Math.atan2(dx+bx*(1-2*u),dz+bz*(1-2*u))
 const depart=angle(heading(0)-yaw),arrive=angle(endYaw-heading(1))
 const start=hold+.33+Math.abs(depart)*.33,travel=.54+length/pace
 const finish=start+travel,duration=finish+.33+Math.abs(arrive)*.33
 return {duration,play(runner,t,at,wave){
  const {root,pose}=runner
  const u=smooth((at-start)/travel),arc=u*(1-u)
  root.position.set(x+dx*u+bx*arc,root.position.y,z+dz*u+bz*arc)
  if(at<hold){
   root.rotation.y=yaw
   const amount=smooth((at-.21)/.6)*smooth((hold-at)/.72)
   pose(t,{action,amount,wave:Math.max(wave,action==='wave'?amount:0)})
  }else if(at<start||at>=finish){
   const leaving=at<start,turn=leaving?depart:arrive
   const v=smooth(leaving?(at-hold)/(start-hold):(at-finish)/(duration-finish))
   root.rotation.y=(leaving?yaw:heading(1))+turn*v
   pose(t,{wave,walk:Math.sin(pi*v)*Math.min(1,Math.abs(turn)*1.5),
    look:.28*turn*v*(1-v),distance:Math.abs(turn)*v*.39,turn:Math.sign(turn)})
  }else{
   root.rotation.y=heading(u)
   // Integrate the tangent length to second order (under 2% stride
   // error even at the tightest bend), not simply elapsed seconds.
   const distance=length*u*(1+bow*bow*(.5-u+2*u*u/3))
   pose(t,{wave,walk:smooth(u*9)*smooth((1-u)*9),look:-bow*.52*arc,distance})
  }
 }}
}

export function rounds(config,variation){
 const route=marks[config.id]||marks.reception
 const pace=1.01+(config.i*7%11)*.029+(variation%5)*.019
 // Vary the pauses between rounds, never the collision-tested waypoints.
 // Seed once per scene so paused frames and recorded replays stay stable.
 let seed=Math.imul(config.i+1,2654435761)^variation
 const legs=[]
 for(let lap=0;lap<6;lap++)route.forEach((mark,i)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const beat=mark.slice()
  beat[4]*=.78+.44*seed/4294967296
  const bow=config.id==='home'?.11:(config.i%2?1:-1)*(.42+.07*((i+config.i)%4))
  legs.push(leg(beat,route[(i+1)%route.length],pace,bow))
 })
 const period=legs.reduce((sum,l)=>sum+l.duration,0)
 const phase=((config.i*.618034+variation*.29)%1)*period/6
 return (runner,t,wave,still)=>{
  runner.root.position.y=config.i===5||config.i===7?.055:config.wall?.025:.008
  let at=still?0:(t+phase)%period
  for(const l of legs){
   if(at<l.duration){l.play(runner,t,at,wave);return}
   at-=l.duration
  }
 }
}
