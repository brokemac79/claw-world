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
 function pose(t,walk=0,carry=0,work=0,look=0,wave=0){
  const q=t+variant*1.87,step=Math.sin(q*15)
  body.position.y=.373+.021*Math.sin(2.41*q)+walk*.06*Math.abs(step)
  body.rotation.z=step*.094*walk
  head.rotation.y=look+.19*Math.sin(q*1.27)+.072*Math.cos(q*2.5)
  head.rotation.x=.09*Math.sin(1.8*q)+work*.14+.092*carry
  eyes.scale.y=Math.max(.041,Math.min(1,Math.abs((q+.68)%3.96-2)*12))
  feelers.forEach((f,i)=>f.rotation.x=.09*Math.sin(q*4+i)+.14*step*walk)
  feet.forEach((f,i)=>{f.rotation.x=step*(i%2?1:-1)*.66*walk;f.position.y=.337+.103*Math.max(0,step*(i%2?1:-1))*walk})
  hands.forEach((a,i)=>{
   a.rotation.x=.28+.09*Math.sin(q*2.39+i)-carry*.36+work*(.14*Math.sin(12*q+i*2)-.48)
   a.rotation.y=(i?1:-1)*(-.19*carry+.07*Math.cos(q*2+i))
  })
  if(hands[1]){
   hands[1].rotation.x-=wave*1.32
   hands[1].rotation.z=wave*(.32+.49*Math.cos(t*11))
  }
  head.rotation.z=wave*.17
  grip.position.y=.29+carry*.083
  grip.rotation.x=-.28*carry
  shadow.scale.x=1+.08*walk
 }
 return {root,pose,grip}
}
